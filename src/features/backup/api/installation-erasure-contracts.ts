import { z } from 'zod'

export const eraseInstallationRequestSchema = z.strictObject({
  surface: z.literal('dashboard'),
  commandId: z.uuid(),
  confirmation: z.literal('erase-installation'),
})
export const installationErasureStateSchema = z.strictObject({
  pending: z.boolean(),
})
export const installationErasedResultSchema = z.strictObject({
  status: z.literal('erased'),
})
export const installationErasedEventSchema = z.strictObject({
  epoch: z.string().min(1),
})
export type EraseInstallationRequest = z.infer<
  typeof eraseInstallationRequestSchema
>
