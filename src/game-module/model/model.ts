import { computed, type ReadonlySignal } from '../core/signal'
import type {
  ChunkTile,
  GameComponentMap,
  TerrainColors,
  TerrainGenerationConfig,
  TerrainRule,
} from '../internal-data/game-components'
import type { World } from '../internal-data/world'

export type ModelChunk = {
  chunkX: number
  chunkY: number
  key: string
  tiles: ChunkTile[]
}

export type GameModel = {
  screenWidth: number
  screenHeight: number
  tileSize: number
  seed: string
  chunkSize: number
  generationMarginChunks: number
  camera: {
    x: number
    y: number
  } | null
  renderConfig: {
    terrainColors: TerrainColors
  } | null
  terrainConfig: {
    terrainRules: TerrainRule[]
    generationConfig: TerrainGenerationConfig
  } | null
  chunks: ModelChunk[]
}

const emptyModel: GameModel = {
  screenWidth: 0,
  screenHeight: 0,
  tileSize: 32,
  seed: '',
  chunkSize: 16,
  generationMarginChunks: 1,
  camera: null,
  renderConfig: null,
  terrainConfig: null,
  chunks: [],
}

export function createGameModel(
  world: World<GameComponentMap>,
): ReadonlySignal<GameModel> {
  return computed([world.version], () => {
    const configQuery = world.queryOneComponent('mapConfig')
    const renderConfigQuery = world.queryOneComponent('renderConfig')
    const terrainConfigQuery = world.queryOneComponent('terrainConfig')
    const cameraQuery = world.queryOneComponent('cameraState')

    if (
      configQuery === undefined ||
      renderConfigQuery === undefined ||
      terrainConfigQuery === undefined ||
      cameraQuery === undefined
    ) {
      return emptyModel
    }

    const [config] = configQuery.components
    const [renderConfig] = renderConfigQuery.components
    const [terrainConfig] = terrainConfigQuery.components
    const [camera] = cameraQuery.components
    const chunks = world.queryComponents('chunk').map(({ components }) => {
      const [chunk] = components

      return {
        chunkX: chunk.chunkX,
        chunkY: chunk.chunkY,
        key: chunk.key,
        tiles: chunk.tiles,
      }
    })

    return {
      screenWidth: config.screenWidth,
      screenHeight: config.screenHeight,
      tileSize: config.tileSize,
      seed: config.seed,
      chunkSize: config.chunkSize,
      generationMarginChunks: config.generationMarginChunks,
      camera,
      renderConfig,
      terrainConfig,
      chunks,
    }
  })
}
