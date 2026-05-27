import type { CameraState } from '../state'

export function resizeViewport(
  state: CameraState,
  payload: {
    width: number
    height: number
    worldWidth: number
    worldHeight: number
  },
): void {
  state.setViewport(payload.width, payload.height)

  const snapshot = state.snapshot.get()
  const maxX = Math.max(0, payload.worldWidth - snapshot.viewportWidth)
  const maxY = Math.max(0, payload.worldHeight - snapshot.viewportHeight)

  state.setPosition(Math.min(snapshot.x, maxX), Math.min(snapshot.y, maxY))
}
