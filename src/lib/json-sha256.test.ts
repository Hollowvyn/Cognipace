import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'

import { digestJsonSha256, digestStableJsonSha256 } from './json-sha256'
import { createUtf8Sha256 } from './utf8-sha256'

const digest = (value: string | Uint8Array) =>
  createHash('sha256').update(value).digest('hex')

function legacyStableJson(value: unknown): string | undefined {
  if (Array.isArray(value)) return `[${value.map(legacyStableJson).join(',')}]`
  if (value !== null && typeof value === 'object') {
    return `{${Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(
        ([key, entry]) => `${JSON.stringify(key)}:${legacyStableJson(entry)}`,
      )
      .join(',')}}`
  }
  return JSON.stringify(value)
}

describe('incremental UTF-8 SHA-256', () => {
  it('matches a single encoding even when UTF-16 pairs span updates', () => {
    const chunks = [
      'before',
      '\ud83d',
      '',
      '\ude00middle\ud800',
      'after\udc00',
      '\ud800',
    ]
    const hash = createUtf8Sha256()
    for (const chunk of chunks) hash.update(chunk)
    expect(hash.digestHex()).toBe(digest(chunks.join('')))
  })

  it('accepts byte updates without treating binary data as text', () => {
    const bytes = new Uint8Array([0, 13, 255, 0, 1, 128])
    const hash = createUtf8Sha256()
    hash.updateBytes(bytes.subarray(0, 3))
    hash.updateBytes(bytes.subarray(3))
    expect(hash.digestHex()).toBe(digest(bytes))
  })
})

describe('incremental JSON digest compatibility', () => {
  it('matches the legacy input digest for order, omitted properties and array nulls', () => {
    const list = [undefined, undefined, NaN, Infinity, -0, '\ud800\udc00']
    Reflect.deleteProperty(list, '1')
    const values = [
      {
        z: 1,
        12: 'twelve',
        2: 'two',
        a: { missing: undefined, kept: null },
        list,
      },
      { date: new Date('2020-01-01T00:00:00.000Z'), nonFinite: NaN },
      null,
      undefined,
    ]
    for (const value of values) {
      expect(digestJsonSha256(value)).toBe(digest(JSON.stringify(value) ?? ''))
    }
  })

  it('preserves exact escaping when a long body meets slice boundaries', () => {
    const large =
      'x'.repeat(16_383) + '😀' + '\n\t\\"\ud800' + 'é😀'.repeat(100_000)
    const value = { id: 'code', body: large, retained: ['\udc00', large] }
    expect(digestJsonSha256(value)).toBe(digest(JSON.stringify(value)))
    expect(digestStableJsonSha256(value)).toBe(digest(legacyStableJson(value)!))
  })

  it('matches the legacy stage identity for nested key order and undefined values', () => {
    const list = [undefined, undefined, '😀', null]
    Reflect.deleteProperty(list, '1')
    const value = {
      B: 'a',
      z: 2,
      é: { z: list, a: undefined },
      a: { 11: 'eleven', 2: 'two', c: '\r\n' },
    }
    expect(digestStableJsonSha256(value)).toBe(digest(legacyStableJson(value)!))
    expect(digestStableJsonSha256(undefined)).toBe(digest(''))
  })
})
