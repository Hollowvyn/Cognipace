import { expect, it } from 'vitest'

import { createTestDb } from '@/platform/db/test-db'
import { getProblemForEdit } from './problems-service'

it('declares missing problem identity for controlled client recovery', async () => {
  const { db } = await createTestDb({ seed: false })
  await expect(
    getProblemForEdit(db, {
      surface: 'dashboard',
      problemSlug: 'missing-problem',
    }),
  ).rejects.toMatchObject({ code: 'CP_PROBLEM_NOT_FOUND' })
})
