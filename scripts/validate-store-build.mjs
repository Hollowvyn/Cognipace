import { access, readFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'

const REQUIRED_ICON_SIZES = ['16', '32', '48', '128']
const EXPECTED_NAME = 'CogniPace'
const EXPECTED_DESCRIPTION = 'Local-first LeetCode review and study pacing.'
const DRIVE_HOSTNAME = 'www.googleapis.com'
const DRIVE_HOST = `https://${DRIVE_HOSTNAME}/*`
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file'
const GOOGLE_PUBLIC_CLIENT_ID =
  /^[a-z0-9][a-z0-9_-]{0,199}\.apps\.googleusercontent\.com$/i

async function readJson(filePath) {
  try {
    return JSON.parse(await readFile(filePath, 'utf8'))
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    throw new Error(`${filePath} could not be read: ${detail}`)
  }
}

function iconPath(value) {
  return typeof value === 'string' && value.trim()
    ? value.replace(/^[/\\]+/, '').replaceAll('\\', '/')
    : null
}

function isAbsoluteIconPath(value) {
  return (
    typeof value === 'string' &&
    (path.posix.isAbsolute(value) || path.win32.isAbsolute(value)) &&
    !/^\/icon-[^/\\]+$/.test(value)
  )
}

function grantsDriveHost(pattern) {
  if (typeof pattern !== 'string') return false
  if (pattern === '<all_urls>') return true
  const host = /^(?:https?|\*):\/\/([^/]+)\//i
    .exec(pattern)?.[1]
    .toLowerCase()
    .replace(/:\d+$/, '')
  if (!host) return false
  if (host === '*' || host === DRIVE_HOSTNAME) return true
  if (!host.startsWith('*.')) return false
  const suffix = host.slice(2)
  return DRIVE_HOSTNAME === suffix || DRIVE_HOSTNAME.endsWith(`.${suffix}`)
}

function permissionList(value) {
  return Array.isArray(value) ? value : []
}

function validateDriveRelease(manifest, env, errors) {
  const expectedClientId = env.COGNIPACE_GOOGLE_OAUTH_CLIENT_ID?.trim()
  const optionalDriveHosts = permissionList(
    manifest.optional_host_permissions,
  ).filter(grantsDriveHost)
  const mandatory = [
    ...permissionList(manifest.permissions),
    ...permissionList(manifest.host_permissions),
  ]
  const mandatoryDriveHost = mandatory.some(grantsDriveHost)
  const scopes = manifest.oauth2?.scopes
  const driveScopeDeclared = permissionList(scopes).some(
    (scope) =>
      typeof scope === 'string' &&
      scope.startsWith('https://www.googleapis.com/auth/drive'),
  )
  if (
    !expectedClientId &&
    env.COGNIPACE_REQUIRE_DRIVE_BACKUP !== '1' &&
    !optionalDriveHosts.length &&
    !mandatoryDriveHost &&
    !driveScopeDeclared
  )
    return

  if (!expectedClientId || !GOOGLE_PUBLIC_CLIENT_ID.test(expectedClientId)) {
    errors.push(
      'Set COGNIPACE_GOOGLE_OAUTH_CLIENT_ID to the public Chrome OAuth client ID for the Drive release.',
    )
  } else if (manifest.oauth2?.client_id !== expectedClientId) {
    errors.push(
      'oauth2.client_id must match the configured public Chrome OAuth client ID.',
    )
  }

  if (
    !Array.isArray(scopes) ||
    scopes.length !== 1 ||
    scopes[0] !== DRIVE_SCOPE
  )
    errors.push('oauth2.scopes must contain only the Google Drive file scope.')
  if (
    manifest.oauth2 &&
    Object.keys(manifest.oauth2).some(
      (key) => key !== 'client_id' && key !== 'scopes',
    )
  )
    errors.push('oauth2 must only contain client_id and scopes.')

  if (!permissionList(manifest.optional_permissions).includes('identity'))
    errors.push(
      'optional_permissions must include identity for the Drive release.',
    )
  if (optionalDriveHosts.length !== 1 || optionalDriveHosts[0] !== DRIVE_HOST)
    errors.push(
      'optional_host_permissions must grant Drive only through its exact Google HTTPS host.',
    )

  if (mandatory.includes('identity'))
    errors.push('identity must not be mandatory.')
  if (mandatoryDriveHost)
    errors.push('Drive host access must not be mandatory.')
}

export async function validateStoreBuild({
  rootDir = process.cwd(),
  env = process.env,
} = {}) {
  const buildRoot = path.join(rootDir, 'dist', 'chrome-mv3')
  const manifestPath = path.join(buildRoot, 'manifest.json')
  const packagePath = path.join(rootDir, 'package.json')
  const errors = []
  let manifest
  let packageJson

  try {
    manifest = await readJson(manifestPath)
  } catch (error) {
    errors.push(error.message)
  }
  try {
    packageJson = await readJson(packagePath)
  } catch (error) {
    errors.push(error.message)
  }

  if (
    manifest !== undefined &&
    (manifest === null ||
      typeof manifest !== 'object' ||
      Array.isArray(manifest))
  ) {
    errors.push('production manifest must be a JSON object')
    manifest = undefined
  }
  if (
    packageJson !== undefined &&
    (packageJson === null ||
      typeof packageJson !== 'object' ||
      Array.isArray(packageJson))
  ) {
    errors.push('package.json must be a JSON object')
    packageJson = undefined
  }

  if (manifest && packageJson) {
    if (manifest.manifest_version !== 3)
      errors.push('manifest_version must be 3')
    if (manifest.name !== EXPECTED_NAME)
      errors.push(`name must be exactly "${EXPECTED_NAME}"`)
    if (manifest.description !== EXPECTED_DESCRIPTION) {
      errors.push(`description must be exactly "${EXPECTED_DESCRIPTION}"`)
    }
    if (manifest.version !== packageJson.version) {
      errors.push(
        `manifest version ${manifest.version} does not match package.json version ${packageJson.version}`,
      )
    }
  }

  const iconFiles = new Set()
  const invalidIconPaths = new Set()
  if (manifest) {
    validateDriveRelease(manifest, env, errors)
    const maps = [
      ['manifest.icons', manifest.icons],
      ['manifest.action.default_icon', manifest.action?.default_icon],
    ]
    for (const [label, iconMap] of maps) {
      for (const size of REQUIRED_ICON_SIZES) {
        if (
          !iconMap ||
          typeof iconMap !== 'object' ||
          !iconPath(iconMap[size])
        ) {
          errors.push(`${label} is missing required size ${size}`)
        }
      }
      if (iconMap && typeof iconMap === 'object') {
        for (const value of Object.values(iconMap)) {
          if (isAbsoluteIconPath(value)) {
            const normalized = iconPath(value)
            if (!invalidIconPaths.has(normalized)) {
              errors.push(`icon path must be relative to build root: ${value}`)
              invalidIconPaths.add(normalized)
            }
            continue
          }
          const originalPath =
            typeof value === 'string' ? value.replace(/^[/\\]+/, '') : null
          const normalized = iconPath(value)
          if (!normalized) continue
          const resolved = path.resolve(buildRoot, normalized)
          const relative = path.relative(buildRoot, resolved)
          if (
            relative === '..' ||
            relative.startsWith(`..${path.sep}`) ||
            path.isAbsolute(relative)
          ) {
            if (!invalidIconPaths.has(normalized)) {
              errors.push(`icon path escapes build root: ${originalPath}`)
              invalidIconPaths.add(normalized)
            }
            continue
          }
          iconFiles.add(normalized)
        }
      }
    }
  }

  for (const iconFile of [...iconFiles].sort()) {
    try {
      await access(path.join(buildRoot, iconFile))
    } catch {
      errors.push(`icon file is missing: ${iconFile}`)
    }
  }

  if (errors.length > 0) {
    throw new Error(
      `Store build validation failed:\n${errors.map((error) => `- ${error}`).join('\n')}`,
    )
  }

  return {
    iconFiles: [...iconFiles].sort(),
    manifestPath,
    version: manifest.version,
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const result = await validateStoreBuild()
    console.log(
      `Store build validation passed for CogniPace ${result.version} with ${result.iconFiles.length} icon files.`,
    )
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  }
}
