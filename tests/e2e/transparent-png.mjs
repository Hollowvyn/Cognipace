import { deflateSync } from 'node:zlib'

/** A valid128×128 RGBA fixture with every alpha byte0, not a corrupt image. */
export function transparentPng(width = 128, height = 128) {
  const table = Array.from({ length: 256 }, (_, value) => {
    for (let bit = 0; bit < 8; bit++)
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
    return value >>> 0
  })
  function chunk(type, data) {
    const result = Buffer.alloc(data.length + 12)
    result.writeUInt32BE(data.length)
    result.write(type, 4, 'ascii')
    data.copy(result, 8)
    let checksum = 0xffffffff
    for (const byte of result.subarray(4, data.length + 8))
      checksum = table[(checksum ^ byte) & 255] ^ (checksum >>> 8)
    result.writeUInt32BE((checksum ^ 0xffffffff) >>> 0, data.length + 8)
    return result
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = 6
  const scanlines = Buffer.alloc(height * (1 + width * 4))
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(scanlines)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
