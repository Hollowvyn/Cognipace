import { readPublicRuntimeMessage } from '@/platform/errors/public-runtime-error'

export function readErrorMessage(error: unknown, fallback: string) {
  return readPublicRuntimeMessage(error) ?? fallback
}
