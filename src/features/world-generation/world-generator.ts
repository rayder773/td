import { chunkSize, terrainGenerationConfig, terrainRules } from '../../Definitions'
import { createChunkTiles } from './chunk-generation'
import { createTerrainSampler } from './terrain-noise'
import type { GeneratedWorldChunk } from '../../Definitions'
import type { ChunkRequest } from './chunk-coordinates'

export class WorldGenerator {
  generateChunks(seed: string, chunks: ChunkRequest[]): GeneratedWorldChunk[] {
    if (seed === '' || chunks.length === 0) {
      return []
    }

    const sampleTerrain = createTerrainSampler(seed, terrainGenerationConfig)

    return chunks.map((chunk) => ({
      chunkX: chunk.chunkX,
      chunkY: chunk.chunkY,
      key: chunk.key,
      tiles: createChunkTiles(chunk.chunkX, chunk.chunkY, chunkSize, terrainRules, sampleTerrain),
    }))
  }
}
