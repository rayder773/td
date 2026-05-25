import { computed, type ReadonlySignal } from '../../core/signal'
import {
  chunkSize,
  generationMarginChunks,
  terrainColors,
  terrainGenerationConfig,
  terrainRules,
  tileSize,
  type GeneratedWorldChunk,
  type TerrainColors,
  type TerrainGenerationConfig,
  type TerrainRule,
} from '../../Definitions'
import type { GameState } from '../state/game-state'

export type ModelChunk = GeneratedWorldChunk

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
  }
  terrainConfig: {
    terrainRules: TerrainRule[]
    generationConfig: TerrainGenerationConfig
  }
  chunks: ModelChunk[]
}

const emptyModel: GameModel = {
  screenWidth: 0,
  screenHeight: 0,
  tileSize,
  seed: '',
  chunkSize,
  generationMarginChunks,
  camera: null,
  renderConfig: {
    terrainColors,
  },
  terrainConfig: {
    terrainRules,
    generationConfig: terrainGenerationConfig,
  },
  chunks: [],
}

export function createGameModel(
  gameState: GameState,
): ReadonlySignal<GameModel> {
  return computed([gameState.version], () => {
    const viewport = gameState.getViewport()
    const seed = gameState.getSeed()
    const camera = gameState.getCamera()

    if (seed === '' || camera === null) {
      return emptyModel
    }

    return {
      screenWidth: viewport.width,
      screenHeight: viewport.height,
      tileSize,
      seed,
      chunkSize,
      generationMarginChunks,
      camera,
      renderConfig: {
        terrainColors,
      },
      terrainConfig: {
        terrainRules,
        generationConfig: terrainGenerationConfig,
      },
      chunks: gameState.generatedWorld.getChunks(),
    }
  })
}
