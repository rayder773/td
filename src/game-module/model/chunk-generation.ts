import type {
  ChunkTile,
  TerrainRule,
  TerrainType,
} from '../internal-data/game-components'

export function createChunkTiles(
  chunkX: number,
  chunkY: number,
  size: number,
  rules: TerrainRule[],
  noise: (x: number, y: number) => number,
): ChunkTile[] {
  const tiles: ChunkTile[] = []

  for (let localY = 0; localY < size; localY += 1) {
    for (let localX = 0; localX < size; localX += 1) {
      const x = chunkX * size + localX
      const y = chunkY * size + localY
      const noiseValue = noise(x, y)

      tiles.push({
        x,
        y,
        terrain: getTerrainFromRules(noiseValue, rules),
        noiseValue,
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
