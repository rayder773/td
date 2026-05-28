import type { Point } from '../../../core/geometry'
import type { BuildPlacementState } from '../state'

export function updatePointerPosition(
  state: BuildPlacementState,
  point: Point,
): void {
  state.setPointerScreenPosition(point)
}
