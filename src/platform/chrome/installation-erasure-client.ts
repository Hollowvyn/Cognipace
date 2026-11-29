export const eraseEpochSessionKey = 'cognipace-erasure-epoch'

export function clearErasedSurfaceStorage(
  surface: {
    extensionPage: boolean
    localStorage: Pick<Storage, 'clear'>
    sessionStorage: Pick<Storage, 'clear' | 'setItem'>
  },
  epoch: string,
) {
  if (!surface.extensionPage) return
  surface.localStorage.clear()
  surface.sessionStorage.clear()
  surface.sessionStorage.setItem(eraseEpochSessionKey, epoch)
}
