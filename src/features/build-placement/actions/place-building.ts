import { worldPointToNearestTile } from '../../../core/geometry'
import { buildings } from '../../../Definitions'
import { createBuilding } from '../../buildings'
import { getAnchorTileForCenteredFootprint, getFootprintTiles } from '../footprint'
import { validatePlacement } from '../validation'
import type { ReadonlySignal } from '../../../core/signal'
import type { World } from '../../../core/world'
import type { BuildingsModel, GameComponentMap } from '../../buildings'
import type { CameraModel } from '../../camera'
import type { WorldGenerationModel } from '../../world-generation'
import type { BuildPlacementState } from '../state'

export function placeBuilding(dependencies: {
  state: BuildPlacementState
  cameraModel: ReadonlySignal<CameraModel>
  worldModel: ReadonlySignal<WorldGenerationModel>
  buildingsModel: ReadonlySignal<BuildingsModel>
  world: World<GameComponentMap>
  screenPoint: { x: number; y: number }
}): void {
  const snapshot = dependencies.state.snapshot.get()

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
    camera.screenPointToWorldPoint(dependencies.screenPoint),
    world.tileSize,
  )
  const anchorTile = getAnchorTileForCenteredFootprint(centerTile, definition.footprint)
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
  dependencies.state.cancel()
}
