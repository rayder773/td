import type { ReadonlySignal } from '../../core/signal'
import { EventOrchestrator } from '../../core/event-orchestrator'
import type { World } from '../../core/world'
import { buildings } from '../../Definitions'
import { worldPointToNearestTile } from '../../core/geometry'
import {
  createBuilding,
  type BuildingsModel,
  type GameComponentMap,
} from '../buildings'
import type { CameraModel } from '../camera'
import type { WorldGenerationModel } from '../world-generation'
import { createBuildPlacementCanvasLayer } from './canvas-view-model'
import type { BuildPlacementEventPayloads } from './events'
import {
  getAnchorTileForCenteredFootprint,
  getFootprintTiles,
} from './footprint'
import { createBuildPlacementHtmlSlots } from './html-view-model'
import { BuildPlacementState } from './state'
import { validatePlacement } from './validation'

export type BuildPlacementFeatureDependencies = {
  cameraModel: ReadonlySignal<CameraModel>
  worldModel: ReadonlySignal<WorldGenerationModel>
  buildingsModel: ReadonlySignal<BuildingsModel>
  world: World<GameComponentMap>
}

export function createBuildPlacementFeature(
  dependencies: BuildPlacementFeatureDependencies,
) {
  const events = new EventOrchestrator<BuildPlacementEventPayloads>()
  const state = new BuildPlacementState()
  const htmlSlots = createBuildPlacementHtmlSlots(state.snapshot)
  const canvasLayers = createBuildPlacementCanvasLayer(
    state.snapshot,
    dependencies.cameraModel,
    dependencies.worldModel,
    dependencies.buildingsModel,
  )

  events.register('buildPlacement.buildingToggled', (payload) => {
    state.toggleBuilding(payload.definitionId)
  })
  events.register('buildPlacement.pointerMoved', (payload) => {
    state.setPointerScreenPosition(payload)
  })
  events.register('buildPlacement.cancelRequested', () => {
    state.cancel()
  })
  events.register('buildPlacement.placeRequested', (payload) => {
    const snapshot = state.snapshot.get()

    if (snapshot.selectedDefinitionId === null) {
      return
    }

    const definition = buildings[snapshot.selectedDefinitionId]

    if (definition === undefined) {
      return
    }

    const camera = dependencies.cameraModel.get()
    const world = dependencies.worldModel.get()
    const buildingsModel = dependencies.buildingsModel.get()
    const centerTile = worldPointToNearestTile(
      camera.screenPointToWorldPoint(payload),
      world.tileSize,
    )
    const anchorTile = getAnchorTileForCenteredFootprint(
      centerTile,
      definition.footprint,
    )
    const footprintTiles = getFootprintTiles(anchorTile, definition.footprint)
    const validation = validatePlacement({
      definition,
      footprintTiles,
      bounds: world.bounds,
      getTerrainAtTile: world.getTerrainAtTile,
      isOccupied: buildingsModel.isOccupied,
    })

    if (!validation.canBuild) {
      return
    }

    createBuilding(dependencies.world, {
      definitionId: definition.key,
      anchorTile,
      footprintTiles,
    })
    state.cancel()
  })

  return {
    events,
    htmlSlots,
    canvasLayers,
  }
}

export { createBuildPlacementCanvasLayer } from './canvas-view-model'
export { createBuildPlacementHtmlSlots } from './html-view-model'
export { BuildPlacementBrowserAdapter } from './browser-adapter'
export type { BuildPlacementEventPayloads } from './events'
export type { BuildPlacementStateSnapshot } from './state'
