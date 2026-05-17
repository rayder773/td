import { computed, type ReadonlySignal } from '../core/signal'
import type { TerrainType } from '../internal-data/types'
import type { World } from '../internal-data/world'

export type ModelTile = {
  x: number
  y: number
  terrain: TerrainType
  noiseValue: number
}

export type GameModel = {
  screenWidth: number
  screenHeight: number
  tileSize: number
  seed: string
  tiles: ModelTile[]
}

const emptyModel: GameModel = {
  screenWidth: 0,
  screenHeight: 0,
  tileSize: 32,
  seed: '',
  tiles: [],
}

export function createGameModel(world: World): ReadonlySignal<GameModel> {
  return computed([world.version], () => {
    const configQuery = world.queryComponents('mapConfig')[0]

    if (configQuery === undefined) {
      return emptyModel
    }

    const [config] = configQuery.components
    const tiles = world
      .queryComponents('position', 'tile')
      .map(({ components }) => {
        const [position, tile] = components

        return {
          x: position.x,
          y: position.y,
          terrain: tile.terrain,
          noiseValue: tile.noiseValue,
        }
      })

    return {
      screenWidth: config.screenWidth,
      screenHeight: config.screenHeight,
      tileSize: config.tileSize,
      seed: config.seed,
      tiles,
    }
  })
}
