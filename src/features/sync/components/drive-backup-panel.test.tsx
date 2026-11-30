import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { sendMessage } from '@/extension/runtime-client'
import {
  BackupConfirmationDialog,
  backupFileSchema,
  createBackupSummary,
} from '@/features/backup'
import {
  isDriveBackupConfigured,
  requestDriveConnection,
} from '@/platform/google/drive-permissions'
import { createQueryTestHarness } from '@/testing/query-test-harness'
import backup from '../../../../docs/superpowers/fixtures/notes-phase-1-v7.json'
import type { DriveBackupStatus } from '../api/drive-backup-contracts'
import { DriveBackupPanel } from './drive-backup-panel'

vi.mock('@/extension/runtime-client', () => ({ sendMessage: vi.fn() }))
vi.mock('@/platform/google/drive-permissions', () => ({
  isDriveBackupConfigured: vi.fn(),
  requestDriveConnection: vi.fn(),
}))

const dashboard = { surface: 'dashboard' }
const disconnected = {
  mode: 'disconnected',
  pending: false,
  cleanupPending: false,
  restoreTakeoverPending: false,
  lastVerified: null,
  failure: null,
} satisfies DriveBackupStatus
const direction = { ...disconnected, mode: 'direction-required' } as const
const version = {
  versionId: 'candidate-one',
  size: 20_000,
  createdAt: '2026-11-28T22:00:00.000Z',
}
const confirmationToken = '914bfa81-6a83-482a-865b-afc091747fdf'
const preview = {
  version,
  preview: {
    ...createBackupSummary(backupFileSchema.parse(backup)),
    confirmationToken,
    sourceSchemaVersion: 7,
    archiveAbsent: false,
    removesCurrentArchive: false,
  },
}

function setup(
  initial: DriveBackupStatus = disconnected,
  localReplacementPending = false,
  candidateSize = version.size,
) {
  let status = initial
  vi.mocked(sendMessage).mockImplementation((method) => {
    if (method === 'driveBackup.getStatus') return Promise.resolve(status)
    if (method === 'driveBackup.connect') {
      status = direction
      return Promise.resolve(status)
    }
    if (method === 'driveBackup.listVersions')
      return Promise.resolve({
        versions: [{ ...version, size: candidateSize }],
      })
    if (method === 'driveBackup.previewRestore') return Promise.resolve(preview)
    if (method === 'driveBackup.restore') {
      status = {
        ...disconnected,
        mode: 'paused',
        pending: true,
        restoreTakeoverPending: true,
        failure: 'transport',
      }
      return Promise.resolve({ outcome: 'restore-takeover-pending', status })
    }
    if (method === 'driveBackup.pushNow' || method === 'driveBackup.retry') {
      status = {
        ...disconnected,
        mode: 'enabled',
        cleanupPending: true,
        lastVerified: { revision: 7, verifiedAt: version.createdAt },
      }
      return Promise.resolve(status)
    }
    if (method === 'driveBackup.disconnect') {
      status = disconnected
      return Promise.resolve(status)
    }
    return Promise.reject(new Error('Unexpected Drive test method.'))
  })
  const user = userEvent.setup()
  const { wrapper } = createQueryTestHarness()
  render(
    <DriveBackupPanel
      ConfirmationDialog={BackupConfirmationDialog}
      localReplacementPending={localReplacementPending}
    />,
    { wrapper },
  )
  return user
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(isDriveBackupConfigured).mockReturnValue(true)
})

it('requests consent from Connect and sends no request when consent is denied', async () => {
  vi.mocked(requestDriveConnection).mockResolvedValue(false)
  const user = setup()
  await user.click(
    await screen.findByRole('button', { name: 'Connect Google Drive' }),
  )
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Google Drive access was not granted.',
  )
  expect(requestDriveConnection).toHaveBeenCalledTimes(1)
  expect(sendMessage).not.toHaveBeenCalledWith('driveBackup.connect', dashboard)
})

