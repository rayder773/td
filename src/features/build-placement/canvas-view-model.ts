import type { CanvasLayerViewModel } from '../../app-shell-module/surfaces/canvas/types'
import { buildings } from '../../Definitions'
import { worldPointToNearestTile } from '../../core/geometry'
import { computed, type ReadonlySignal } from '../../core/signal'
import type { BuildingsModel } from '../buildings'
import type { CameraModel } from '../camera'
import type { WorldGenerationModel } from '../world-generation'
import {
  getAnchorTileForCenteredFootprint,
  getFootprintTiles,
} from './footprint'
import type { BuildPlacementStateSnapshot } from './state'
import { validatePlacement } from './validation'

export function createBuildPlacementCanvasLayer(
  state: ReadonlySignal<BuildPlacementStateSnapshot>,
  cameraModel: ReadonlySignal<CameraModel>,
  worldModel: ReadonlySignal<WorldGenerationModel>,
  buildingsModel: ReadonlySignal<BuildingsModel>,
): ReadonlySignal<CanvasLayerViewModel[]> {
  return computed([state, cameraModel, worldModel, buildingsModel], () => {
    const snapshot = state.get()

    if (
      snapshot.selectedDefinitionId === null ||
      snapshot.pointerScreenPosition === null
    ) {
      return []
    }

    const definition = buildings[snapshot.selectedDefinitionId]

    if (definition === undefined) {
      return []
    }

    const camera = cameraModel.get()
    const world = worldModel.get()
    const buildingState = buildingsModel.get()
    const pointerWorld = camera.screenPointToWorldPoint(
      snapshot.pointerScreenPosition,
    )
    const centerTile = worldPointToNearestTile(pointerWorld, world.tileSize)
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
      isOccupied: buildingState.isOccupied,
    })

    return [
      {
        id: 'build-placement-preview',
        zIndex: 30,
        rectangles: validation.cells.map((cell) => ({
          x: cell.x * world.tileSize - camera.x,
          y: cell.y * world.tileSize - camera.y,
          width: world.tileSize,
          height: world.tileSize,
          color: cell.isValid ? `${definition.color}88` : '#ff334488',
        })),
      },
    ]
  })
}
