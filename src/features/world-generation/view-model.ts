import { computed, type ReadonlySignal } from '../../core/signal'
import type { CanvasLayerViewModel } from '../../app-shell-module/surfaces/canvas/types'
import type { CameraModel } from '../camera'
import type { WorldGenerationModel } from './model'

export function createTerrainCanvasLayer(
  worldModel: ReadonlySignal<WorldGenerationModel>,
  cameraModel: ReadonlySignal<CameraModel>,
): ReadonlySignal<CanvasLayerViewModel[]> {
  return computed([worldModel, cameraModel], () => {
    const world = worldModel.get()
    const camera = cameraModel.get()
    const viewportLeft = camera.x
    const viewportTop = camera.y
    const viewportRight = camera.x + camera.viewportWidth
    const viewportBottom = camera.y + camera.viewportHeight
    const chunkWorldSize = world.tileSize * world.chunkSize

    return [
      {
        id: 'terrain',
        zIndex: 0,
        rectangles: world.chunks.flatMap((chunk) => {
          const chunkLeft = chunk.chunkX * chunkWorldSize
          const chunkTop = chunk.chunkY * chunkWorldSize
          const chunkRight = chunkLeft + chunkWorldSize
          const chunkBottom = chunkTop + chunkWorldSize

          if (
            chunkRight <= viewportLeft ||
            chunkLeft >= viewportRight ||
            chunkBottom <= viewportTop ||
            chunkTop >= viewportBottom
          ) {
            return []
          }

          return chunk.tiles.flatMap((tile) => {
            const worldX = tile.x * world.tileSize
            const worldY = tile.y * world.tileSize
            const worldRight = worldX + world.tileSize
            const worldBottom = worldY + world.tileSize

            if (
              worldRight <= viewportLeft ||
              worldX >= viewportRight ||
              worldBottom <= viewportTop ||
              worldY >= viewportBottom
            ) {
              return []
            }

            return [
              {
                x: worldX - camera.x,
                y: worldY - camera.y,
                width: world.tileSize,
                height: world.tileSize,
                color: world.renderConfig.terrainColors[tile.terrain],
              },
            ]
          })
        }),
      },
    ]
  })
}
