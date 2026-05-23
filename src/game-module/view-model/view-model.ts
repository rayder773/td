import { computed, type ReadonlySignal } from '../../core/signal'
import type { GameModel } from '../model/model'

export type TileViewModel = {
  x: number
  y: number
  width: number
  height: number
  color: string
}

export type GameViewModel = {
  screenWidth: number
  screenHeight: number
  camera: {
    x: number
    y: number
  } | null
  tiles: TileViewModel[]
}

export function createGameViewModel(
  model: ReadonlySignal<GameModel>,
): ReadonlySignal<GameViewModel> {
  return computed([model], () => {
    const gameModel = model.get()
    const renderConfig = gameModel.renderConfig
    const camera = gameModel.camera

    if (renderConfig === null || camera === null) {
      return {
        screenWidth: gameModel.screenWidth,
        screenHeight: gameModel.screenHeight,
        camera,
        tiles: [],
      }
    }

    const viewportLeft = camera.x
    const viewportTop = camera.y
    const viewportRight = camera.x + gameModel.screenWidth
    const viewportBottom = camera.y + gameModel.screenHeight
    const chunkWorldSize = gameModel.tileSize * gameModel.chunkSize
    const tiles: TileViewModel[] = []

    for (const chunk of gameModel.chunks) {
      const chunkLeft = chunk.chunkX * chunkWorldSize
      const chunkTop = chunk.chunkY * chunkWorldSize
      const chunkRight = chunkLeft + chunkWorldSize
      const chunkBottom = chunkTop + chunkWorldSize

      if (
        chunkRight < viewportLeft ||
        chunkLeft > viewportRight ||
        chunkBottom < viewportTop ||
        chunkTop > viewportBottom
      ) {
        continue
      }

      for (const tile of chunk.tiles) {
        const worldX = tile.x * gameModel.tileSize
        const worldY = tile.y * gameModel.tileSize

        if (
          worldX + gameModel.tileSize < viewportLeft ||
          worldX > viewportRight ||
          worldY + gameModel.tileSize < viewportTop ||
          worldY > viewportBottom
        ) {
          continue
        }

        tiles.push({
          x: worldX - camera.x,
          y: worldY - camera.y,
          width: gameModel.tileSize,
          height: gameModel.tileSize,
          color: renderConfig.terrainColors[tile.terrain],
        })
      }
    }

    return {
      screenWidth: gameModel.screenWidth,
      screenHeight: gameModel.screenHeight,
      camera,
      tiles,
    }
  })
}