it('connects, discovers candidates and confirms a deliberate takeover without a restore', async () => {
  vi.mocked(requestDriveConnection).mockResolvedValue(true)
  const user = setup()
  await user.click(
    await screen.findByRole('button', { name: 'Connect Google Drive' }),
  )
  expect(await screen.findByLabelText('Drive version')).toBeVisible()
  expect(sendMessage).toHaveBeenCalledWith('driveBackup.connect', dashboard)
  expect(sendMessage).toHaveBeenCalledWith(
    'driveBackup.listVersions',
    dashboard,
  )
  expect(sendMessage).not.toHaveBeenCalledWith(
    'driveBackup.restore',
    expect.anything(),
  )
  await user.click(screen.getByRole('button', { name: 'Back up this device' }))
  const dialog = screen.getByRole('dialog')
  expect(sendMessage).not.toHaveBeenCalledWith(
    'driveBackup.pushNow',
    expect.anything(),
  )
  await user.click(
    within(dialog).getByRole('button', { name: 'Confirm backup' }),
  )
  expect(
    await screen.findByText('Drive backup cleanup is pending.'),
  ).toBeVisible()
  expect(sendMessage).toHaveBeenCalledWith('driveBackup.pushNow', {
    ...dashboard,
    takeover: true,
  })
})

it('previews a version, keeps cancellation non-destructive and binds the chosen ID on restore', async () => {
  const user = setup(direction)
  const openPreview = async () => {
    await user.click(
      await screen.findByRole('button', { name: 'Preview Drive restore' }),
    )
    return screen.findByRole('dialog', { name: 'Restore Drive backup?' })
  }
  const first = await openPreview()
  expect(first).toHaveTextContent('replace the current local study data')
  expect(first).toHaveTextContent('a local recovery copy')
  expect(first).toHaveTextContent('the newest Drive backup')
  expect(first).toHaveTextContent('Drive version from')
  expect(first).toHaveTextContent('Submissions')
  expect(sendMessage).toHaveBeenCalledWith('driveBackup.previewRestore', {
    ...dashboard,
    versionId: version.versionId,
  })
  await user.click(within(first).getByRole('button', { name: 'Cancel' }))
  expect(sendMessage).not.toHaveBeenCalledWith(
    'driveBackup.restore',
    expect.anything(),
  )

  const second = await openPreview()
  await user.click(
    within(second).getByRole('button', { name: 'Confirm Drive restore' }),
  )
  expect(
    await screen.findByText(
      'Local data restored. Drive takeover still needs retry.',
    ),
  ).toBeVisible()
  expect(sendMessage).toHaveBeenCalledWith('driveBackup.restore', {
    ...dashboard,
    versionId: version.versionId,
    confirmationToken,
  })
  await user.click(screen.getByRole('button', { name: 'Retry Drive backup' }))
  expect(
    await screen.findByText('Drive backup cleanup is pending.'),
  ).toBeVisible()
  expect(sendMessage).toHaveBeenCalledWith('driveBackup.retry', dashboard)
})

it('waits for local persistence recovery and keeps a locally completed takeover reconnectable', async () => {
  const prepublication: DriveBackupStatus = {
    ...disconnected,
    mode: 'paused',
    pending: true,
    failure: 'restore-takeover-pending',
  }
  setup(prepublication, true)
  expect(
    screen.queryByRole('region', { name: 'Google Drive backup' }),
  ).not.toBeInTheDocument()
  expect(sendMessage).not.toHaveBeenCalled()

  setup({
    ...prepublication,
    restoreTakeoverPending: true,
    failure: 'account-mismatch',
  })
  expect(
    await screen.findByText(
      'Local data restored. Drive takeover still needs retry.',
    ),
  ).toBeVisible()
  expect(
    screen.getByRole('button', { name: 'Reconnect Google Drive' }),
  ).toBeEnabled()
  expect(
    screen.queryByRole('button', { name: 'Back up now' }),
  ).not.toBeInTheDocument()
})

it('requires a new explicit takeover confirmation when a locally restored backup encounters a head conflict', async () => {
  const user = setup({
    ...disconnected,
    mode: 'paused',
    pending: true,
    restoreTakeoverPending: true,
    failure: 'head-conflict',
  })
  await user.click(
    await screen.findByRole('button', { name: 'Back up this device' }),
  )
  expect(
    screen.queryByRole('button', { name: 'Preview Drive restore' }),
  ).not.toBeInTheDocument()
  expect(
    screen.queryByRole('button', { name: 'Retry Drive backup' }),
  ).not.toBeInTheDocument()
  expect(sendMessage).not.toHaveBeenCalledWith(
    'driveBackup.pushNow',
    expect.anything(),
  )
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: 'Confirm backup',
    }),
  )
  expect(
    await screen.findByText('Drive backup cleanup is pending.'),
  ).toBeVisible()
  expect(sendMessage).toHaveBeenCalledWith('driveBackup.pushNow', {
    ...dashboard,
    takeover: true,
  })
})

