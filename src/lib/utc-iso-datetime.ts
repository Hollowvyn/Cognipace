import { z } from 'zod'

/** Preserve the UTC minute/second precision accepted by existing local backups. */
export const utcIsoDatetimeSchema = z.union([
  z.iso.datetime(),
  z.iso.datetime({ precision: -1 }),
])
