import type { BuildPlacementState } from '../state'

export function cancelPlacement(state: BuildPlacementState): void {
  state.cancel()
}
