import { browser } from 'wxt/browser'
import {
  driveOAuthScope,
  driveOrigin,
  rawGistOrigin,
} from './drive-configuration'

const drivePermissions = {
  permissions: ['identity' as const],
  origins: [driveOrigin],
}

export function isDriveBackupConfigured() {
  const oauth = browser.runtime.getManifest().oauth2
  return Boolean(oauth?.client_id && oauth.scopes?.includes(driveOAuthScope))
}

async function requestToken(interactive: boolean) {
  const result = await browser.identity.getAuthToken({
    interactive,
    scopes: [driveOAuthScope],
  })
  return result?.token &&
    (!result.grantedScopes || result.grantedScopes.includes(driveOAuthScope))
    ? result.token
    : null
}

/** Call from the dashboard button while the Chrome user gesture is active. */
export async function requestDriveConnection() {
  if (!isDriveBackupConfigured()) return false
  try {
    if (!(await browser.permissions.request(drivePermissions))) return false
    return Boolean(await requestToken(true))
  } catch {
    return false
  }
}

/** Tokens are used within trusted extension code, never in runtime messages. */
export async function readDriveAccessToken() {
  if (!isDriveBackupConfigured()) return null
  try {
    if (!(await browser.permissions.contains(drivePermissions))) return null
    return await requestToken(false)
  } catch {
    return null
  }
}

export async function forgetDriveAccessToken(token: string) {
  try {
    await browser.identity.removeCachedAuthToken({ token })
  } catch {
    // Reconnection remains available if Chrome revoked access concurrently.
  }
}

export async function requestRawGistAccess() {
  try {
    return await browser.permissions.request({ origins: [rawGistOrigin] })
  } catch {
    return false
  }
}
