import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  driveManifestConfiguration,
  driveOAuthScope,
} from './drive-configuration'
import {
  readDriveAccessToken,
  requestDriveConnection,
  requestRawGistAccess,
} from './drive-permissions'

const chromeApi = vi.hoisted(() => ({
  manifest: vi.fn<() => unknown>(),
  request: vi.fn(),
  contains: vi.fn(),
  getAuthToken: vi.fn(),
}))

vi.mock('wxt/browser', () => ({
  browser: {
    runtime: { getManifest: chromeApi.manifest },
    permissions: { request: chromeApi.request, contains: chromeApi.contains },
    identity: { getAuthToken: chromeApi.getAuthToken },
  },
}))

const publicClientId = '1234567890-testclient.apps.googleusercontent.com'

describe('Drive backup configuration', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    chromeApi.manifest.mockReturnValue(
      driveManifestConfiguration(publicClientId),
    )
    chromeApi.request.mockResolvedValue(true)
    chromeApi.contains.mockResolvedValue(true)
    chromeApi.getAuthToken.mockResolvedValue({
      token: 'synthetic-access-token',
      grantedScopes: [driveOAuthScope],
    })
  })

  it('declares only the approved optional permissions and exact OAuth scope', () => {
    expect(driveManifestConfiguration(publicClientId)).toEqual({
      optional_permissions: ['identity'],
      optional_host_permissions: [
        'https://www.googleapis.com/*',
        'https://gist.githubusercontent.com/*',
      ],
      oauth2: { client_id: publicClientId, scopes: [driveOAuthScope] },
    })
    expect(driveManifestConfiguration(undefined)).toEqual({
      optional_host_permissions: ['https://gist.githubusercontent.com/*'],
    })
    expect(() => driveManifestConfiguration(undefined, true)).toThrow(
      /COGNIPACE_GOOGLE_OAUTH_CLIENT_ID/,
    )
    expect(() => driveManifestConfiguration('not-a-google-client')).toThrow(
      /COGNIPACE_GOOGLE_OAUTH_CLIENT_ID/,
    )
  })

  it('requests Chrome consent during Connect and returns only a boolean', async () => {
    await expect(requestDriveConnection()).resolves.toBe(true)
    expect(chromeApi.request).toHaveBeenCalledExactlyOnceWith({
      permissions: ['identity'],
      origins: ['https://www.googleapis.com/*'],
    })
    expect(chromeApi.getAuthToken).toHaveBeenCalledExactlyOnceWith({
      interactive: true,
      scopes: [driveOAuthScope],
    })
  })

  it('quietly rejects a missing manifest or insufficient consent', async () => {
    chromeApi.manifest.mockReturnValueOnce({})
    await expect(requestDriveConnection()).resolves.toBe(false)
    expect(chromeApi.request).not.toHaveBeenCalled()
    chromeApi.request.mockResolvedValueOnce(false)
    await expect(requestDriveConnection()).resolves.toBe(false)
    expect(chromeApi.getAuthToken).not.toHaveBeenCalled()
    chromeApi.getAuthToken.mockResolvedValueOnce({
      token: 'synthetic-access-token',
      grantedScopes: ['other-scope'],
    })
    await expect(requestDriveConnection()).resolves.toBe(false)
  })

  it('reads a noninteractive token after verifying the grant in trusted code', async () => {
    await expect(readDriveAccessToken()).resolves.toBe('synthetic-access-token')
    expect(chromeApi.contains).toHaveBeenCalledExactlyOnceWith({
      permissions: ['identity'],
      origins: ['https://www.googleapis.com/*'],
    })
    expect(chromeApi.request).not.toHaveBeenCalled()
    expect(chromeApi.getAuthToken).toHaveBeenCalledExactlyOnceWith({
      interactive: false,
      scopes: [driveOAuthScope],
    })
    chromeApi.contains.mockResolvedValueOnce(false)
    await expect(readDriveAccessToken()).resolves.toBeNull()
  })

  it('requests the separate raw Gist host only through its recovery gesture', async () => {
    await expect(requestRawGistAccess()).resolves.toBe(true)
    expect(chromeApi.request).toHaveBeenCalledExactlyOnceWith({
      origins: ['https://gist.githubusercontent.com/*'],
    })
    expect(chromeApi.getAuthToken).not.toHaveBeenCalled()
  })
})
