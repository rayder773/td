import type { CameraState } from '../state'

export function panCamera(
  state: CameraState,
  payload: {
    deltaX: number
    deltaY: number
    worldWidth: number
    worldHeight: number
  },
): void {
  const snapshot = state.snapshot.get()
  const maxX = Math.max(0, payload.worldWidth - snapshot.viewportWidth)
  const maxY = Math.max(0, payload.worldHeight - snapshot.viewportHeight)

  state.setPosition(
    clamp(snapshot.x + payload.deltaX, 0, maxX),
    clamp(snapshot.y + payload.deltaY, 0, maxY),
  )
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
