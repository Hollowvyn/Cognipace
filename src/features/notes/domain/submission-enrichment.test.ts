import { describe, expect, it } from 'vitest'
import {
  archiveCodeByteLimit,
  prepareSubmissionCode,
  prepareSubmissionDiagnostics,
  preferCompleteSnapshot,
} from './submission-enrichment'

describe('archive submission enrichment', () => {
  it('promotes missing snapshots while preserving complete snapshots', () => {
    const missing = { completeness: 'missing' as const }
    const partial = { completeness: 'partial' as const }
    const complete = { completeness: 'complete' as const }
    expect(preferCompleteSnapshot(missing, partial).completeness).toBe(
      'partial',
    )
    expect(preferCompleteSnapshot(partial, complete).completeness).toBe(
      'complete',
    )
    expect(preferCompleteSnapshot(complete, partial).completeness).toBe(
      'complete',
    )
  })

  it('keeps original code whitespace and records no body above the UTF-8 limit', async () => {
    const body = '\n    let café = "🧩";\r\n'
    const code = await prepareSubmissionCode({ completeness: 'complete', body })
    expect(code).toMatchObject({
      completeness: 'complete',
      payload: { body, byteLength: new TextEncoder().encode(body).byteLength },
    })
    expect(
      await prepareSubmissionCode({
        completeness: 'complete',
        body: 'é'.repeat(archiveCodeByteLimit),
      }),
    ).toEqual({
      completeness: 'missing',
      payload: null,
      unavailableReason: 'oversized',
    })
    expect(
      await prepareSubmissionCode({
        completeness: 'missing',
        reason: 'oversized',
      }),
    ).toEqual({
      completeness: 'missing',
      payload: null,
      unavailableReason: 'oversized',
    })
  })

  it('omits over-limit diagnostics without truncation and keeps bounded values', () => {
    expect(
      prepareSubmissionDiagnostics({
        errorMessage: 'a'.repeat(2001),
        lastTestcase: 'case',
      }),
    ).toMatchObject({
      diagnostics: { errorMessage: null, lastTestcase: 'case' },
      omittedDiagnostics: ['errorMessage'],
    })
  })
})
