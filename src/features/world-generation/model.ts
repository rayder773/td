import { computed, type ReadonlySignal } from '../../core/signal'
import type { WorldBounds } from '../../core/geometry'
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
  type TerrainType,
  type WorldConfig,
} from '../../Definitions'
import type { GeneratedWorldStore } from './generated-world-store'

export type WorldGenerationModel = {
  tileSize: number
  chunkSize: number
  generationMarginChunks: number
  bounds: WorldBounds
  renderConfig: {
    terrainColors: TerrainColors
  }
  terrainConfig: {
    terrainRules: TerrainRule[]
    generationConfig: TerrainGenerationConfig
  }
  chunks: GeneratedWorldChunk[]
  getTerrainAtTile: (x: number, y: number) => TerrainType | null
}

export function createWorldGenerationModel(
  store: GeneratedWorldStore,
  worldConfig: WorldConfig,
): ReadonlySignal<WorldGenerationModel> {
  return computed([store.version], () => {
    const chunks = store.getChunks()
    const bounds: WorldBounds = {
      widthTiles: worldConfig.widthTiles,
      heightTiles: worldConfig.heightTiles,
    }

    return {
      tileSize,
      chunkSize,
      generationMarginChunks,
      bounds,
      renderConfig: {
        terrainColors,
      },
      terrainConfig: {
        terrainRules,
        generationConfig: terrainGenerationConfig,
      },
      chunks,
      getTerrainAtTile: (x, y) => getTerrainAtTile(chunks, x, y),
    }
  })
}

function getTerrainAtTile(
  chunks: GeneratedWorldChunk[],
  x: number,
  y: number,
): TerrainType | null {
  for (const chunk of chunks) {
    const tile = chunk.tiles.find((candidate) => {
      return candidate.x === x && candidate.y === y
    })

    if (tile !== undefined) {
      return tile.terrain
    }
  }

  return null
}
