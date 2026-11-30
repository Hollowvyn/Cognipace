import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, unlink, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, it } from 'vitest'

import { validateStoreBuild as validate } from './validate-store-build.mjs'

function validateStoreBuild({ rootDir, env = {} }) {
  return validate({ rootDir, env })
}

const tempDirectories = []

afterEach(async () => {
  await Promise.all(
    tempDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

async function createFixture({ manifest, version = '1.3.0', files = [] }) {
  const rootDir = await mkdtemp(
    path.join(os.tmpdir(), 'cognipace-store-build-'),
  )
  tempDirectories.push(rootDir)
  const buildDir = path.join(rootDir, 'dist', 'chrome-mv3')
  await mkdir(buildDir, { recursive: true })
  await writeFile(
    path.join(rootDir, 'package.json'),
    JSON.stringify({ version }),
  )
  if (manifest !== undefined) {
    await writeFile(
      path.join(buildDir, 'manifest.json'),
      JSON.stringify(manifest),
    )
  }
  await Promise.all(
    files.map(async (file) => {
      const filePath = path.join(buildDir, file)
      await mkdir(path.dirname(filePath), { recursive: true })
      await writeFile(filePath, 'icon')
    }),
  )
  return rootDir
}

const completeIcons = {
  16: 'icons/16.png',
  32: 'icons/32.png',
  48: 'icons/48.png',
  128: 'icons/128.png',
}
const REQUIRED_ICON_SIZES = ['16', '32', '48', '128']
const driveClientId = '1234-store-fixture.apps.googleusercontent.com'
const driveScope = 'https://www.googleapis.com/auth/drive.file'
const driveHost = 'https://www.googleapis.com/*'
const driveFlag = { COGNIPACE_REQUIRE_DRIVE_BACKUP: '1' }
const driveEnv = {
  ...driveFlag,
  COGNIPACE_GOOGLE_OAUTH_CLIENT_ID: driveClientId,
}

function releaseManifest(overrides = {}) {
  return {
    manifest_version: 3,
    name: 'CogniPace',
    description: 'Local-first LeetCode review and study pacing.',
    version: '1.3.0',
    icons: completeIcons,
    action: { default_icon: completeIcons },
    ...overrides,
  }
}

function driveManifest(overrides = {}) {
  return releaseManifest({
    oauth2: { client_id: driveClientId, scopes: [driveScope] },
    permissions: ['storage'],
    host_permissions: ['https://leetcode.com/*'],
    optional_permissions: ['identity'],
    optional_host_permissions: [
      driveHost,
      'https://gist.githubusercontent.com/*',
    ],
    ...overrides,
  })
}

const overlayModuleFiles = [
  'content-scripts/leetcode.js',
  'content-scripts/leetcode-module.js',
  'content-scripts/overlay-modules/expanded-fixture.js',
]
const overlayModuleResources = [
  'content-scripts/leetcode.css',
  'content-scripts/leetcode-module.js',
  'content-scripts/overlay-modules/*.js',
]
function withOverlay(manifest) {
  return {
    ...manifest,
    content_scripts: [
      {
        matches: ['https://leetcode.com/problems/*'],
        js: ['content-scripts/leetcode.js'],
      },
    ],
    web_accessible_resources: [
      {
        resources: overlayModuleResources.slice(1),
        matches: ['https://leetcode.com/*', 'https://www.leetcode.com/*'],
        use_dynamic_url: false,
      },
      {
        resources: ['content-scripts/leetcode.css'],
        matches: ['https://leetcode.com/*', 'https://www.leetcode.com/*'],
        use_dynamic_url: true,
      },
    ],
  }
}

describe('overlay module public-resource boundary', () => {
  it('accepts the bounded module resources for default and optional Drive packages', async () => {
    for (const [manifest, env] of [
      [releaseManifest(), {}],
      [driveManifest(), driveEnv],
    ]) {
      const rootDir = await createFixture({
        manifest: withOverlay(manifest),
        files: [...Object.values(completeIcons), ...overlayModuleFiles],
      })
      await validateStoreBuild({ rootDir, env })
    }
  })
  it.each([
    { resources: ['content-scripts/*'] },
    { resources: [...overlayModuleResources, 'background.js'] },
    {
      resources: [
        ...overlayModuleResources,
        'content-scripts/overlay-modules/*.map',
      ],
    },
    { matches: ['<all_urls>'] },
    { use_dynamic_url: true },
  ])('rejects broadened overlay module disclosure %j', async (change) => {
    const manifest = withOverlay(releaseManifest())
    Object.assign(manifest.web_accessible_resources[0], change)
    const rootDir = await createFixture({
      manifest,
      files: [...Object.values(completeIcons), ...overlayModuleFiles],
    })
    await assert.rejects(validateStoreBuild({ rootDir }), /overlay module/)
  })
  it('rejects disabling dynamic URLs for the existing stylesheet', async () => {
    const manifest = withOverlay(releaseManifest())
    manifest.web_accessible_resources[1].use_dynamic_url = false
    const rootDir = await createFixture({
      manifest,
      files: [...Object.values(completeIcons), ...overlayModuleFiles],
    })
    await assert.rejects(
      validateStoreBuild({ rootDir }),
      /wrong dynamic URL policy: content-scripts\/leetcode.css/,
    )
  })
  it('rejects a missing module or an exposed map in the dedicated module folder', async () => {
    const missing = await createFixture({
      manifest: withOverlay(releaseManifest()),
      files: [...Object.values(completeIcons), overlayModuleFiles[0]],
    })
    await assert.rejects(
      validateStoreBuild({ rootDir: missing }),
      /overlay module/,
    )
    const mapped = await createFixture({
      manifest: withOverlay(releaseManifest()),
      files: [
        ...Object.values(completeIcons),
        ...overlayModuleFiles,
        'content-scripts/overlay-modules/expanded.js.map',
      ],
    })
    await assert.rejects(
      validateStoreBuild({ rootDir: mapped }),
      /overlay module/,
    )
  })
})

describe('validateStoreBuild', () => {
  it('accepts the approved optional Drive release configuration', async () => {
    const rootDir = await createFixture({
      manifest: driveManifest(),
      files: Object.values(completeIcons),
    })

    await validateStoreBuild({ rootDir, env: driveEnv })
  })

  it('rejects a Drive release flag with no public client ID', async () => {
    const rootDir = await createFixture({
      manifest: releaseManifest(),
      files: Object.values(completeIcons),
    })

    await assert.rejects(
      validateStoreBuild({ rootDir, env: driveFlag }),
      /COGNIPACE_GOOGLE_OAUTH_CLIENT_ID/,
    )
  })

  it('rejects an already Drive-enabled artifact when the expected release ID is missing', async () => {
    const rootDir = await createFixture({
      manifest: driveManifest(),
      files: Object.values(completeIcons),
    })

    await assert.rejects(
      validateStoreBuild({ rootDir, env: {} }),
      /COGNIPACE_GOOGLE_OAUTH_CLIENT_ID/,
    )
  })

  it('validates an opted-in manifest even when only the public client ID is set', async () => {
    const rootDir = await createFixture({
      manifest: releaseManifest(),
      files: Object.values(completeIcons),
    })

    await assert.rejects(
      validateStoreBuild({
        rootDir,
        env: { COGNIPACE_GOOGLE_OAUTH_CLIENT_ID: driveClientId },
      }),
      /oauth2.client_id/,
    )
  })

  it.each([
    [
      {
        oauth2: {
          client_id: 'wrong.apps.googleusercontent.com',
          scopes: [driveScope],
        },
      },
      /oauth2.client_id/,
    ],
    [
      {
        oauth2: {
          client_id: driveClientId,
          scopes: [driveScope, 'https://www.googleapis.com/auth/drive'],
        },
      },
      /oauth2.scopes/,
    ],
    [
      {
        oauth2: {
          client_id: driveClientId,
          scopes: [driveScope],
          client_secret: 'fixture-value-never-print',
        },
      },
      /only contain client_id and scopes/,
    ],
    [{ optional_permissions: [] }, /optional_permissions.*identity/],
    [{ optional_host_permissions: [] }, /optional_host_permissions.*Drive/],
    [
      { optional_host_permissions: [driveHost, '<all_urls>'] },
      /optional_host_permissions.*Drive/,
    ],
    [
      { permissions: ['identity'], host_permissions: [] },
      /identity must not be mandatory/,
    ],
    [
      { host_permissions: [driveHost] },
      /Drive host access must not be mandatory/,
    ],
    [
      { host_permissions: ['*://*.googleapis.com/*'] },
      /Drive host access must not be mandatory/,
    ],
    [
      { host_permissions: ['<all_urls>'] },
      /Drive host access must not be mandatory/,
    ],
    [
      { permissions: ['https://www.googleapis.com/drive/*'] },
      /Drive host access must not be mandatory/,
    ],
  ])(
    'rejects a nonconforming Drive release manifest %j',
    async (overrides, expected) => {
      const rootDir = await createFixture({
        manifest: driveManifest(overrides),
        files: Object.values(completeIcons),
      })
      await assert.rejects(
        validateStoreBuild({ rootDir, env: driveEnv }),
        (error) => {
          assert.match(error.message, expected)
          assert.doesNotMatch(
            error.message,
            /fixture-value-never-print|wrong\.apps|1234-store-fixture/,
          )
          return true
        },
      )
    },
  )

  it('accepts a valid MV3 identity, version, and complete icon maps', async () => {
    const rootDir = await createFixture({
      manifest: {
        manifest_version: 3,
        name: 'CogniPace',
        description: 'Local-first LeetCode review and study pacing.',
        version: '1.3.0',
        icons: completeIcons,
        action: { default_icon: { ...completeIcons } },
      },
      files: Object.values(completeIcons),
    })

    const result = await validateStoreBuild({ rootDir })

    assert.deepEqual(result, {
      iconFiles: Object.values(completeIcons).sort(),
      manifestPath: path.join(rootDir, 'dist', 'chrome-mv3', 'manifest.json'),
      version: '1.3.0',
    })
  })

  it('accepts complete slash-prefixed WXT root icon resources', async () => {
    const rootIcons = Object.fromEntries(
      REQUIRED_ICON_SIZES.map((size) => [size, `/icon-${size}.png`]),
    )
    const rootDir = await createFixture({
      manifest: {
        manifest_version: 3,
        name: 'CogniPace',
        description: 'Local-first LeetCode review and study pacing.',
        version: '1.3.0',
        icons: rootIcons,
        action: { default_icon: { ...rootIcons } },
      },
      files: Object.values(rootIcons).map((file) => file.slice(1)),
    })

    const result = await validateStoreBuild({ rootDir })

    assert.deepEqual(
      result.iconFiles,
      Object.values(rootIcons)
        .map((file) => file.slice(1))
        .sort(),
    )
  })

  it('aggregates identity, version, icon-size, and missing-file failures', async () => {
    const rootDir = await createFixture({
      manifest: {
        manifest_version: 2,
        name: 'Wrong Name',
        description: 'Wrong description',
        version: '2.0.0',
        icons: {
          16: 'icons/missing.png',
          32: 'icons/missing.png',
          48: 'icons/missing.png',
        },
        action: {
          default_icon: {
            16: 'icons/missing.png',
            32: 'icons/missing.png',
            128: 'icons/missing.png',
          },
        },
      },
      files: [],
    })

    await assert.rejects(validateStoreBuild({ rootDir }), (error) => {
      assert.match(error.message, /^Store build validation failed:/)
      for (const expected of [
        'manifest_version must be 3',
        'name must be exactly "CogniPace"',
        'description must be exactly "Local-first LeetCode review and study pacing."',
        'manifest version 2.0.0 does not match package.json version 1.3.0',
        'manifest.icons is missing required size 128',
        'manifest.action.default_icon is missing required size 48',
        'icon file is missing: icons/missing.png',
      ]) {
        assert.match(
          error.message,
          new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
        )
      }
      return true
    })
  })

  it('rejects malformed icon values instead of treating them as declared paths', async () => {
    const rootDir = await createFixture({
      manifest: {
        manifest_version: 3,
        name: 'CogniPace',
        description: 'Local-first LeetCode review and study pacing.',
        version: '1.3.0',
        icons: { ...completeIcons, 16: 1 },
        action: { default_icon: { ...completeIcons, 32: {} } },
      },
      files: Object.values(completeIcons),
    })

    await assert.rejects(validateStoreBuild({ rootDir }), (error) => {
      assert.match(error.message, /manifest\.icons is missing required size 16/)
      assert.match(
        error.message,
        /manifest\.action\.default_icon is missing required size 32/,
      )
      return true
    })
  })

  it('rejects icon paths that escape the production build root', async () => {
    const rootDir = await createFixture({
      manifest: {
        manifest_version: 3,
        name: 'CogniPace',
        description: 'Local-first LeetCode review and study pacing.',
        version: '1.3.0',
        icons: Object.fromEntries(
          REQUIRED_ICON_SIZES.map((size) => [size, '../../package.json']),
        ),
        action: {
          default_icon: Object.fromEntries(
            REQUIRED_ICON_SIZES.map((size) => [size, '../../package.json']),
          ),
        },
      },
    })

    await assert.rejects(validateStoreBuild({ rootDir }), (error) => {
      assert.match(
        error.message,
        /icon path escapes build root: \.\.\/\.\.\/package\.json/,
      )
      assert.doesNotMatch(error.message, /icon file is missing/)
      return true
    })
  })

  it('rejects nested traversal using Windows separators', async () => {
    const rootDir = await createFixture({
      manifest: {
        manifest_version: 3,
        name: 'CogniPace',
        description: 'Local-first LeetCode review and study pacing.',
        version: '1.3.0',
        icons: { ...completeIcons, 16: String.raw`icons\..\..\package.json` },
        action: { default_icon: { ...completeIcons } },
      },
      files: Object.values(completeIcons),
    })

    await assert.rejects(validateStoreBuild({ rootDir }), (error) => {
      assert.ok(
        error.message.includes(
          String.raw`icon path escapes build root: icons\..\..\package.json`,
        ),
      )
      assert.doesNotMatch(error.message, /icon file is missing/)
      return true
    })
  })

  it('rejects empty-string icon entries', async () => {
    const rootDir = await createFixture({
      manifest: {
        manifest_version: 3,
        name: 'CogniPace',
        description: 'Local-first LeetCode review and study pacing.',
        version: '1.3.0',
        icons: { ...completeIcons, 16: '' },
        action: { default_icon: { ...completeIcons, 16: '' } },
      },
      files: Object.values(completeIcons),
    })

    await assert.rejects(validateStoreBuild({ rootDir }), (error) => {
      assert.match(error.message, /manifest\.icons is missing required size 16/)
      assert.match(
        error.message,
        /manifest\.action\.default_icon is missing required size 16/,
      )
      return true
    })
  })

  it('rejects absolute filesystem icon paths while allowing WXT root resources', async () => {
    const rootDir = await createFixture({
      manifest: {
        manifest_version: 3,
        name: 'CogniPace',
        description: 'Local-first LeetCode review and study pacing.',
        version: '1.3.0',
        icons: { ...completeIcons, 16: '/tmp/accepted.png' },
        action: { default_icon: { ...completeIcons, 16: '/icon-16.png' } },
      },
      files: [...Object.values(completeIcons), 'icon-16.png'],
    })

    await assert.rejects(validateStoreBuild({ rootDir }), (error) => {
      assert.match(
        error.message,
        /icon path must be relative to build root: \/tmp\/accepted\.png/,
      )
      return true
    })
  })

  it('rejects Windows drive-absolute icon paths', async () => {
    const rootDir = await createFixture({
      manifest: {
        manifest_version: 3,
        name: 'CogniPace',
        description: 'Local-first LeetCode review and study pacing.',
        version: '1.3.0',
        icons: { ...completeIcons, 16: String.raw`C:\tmp\accepted.png` },
        action: { default_icon: { ...completeIcons } },
      },
      files: Object.values(completeIcons),
    })

    await assert.rejects(validateStoreBuild({ rootDir }), (error) => {
      assert.match(
        error.message,
        /icon path must be relative to build root: C:\\tmp\\accepted\.png/,
      )
      return true
    })
  })

  it('rejects null JSON values for the manifest and package metadata', async () => {
    const rootDir = await createFixture({ manifest: null })
    await writeFile(path.join(rootDir, 'package.json'), 'null')

    await assert.rejects(validateStoreBuild({ rootDir }), (error) => {
      assert.match(error.message, /production manifest must be a JSON object/)
      assert.match(error.message, /package\.json must be a JSON object/)
      assert.doesNotMatch(error.message, /TypeError/)
      return true
    })
  })

  it('accepts an in-root icon filename beginning with two dots', async () => {
    const icons = { ...completeIcons, 16: '..16.png' }
    const rootDir = await createFixture({
      manifest: {
        manifest_version: 3,
        name: 'CogniPace',
        description: 'Local-first LeetCode review and study pacing.',
        version: '1.3.0',
        icons,
        action: { default_icon: { ...icons } },
      },
      files: Object.values(icons),
    })

    const result = await validateStoreBuild({ rootDir })

    assert.ok(result.iconFiles.includes('..16.png'))
  })

  it('reports a missing production manifest', async () => {
    const rootDir = await createFixture({ manifest: undefined })

    await assert.rejects(validateStoreBuild({ rootDir }), (error) => {
      assert.match(error.message, /manifest\.json/)
      assert.match(error.message, /could not be read/)
      return true
    })
  })

  it('reports an unreadable package manifest', async () => {
    const rootDir = await createFixture({
      manifest: {
        manifest_version: 3,
        name: 'CogniPace',
        description: 'Local-first LeetCode review and study pacing.',
        version: '1.3.0',
        icons: completeIcons,
        action: { default_icon: { ...completeIcons } },
      },
      files: Object.values(completeIcons),
    })
    await unlink(path.join(rootDir, 'package.json'))

    await assert.rejects(validateStoreBuild({ rootDir }), (error) => {
      assert.match(error.message, /package\.json could not be read/)
      return true
    })
  })
})
