import {
  expect,
  rpc,
  isolatedControl,
  fixtureMarkdown,
  fixedTime,
  unwrap,
} from './extension.fixture.mjs'

/** Synthetic data uses owning runtime services. Product UI is never replaced. */
export async function seedStudyState(extension) {
  const { page: host, root } = await extension.overlay()
  const pause = root.getByRole('button', { name: /^Pause timer$/i })
  if (await pause.isVisible()) await pause.click()
  const reset = root.getByRole('button', { name: /^Reset timer$/i })
  if (await reset.isEnabled()) await reset.click()
  await root.getByRole('button', { name: 'Open Review', exact: true }).click()
  await root.getByRole('button', { name: /^Good/ }).click()
  await root.getByRole('button', { name: 'Submit', exact: true }).click()
  await expect(
    root.getByRole('button', { name: 'Restart', exact: true }),
  ).toBeVisible()

  const content = await isolatedControl(extension, host)
  const send = async (type, data) =>
    unwrap(
      await content.evaluate(
        `chrome.runtime.sendMessage(${JSON.stringify({ id: Math.floor(Math.random() * 1e9), type, data, timestamp: Date.parse(fixedTime) })})`,
      ),
    )
  try {
    const editor = await send('notes.openEditor', {
      surface: 'content-script',
      problemSlug: 'two-sum',
      target: { kind: 'problem' },
    })
    const location = {
      host: 'leetcode.com',
      slug: 'two-sum',
      url: 'https://leetcode.com/problems/two-sum/',
    }
    const clickedAt = Date.parse(fixedTime)
    const snapshot = {
      code: 'return [0, 1]',
      language: 'Python3',
      source: 'monaco',
      completeness: 'complete',
      capturedAt: clickedAt,
    }
    const attempt = {
      attemptId: 'packaged-synthetic-capture',
      location,
      clickedAt,
      submitButtonText: 'Submit',
      submittedCodeSnapshot: snapshot,
    }
    const begin = await send('notes.beginSubmissionCapture', {
      surface: 'content-script',
      expectedScope: editor.scope,
      attempt,
    })
    expect(begin.status).toBe('ready')
    const saved = await send('leetcode.readSubmissionResult', {
      surface: 'content-script',
      location,
      attemptId: attempt.attemptId,
      submissionId: '9900000',
      captureLeaseId: begin.captureLeaseId,
      click: { location, clickedAt, buttonText: 'Submit' },
      submittedCodeSnapshot: snapshot,
    })
    expect(saved.archive?.status).toBe('saved')
  } finally {
    await content.dispose()
  }

  const dashboard = await extension.dashboard('/library/problems/two-sum')
  const editor = await rpc(dashboard, 'notes.openEditor', {
    surface: 'dashboard',
    problemSlug: 'two-sum',
    target: { kind: 'problem' },
  })
  const note = await rpc(dashboard, 'notes.saveDocument', {
    surface: 'dashboard',
    editLeaseId: editor.editLeaseId,
    command: {
      commandId: 'packaged-synthetic-note',
      problemSlug: 'two-sum',
      scope: editor.scope,
      target: { kind: 'problem' },
      expectedRevision: editor.document.revision,
      markdown: fixtureMarkdown,
    },
  })
  expect(note.status).toBe('saved')
  const track = await rpc(dashboard, 'tracks.createTrack', {
    surface: 'dashboard',
    title: 'Synthetic packaged track',
    description: 'Arrays, strings and careful reasoning.',
    groups: [
      { title: 'Examples', problemSlugs: ['two-sum', 'valid-parentheses'] },
    ],
    setActive: true,
  })
  return { dashboard, host, root, track }
}
