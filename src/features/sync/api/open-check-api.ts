import { sendMessage, type UiSurface } from '@/extension/runtime-client'

export function requestOpenCheckViaRuntime(surface: UiSurface) {
  return sendMessage('sync.requestOpenCheck', { surface })
}
