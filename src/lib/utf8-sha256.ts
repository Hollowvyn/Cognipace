import { sha256 } from '@noble/hashes/sha256'
import { bytesToHex } from '@noble/hashes/utils'

const encoder = new TextEncoder()
const textSliceLength = 16 * 1024

function isHighSurrogate(unit: number) {
  return unit >= 0xd800 && unit <= 0xdbff
}

function isLowSurrogate(unit: number) {
  return unit >= 0xdc00 && unit <= 0xdfff
}

export function createUtf8Sha256() {
  const hash = sha256.create()
  const scratch = new Uint8Array(textSliceLength * 3)
  let trailingHighSurrogate = ''

  function write(text: string) {
    const { written } = encoder.encodeInto(text, scratch)
    hash.update(scratch.subarray(0, written))
  }

  function flushTrailingUnit() {
    if (!trailingHighSurrogate) return
    write(trailingHighSurrogate)
    trailingHighSurrogate = ''
  }

  return {
    update(text: string) {
      if (!text) return
      let start = 0
      if (trailingHighSurrogate && isLowSurrogate(text.charCodeAt(0))) {
        write(trailingHighSurrogate + text[0]!)
        trailingHighSurrogate = ''
        start = 1
      } else {
        flushTrailingUnit()
      }

      let limit = text.length
      if (isHighSurrogate(text.charCodeAt(limit - 1))) {
        trailingHighSurrogate = text[--limit]!
      }
      while (start < limit) {
        let end = Math.min(start + textSliceLength, limit)
        if (end < limit && isHighSurrogate(text.charCodeAt(end - 1))) end--
        write(text.slice(start, end))
        start = end
      }
    },
    updateBytes(bytes: Uint8Array) {
      if (!bytes.length) return
      flushTrailingUnit()
      hash.update(bytes)
    },
    digestHex() {
      flushTrailingUnit()
      return bytesToHex(hash.digest())
    },
  }
}
