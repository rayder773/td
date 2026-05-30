import { cancelPlacement } from './actions/cancel-placement'
import { toggleSelectedBuilding } from './actions/toggle-selected-building'
import { updatePointerPosition } from './actions/update-pointer-position'
import type { EventOrchestrator } from '../../core/event-orchestrator'
import type { BuildPlacementEventPayloads } from './events'
import type { BuildPlacementState } from './state'

export function registerBuildPlacementEventActions(
  events: EventOrchestrator<BuildPlacementEventPayloads>,
  dependencies: {
    state: BuildPlacementState
    placeBuilding: (point: { x: number; y: number }) => void
  },
): () => void {
  return events.register({
    'buildPlacement.buildingToggled': ({ definitionId }) => {
      toggleSelectedBuilding(dependencies.state, definitionId)
    },
    'buildPlacement.pointerMoved': (point) => {
      updatePointerPosition(dependencies.state, point)
    },
    'buildPlacement.cancelRequested': () => {
      cancelPlacement(dependencies.state)
    },
    'buildPlacement.placeRequested': (point) => {
      dependencies.placeBuilding(point)
    },
  })
}
