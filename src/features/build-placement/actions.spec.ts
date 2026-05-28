import { EventOrchestrator } from '../../core/event-orchestrator'
import { assertEqual } from '../../type-tests/assert'
import type { BuildPlacementEventPayloads } from './events'
import { registerBuildPlacementEventActions } from './register-event-actions'
import { BuildPlacementState } from './state'

export function runBuildPlacementActionSpecs(): void {
  const events = new EventOrchestrator<BuildPlacementEventPayloads>()
  const state = new BuildPlacementState()

  registerBuildPlacementEventActions(events, {
    state,
    placeBuilding: () => {},
  })

  events.dispatch('buildPlacement.buildingToggled', { definitionId: 'tower' })

  assertEqual(
    state.snapshot.get().selectedDefinitionId,
    'tower',
    'building toggle event delegates to named action',
  )
}
