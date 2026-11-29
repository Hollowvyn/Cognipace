export const driveOrigin = 'https://www.googleapis.com/*'
export const rawGistOrigin = 'https://gist.githubusercontent.com/*'
export const driveOAuthScope = 'https://www.googleapis.com/auth/drive.file'

const googlePublicClientId =
  /^[a-z0-9][a-z0-9_-]{0,199}\.apps\.googleusercontent\.com$/i

export function driveManifestConfiguration(
  value: string | undefined,
  required = false,
) {
  const clientId = value?.trim()
  if (!clientId && !required)
    return { optional_host_permissions: [rawGistOrigin] }
  if (!clientId || !googlePublicClientId.test(clientId))
    throw new Error(
      'Set COGNIPACE_GOOGLE_OAUTH_CLIENT_ID to the public Chrome OAuth client ID.',
    )

  return {
    optional_permissions: ['identity' as const],
    optional_host_permissions: [driveOrigin, rawGistOrigin],
    oauth2: { client_id: clientId, scopes: [driveOAuthScope] },
  }
}
