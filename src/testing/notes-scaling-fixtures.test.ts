import { expect, it } from 'vitest'
import { assertArchiveReferences } from '@/features/notes/domain/archive-validation'
import {
  createNotesScalingFixture,
  notesScalingCases,
  notesScalingProblemSlug,
} from './notes-scaling-fixtures'

it('keeps synthetic archive rows deterministic, linked, and distinct', async () => {
  const fixture = await createNotesScalingFixture({ count: 64 })
  expect(await createNotesScalingFixture({ count: 64 })).toEqual(fixture)
  await expect(
    assertArchiveReferences(fixture, [notesScalingProblemSlug]),
  ).resolves.toBeUndefined()
  expect(fixture.submissions).toHaveLength(64)
  const code = fixture.payloads.filter(
    (payload) => payload.kind === 'submitted-code',
  )
  expect(new Set(code.map(({ sha256 }) => sha256)).size).toBe(64)
  expect(new Set(fixture.submissions.map(({ status }) => status))).toEqual(
    new Set(['accepted', 'wrong-answer', 'runtime-error', 'compile-error']),
  )
  expect(new Set(fixture.submissions.map(({ language }) => language))).toEqual(
    new Set(['JavaScript', 'Python3']),
  )
  expect(
    fixture.submissions.some(({ reflection }) => reflection.revision > 0),
  ).toBe(true)
  expect(fixture.assessments.length).toBeGreaterThan(1)
  expect(
    fixture.assessments.some(
      ({ implementationPayloadId }) => implementationPayloadId !== null,
    ),
  ).toBe(true)
  expect(fixture.savedAiNotes.length).toBeGreaterThan(0)
  expect(fixture.notes[0]?.savedAiCollectionRevision).toBe(
    fixture.savedAiNotes.length,
  )
})

it('constructs exact stress-sized UTF-8 code bodies without reserving a giant test artifact', async () => {
  expect(notesScalingCases.standard.count).toBe(1_000)
  expect(notesScalingCases.stress).toEqual({
    count: 10_000,
    payloadBytesPerEntry: 20_480,
  })
  const fixture = await createNotesScalingFixture({
    ...notesScalingCases.stress,
    count: 5,
  })
  const code = fixture.payloads.filter(
    (payload) => payload.kind === 'submitted-code',
  )
  expect(code).toHaveLength(5)
  for (const payload of code) {
    expect(payload.byteLength).toBe(20_480)
    expect(new TextEncoder().encode(payload.body).byteLength).toBe(20_480)
    expect(payload.body).toContain('π')
  }
  expect(new Set(code.map(({ sha256 }) => sha256)).size).toBe(5)
})
