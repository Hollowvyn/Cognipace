import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { finalizeProductionArtifacts } from './scripts/build-artifact-hygiene'
import { workerSafeAliases } from './scripts/worker-safe-resolution'
import {
  configureOverlayEsmBuild,
  overlayChunkPattern,
  overlayModulePath,
  overlayResourceMatches,
} from './scripts/overlay-esm-build'
import { defineConfig } from 'wxt'
import { driveManifestConfiguration } from './src/platform/google/drive-configuration'

interface GeneratedManifestBranding {
  name: string
  action?:
    | {
        default_title?: string | undefined
      }
    | undefined
}

const productionIcons = {
  16: '/icon-16.png',
  32: '/icon-32.png',
  48: '/icon-48.png',
  128: '/icon-128.png',
}

const developmentIcons = {
  16: '/extension-icons/cognipace-dev-16.png',
  32: '/extension-icons/cognipace-dev-32.png',
  48: '/extension-icons/cognipace-dev-48.png',
  128: '/extension-icons/cognipace-dev-128.png',
}

export default defineConfig({
  srcDir: 'src',
  outDir: 'dist',
  manifestVersion: 3,
  modules: ['@wxt-dev/module-react'],
  imports: false,
  manifest: ({ mode }) => {
    const isDevelopment = mode === 'development'
    const name = isDevelopment ? 'CogniPace Dev' : 'CogniPace'
    const icons = isDevelopment ? developmentIcons : productionIcons
    const description = isDevelopment
      ? 'Local-first LeetCode review and study pacing. (Dev Version)'
      : 'Local-first LeetCode review and study pacing.'

    return {
      name,
      description,
      icons,
      action: {
        default_icon: icons,
      },
      permissions: ['storage', 'alarms', 'notifications', 'unlimitedStorage'],
      ...driveManifestConfiguration(
        process.env.COGNIPACE_GOOGLE_OAUTH_CLIENT_ID,
        process.env.COGNIPACE_REQUIRE_DRIVE_BACKUP === '1',
      ),
      host_permissions: [
        'https://leetcode.com/*',
        'https://www.leetcode.com/*',
        'https://api.github.com/*',
        'https://api.openai.com/*',
        'https://api.anthropic.com/*',
        'https://generativelanguage.googleapis.com/*',
        'https://openrouter.ai/*',
      ],
      ...(isDevelopment
        ? {}
        : {
            web_accessible_resources: [
              {
                resources: [overlayModulePath, overlayChunkPattern],
                matches: [...overlayResourceMatches],
                // Chrome redirects dynamic module URLs to its static origin;
                // relative imports need static URLs. CSS remains dynamic.
                use_dynamic_url: false,
              },
            ],
          }),
      content_security_policy: {
        extension_pages:
          "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'; base-uri 'none'; form-action 'none';",
      },
    }
  },
  hooks: {
    'vite:build:extendConfig': (entrypoints, config) => {
      configureOverlayEsmBuild(entrypoints, config)
    },
    'build:done': async (wxt, output) => {
      if (wxt.config.mode !== 'production') return
      const revision =
        process.env.GITHUB_SHA ??
        execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
      await finalizeProductionArtifacts(
        wxt.config.outDir,
        join(wxt.config.root, '.private-source-maps'),
        revision,
      )
      for (const step of output.steps) {
        step.chunks = step.chunks.filter(
          (chunk) => !chunk.fileName.endsWith('.map'),
        )
      }
    },
    'build:manifestGenerated': (_, manifest: GeneratedManifestBranding) => {
      if (manifest.action) {
        manifest.action.default_title = manifest.name
      }
    },
  },
  vite: () => ({
    build: {
      sourcemap: 'hidden',
      rolldownOptions: {
        treeshake: { manualPureFunctions: ['console.debug'] },
      },
    },
    plugins: [tailwindcss()],
    optimizeDeps: {
      // WXT recreates dist during startup; scan only source entrypoints.
      entries: ['src/entrypoints/**/*.html'],
    },
    resolve: {
      alias: {
        ...workerSafeAliases,
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  }),
})
