import type { BuildPlacementState } from '../state'

export function toggleSelectedBuilding(
  state: BuildPlacementState,
  definitionId: string,
): void {
  state.toggleBuilding(definitionId)
}
