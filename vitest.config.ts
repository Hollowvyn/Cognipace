import { configDefaults, defineConfig } from 'vitest/config'
import { WxtVitest } from 'wxt/testing/vitest-plugin'

export default defineConfig({
  plugins: await WxtVitest({
    dev: {
      server: {
        host: '127.0.0.1',
        port: 3000,
        strictPort: true,
      },
    },
  }),
  test: {
    environment: 'jsdom',
    // Bound SQLite/runtime contention without relaxing assertions or timeouts.
    maxWorkers: 2,
    exclude: [
      ...configDefaults.exclude,
      '.worktrees/**',
      'test-results/**',
      'tests/e2e/**',
    ],
    coverage: {
      provider: 'v8',
      // Include untested production files; Vitest 4 removed coverage.all.
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        '**/*.test.{ts,tsx}',
        '**/*.d.ts',
        '**/testing/**',
        // Generated migration text is validated by db:check and database tests.
        'src/platform/db/migration-sql.ts',
      ],
      reporter: ['text-summary', 'json-summary', 'html'],
      reportsDirectory: 'test-results/coverage',
      reportOnFailure: true,
    },
    globals: true,
    setupFiles: ['./src/testing/setup-tests.ts'],
    env: { TZ: 'UTC' },
  },
})