it('reports the saved local restore and lets users retry a blocked Drive takeover', async () => {
  const user = setup({
    ...disconnected,
    mode: 'paused',
    pending: true,
    restoreTakeoverPending: true,
    failure: 'corrupt-backup',
  })
  expect(
    await screen.findByText(
      'Local data restored. Drive takeover still needs retry.',
    ),
  ).toBeVisible()
  expect(screen.getByRole('alert')).toHaveTextContent(
    'A Drive backup could not be verified.',
  )
  await user.click(screen.getByRole('button', { name: 'Retry Drive backup' }))
  expect(sendMessage).toHaveBeenCalledWith('driveBackup.retry', dashboard)
  expect(sendMessage).not.toHaveBeenCalledWith(
    'driveBackup.pushNow',
    expect.anything(),
  )
})

it('keeps historical preview and confirms force backup after an unverifiable Drive head', async () => {
  const user = setup({
    ...disconnected,
    mode: 'paused',
    failure: 'corrupt-backup',
  })
  await user.click(
    await screen.findByRole('button', { name: 'Back up this device' }),
  )
  const dialog = screen.getByRole('dialog', {
    name: 'Back up this device to Drive?',
  })
  expect(sendMessage).not.toHaveBeenCalledWith(
    'driveBackup.pushNow',
    expect.anything(),
  )
  await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  await user.click(
    await screen.findByRole('button', { name: 'Preview Drive restore' }),
  )
  expect(
    await screen.findByRole('dialog', { name: 'Restore Drive backup?' }),
  ).toBeVisible()
  expect(sendMessage).toHaveBeenCalledWith('driveBackup.previewRestore', {
    ...dashboard,
    versionId: version.versionId,
  })
})

it('preserves the same selection and confirmation for a response lost during restore', async () => {
  const user = setup(direction)
  const send = vi.mocked(sendMessage).getMockImplementation()!
  let lost = false
  vi.mocked(sendMessage).mockImplementation((method, request, options) => {
    if (method === 'driveBackup.restore' && !lost) {
      lost = true
      return Promise.reject(new Error('Synthetic private provider details.'))
    }
    return send(method, request, options)
  })
  await user.click(
    await screen.findByRole('button', { name: 'Preview Drive restore' }),
  )
  const dialog = await screen.findByRole('dialog', {
    name: 'Restore Drive backup?',
  })
  const confirm = within(dialog).getByRole('button', {
    name: 'Confirm Drive restore',
  })
  await user.click(confirm)
  expect(await within(dialog).findByRole('alert')).toHaveTextContent(
    'Could not finish restoring the selected Drive backup.',
  )
  expect(
    screen.queryByText('Synthetic private provider details.'),
  ).not.toBeInTheDocument()
  await user.click(confirm)
  expect(
    await screen.findByText(
      'Local data restored. Drive takeover still needs retry.',
    ),
  ).toBeVisible()
  expect(
    vi
      .mocked(sendMessage)
      .mock.calls.filter(([method]) => method === 'driveBackup.restore'),
  ).toEqual(
    Array.from({ length: 2 }, () => [
      'driveBackup.restore',
      { ...dashboard, versionId: version.versionId, confirmationToken },
    ]),
  )
})

it('uses normal push for the active writer and disconnects without deleting local or remote data', async () => {
  const user = setup({ ...disconnected, mode: 'enabled' })
  await user.click(await screen.findByRole('button', { name: 'Back up now' }))
  expect(
    await screen.findByText('Drive backup cleanup is pending.'),
  ).toBeVisible()
  expect(sendMessage).toHaveBeenCalledWith('driveBackup.pushNow', {
    ...dashboard,
    takeover: false,
  })
  await user.click(
    screen.getByRole('button', { name: 'Disconnect Google Drive' }),
  )
  expect(
    await screen.findByRole('button', { name: 'Connect Google Drive' }),
  ).toBeVisible()
  expect(sendMessage).toHaveBeenCalledWith('driveBackup.disconnect', dashboard)
})

afterEach(() => vi.restoreAllMocks())
it.each([
  [1, '1 byte'],
  [999, '999 bytes'],
  [1536, '1,5 KiB'],
] as const)(
  'shows preferred-locale complete size copy for %i bytes',
  async (size, expected) => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['de-DE'])
    vi.mocked(requestDriveConnection).mockResolvedValue(true)
    const user = setup(disconnected, false, size)
    await user.click(
      await screen.findByRole('button', { name: 'Connect Google Drive' }),
    )
    const candidate = await screen.findByRole('combobox', {
      name: 'Drive version',
    })
    expect(within(candidate).getByRole('option')).toHaveTextContent(expected)
    expect(sendMessage).not.toHaveBeenCalledWith(
      'driveBackup.restore',
      expect.anything(),
    )
  },
)
