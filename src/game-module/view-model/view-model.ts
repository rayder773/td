import { computed, type ReadonlySignal } from '../core/signal'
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
  tiles: TileViewModel[]
}

export function createGameViewModel(
  model: ReadonlySignal<GameModel>,
): ReadonlySignal<GameViewModel> {
  return computed([model], () => {
    console.log(222);
    
    const gameModel = model.get()
    const renderConfig = gameModel.renderConfig

    return {
      screenWidth: gameModel.screenWidth,
      screenHeight: gameModel.screenHeight,
      tiles:
        renderConfig === null
          ? []
          : gameModel.tiles.map((tile) => ({
              x: tile.x * gameModel.tileSize,
              y: tile.y * gameModel.tileSize,
              width: gameModel.tileSize,
              height: gameModel.tileSize,
              color: renderConfig.terrainColors[tile.terrain],
            })),
    }
  })
}
