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

const terrainColors = {
  water: '#1f6ed4',
  sand: '#d9c177',
  grass: '#4f9d45',
  forest: '#1f6b3a',
  mountain: '#777b82',
  snow: '#f3f4f6',
} satisfies Record<GameModel['tiles'][number]['terrain'], string>

export function createGameViewModel(
  model: ReadonlySignal<GameModel>,
): ReadonlySignal<GameViewModel> {
  return computed([model], () => {
    const gameModel = model.get()

    return {
      screenWidth: gameModel.screenWidth,
      screenHeight: gameModel.screenHeight,
      tiles: gameModel.tiles.map((tile) => ({
        x: tile.x * gameModel.tileSize,
        y: tile.y * gameModel.tileSize,
        width: gameModel.tileSize,
        height: gameModel.tileSize,
        color: terrainColors[tile.terrain],
      })),
    }
  })
}
