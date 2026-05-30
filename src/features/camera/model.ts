import { computed } from '../../core/signal'
import type { Point } from '../../core/geometry'
import type { ReadonlySignal } from '../../core/signal'
import type { CameraSnapshot } from './state'

export type CameraWorldSize = {
  width: number
  height: number
}

export type CameraModel = CameraSnapshot & {
  screenPointToWorldPoint: (point: Point) => Point
}

export function createCameraModel(
  snapshot: ReadonlySignal<CameraSnapshot>,
): ReadonlySignal<CameraModel> {
  return computed([snapshot], () => {
    const camera = snapshot.get()

    return {
      ...camera,
      screenPointToWorldPoint: (point) => ({
        x: point.x + camera.x,
        y: point.y + camera.y,
      }),
    }
  })
}
