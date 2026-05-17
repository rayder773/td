import { computed, type ReadonlySignal } from '../core/signal'
import type {
  GameComponentMap,
  TerrainColors,
  TerrainRule,
  TerrainType,
} from '../internal-data/game-components'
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
  renderConfig: {
    terrainColors: TerrainColors
  } | null
  terrainConfig: {
    terrainRules: TerrainRule[]
  } | null
  tiles: ModelTile[]
}

const emptyModel: GameModel = {
  screenWidth: 0,
  screenHeight: 0,
  tileSize: 32,
  seed: '',
  renderConfig: null,
  terrainConfig: null,
  tiles: [],
}

export function createGameModel(
  world: World<GameComponentMap>,
): ReadonlySignal<GameModel> {
  return computed([world.version], () => {
    console.log(11);
    
    const configQuery = world.queryOneComponent('mapConfig')
    const renderConfigQuery = world.queryOneComponent('renderConfig')
    const terrainConfigQuery = world.queryOneComponent('terrainConfig')

    if (
      configQuery === undefined ||
      renderConfigQuery === undefined ||
      terrainConfigQuery === undefined
    ) {
      return emptyModel
    }

    const [config] = configQuery.components
    const [renderConfig] = renderConfigQuery.components
    const [terrainConfig] = terrainConfigQuery.components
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
      renderConfig,
      terrainConfig,
      tiles,
    }
  })
}
