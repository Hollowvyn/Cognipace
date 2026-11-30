import { defineConfig } from '@playwright/test'

if (
  process.env.CI &&
  process.argv.some((argument) => argument.startsWith('--update-snapshots'))
) {
  throw new Error('CI cannot update the reviewed screenshot baselines')
}

const reportRoot =
  process.env.COGNIPACE_REPORT_ROOT ?? 'test-results/packaged-extension'

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '*.pw.mjs',
  timeout: 90_000,
  expect: { timeout: 12_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  outputDir: reportRoot,
  snapshotPathTemplate: '{testDir}/baselines/linux-amd64/{arg}{ext}',
  updateSnapshots: process.env.CI ? 'none' : undefined,
  reporter: [
    ['line'],
    ['json', { outputFile: `${reportRoot}/results.json` }],
    [
      'html',
      {
        outputFolder: process.env.COGNIPACE_REPORT_ROOT
          ? `${reportRoot}/report`
          : 'test-results/packaged-report',
        open: 'never',
      },
    ],
  ],
  use: {
    locale: 'en-US',
    timezoneId: 'UTC',
    colorScheme: 'light',
    reducedMotion: 'reduce',
  },
})
