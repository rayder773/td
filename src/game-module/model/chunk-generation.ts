import type {
  ChunkTile,
  TerrainRule,
  TerrainType,
} from '../internal-data/game-components'
import type { TerrainSample } from '../noise/terrain-noise'

export function createChunkTiles(
  chunkX: number,
  chunkY: number,
  size: number,
  rules: TerrainRule[],
  sampleTerrain: (x: number, y: number) => TerrainSample,
): ChunkTile[] {
  const tiles: ChunkTile[] = []

  for (let localY = 0; localY < size; localY += 1) {
    for (let localX = 0; localX < size; localX += 1) {
      const x = chunkX * size + localX
      const y = chunkY * size + localY
      const sample = sampleTerrain(x, y)

      tiles.push({
        x,
        y,
        terrain: sample.terrain ?? getTerrainFromRules(sample.height, rules),
        noiseValue: sample.height,
      })
    }
  }

  return tiles
}

function getTerrainFromRules(
  noiseValue: number,
  rules: TerrainRule[],
): TerrainType {
  return (
    rules.find((rule) => noiseValue < rule.maxNoiseValue)?.terrain ??
    rules[rules.length - 1].terrain
  )
}
