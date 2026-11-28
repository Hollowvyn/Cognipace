import { describe, expect, it } from 'vitest'
import {
  externalSubmissionKey,
  observedAttemptKey,
} from './submission-identity'

describe('archive submission identity', () => {
  it('canonicalizes LeetCode hosts while preserving external identity', () => {
    expect(externalSubmissionKey('www.leetcode.com', '123')).toEqual(
      externalSubmissionKey('leetcode.com', '123'),
    )
    expect(externalSubmissionKey('leetcode.com', '123')).not.toEqual(
      externalSubmissionKey('leetcode.com', '124'),
    )
    expect(() => externalSubmissionKey('other.example', '123')).toThrow()
    expect(() => externalSubmissionKey('leetcode.com', 'not-an-id')).toThrow()
  })

  it('indexes the exact opaque attempt IDs already stored in v7', () => {
    expect(observedAttemptKey('attempt-a')).toBe('attempt-a')
    expect(observedAttemptKey('attempt-a')).not.toBe(
      observedAttemptKey('attempt-b'),
    )
    expect(() => observedAttemptKey(' ')).toThrow()
  })
})
