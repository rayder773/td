import type { CanvasLayerViewModel } from '../../app-shell-module/surfaces/canvas/types'
import { buildings } from '../../Definitions'
import { computed, type ReadonlySignal } from '../../core/signal'
import type { CameraModel } from '../camera'
import type { WorldGenerationModel } from '../world-generation'
import type { BuildingsModel } from './model'

export function createBuildingsCanvasLayer(
  buildingsModel: ReadonlySignal<BuildingsModel>,
  worldModel: ReadonlySignal<WorldGenerationModel>,
  cameraModel: ReadonlySignal<CameraModel>,
): ReadonlySignal<CanvasLayerViewModel[]> {
  return computed([buildingsModel, worldModel, cameraModel], () => {
    const model = buildingsModel.get()
    const world = worldModel.get()
    const camera = cameraModel.get()

    return [
      {
        id: 'built-buildings',
        zIndex: 20,
        rectangles: model.buildings.flatMap((building) => {
          const definition = buildings[building.definitionId]

          if (definition === undefined) {
            return []
          }

          return building.footprintTiles.map((tile) => ({
            x: tile.x * world.tileSize - camera.x,
            y: tile.y * world.tileSize - camera.y,
            width: world.tileSize,
            height: world.tileSize,
            color: definition.color,
          }))
        }),
      },
    ]
  })
}
