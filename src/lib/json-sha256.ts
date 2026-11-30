import { message as uiMessage } from '@/lib/i18n'
import {
  msgCannotSerializeCircularJSON,
  msgDoNotKnowHowToSerializeABigInt,
} from '@/lib/i18n/messages'
import { createUtf8Sha256 } from './utf8-sha256'

const fragmentLength = 16 * 1024
type Write = (text: string) => void

function writeString(value: string, write: Write) {
  write('"')
  for (let start = 0; start < value.length; ) {
    let end = Math.min(start + fragmentLength, value.length)
    const last = value.charCodeAt(end - 1)
    if (end < value.length && last >= 0xd800 && last <= 0xdbff) end--
    write(JSON.stringify(value.slice(start, end)).slice(1, -1))
    start = end
  }
  write('"')
}

function normalizeJsonValue(value: unknown, key: string): unknown {
  if (
    (typeof value === 'object' && value !== null) ||
    typeof value === 'function' ||
    typeof value === 'bigint'
  ) {
    const { toJSON } = value as { toJSON?: unknown }
    if (typeof toJSON === 'function') {
      value = Reflect.apply(toJSON, value, [key])
    }
  }
  if (value instanceof Number) return Number(value)
  if (value instanceof String) return String(value)
  if (value instanceof Boolean) return Boolean.prototype.valueOf.call(value)
  return value
}

function omitted(value: unknown) {
  return (
    value === undefined ||
    typeof value === 'function' ||
    typeof value === 'symbol'
  )
}

function writeJson(value: unknown, stable: boolean, write: Write) {
  const ancestors = new Set<object>()
  function visit(current: unknown, absent: string) {
    if (typeof current === 'string') {
      writeString(current, write)
      return
    }
    if (current === null || typeof current !== 'object') {
      if (!stable && typeof current === 'bigint') {
        throw new TypeError(uiMessage(msgDoNotKnowHowToSerializeABigInt))
      }
      write(
        !stable && omitted(current)
          ? absent
          : (JSON.stringify(current) ?? absent),
      )
      return
    }
    if (ancestors.has(current))
      throw new TypeError(uiMessage(msgCannotSerializeCircularJSON))
    ancestors.add(current)
    if (Array.isArray(current)) {
      write('[')
      const length = current.length
      for (let index = 0; index < length; index++) {
        if (index) write(',')
        const entry: unknown = current[index]
        visit(
          stable ? entry : normalizeJsonValue(entry, String(index)),
          stable ? '' : 'null',
        )
      }
      write(']')
    } else {
      write('{')
      let first = true
      function property(key: string, entry: unknown) {
        if (!first) write(',')
        first = false
        writeString(key, write)
        write(':')
        visit(entry, stable ? 'undefined' : '')
      }
      if (stable) {
        const entries = Object.entries(current).sort(([a], [b]) =>
          a.localeCompare(b),
        )
        for (const [key, entry] of entries) property(key, entry)
      } else {
        const object = current as Record<string, unknown>
        for (const key of Object.keys(object)) {
          const entry = normalizeJsonValue(object[key], key)
          if (!omitted(entry)) property(key, entry)
        }
      }
      write('}')
    }
    ancestors.delete(current)
  }
  visit(stable ? value : normalizeJsonValue(value, ''), '')
}

/** Emit the JSON.stringify representation as bounded, UTF-8-safe fragments. */
export function writeJsonFragments(value: unknown, write: Write) {
  writeJson(value, false, write)
}

function digestJson(value: unknown, stable: boolean) {
  const hash = createUtf8Sha256()
  let buffered = ''
  writeJson(value, stable, (text) => {
    buffered += text
    if (buffered.length < fragmentLength) return
    hash.update(buffered)
    buffered = ''
  })
  hash.update(buffered)
  return hash.digestHex()
}

/** Hash the UTF-8 bytes emitted by JSON.stringify without a full JSON string. */
export function digestJsonSha256(value: unknown) {
  return digestJson(value, false)
}

/** Preserve the existing sorted archive staging identity across versions. */
export function digestStableJsonSha256(value: unknown) {
  return digestJson(value, true)
}
