import type { GeneratedWorldChunk } from '../../Definitions'

export type ChunkRequest = {
  chunkX: number
  chunkY: number
  key: string
}

export function createChunkRequestsForBounds(
  bounds: {
    widthTiles: number
    heightTiles: number
  },
  chunkSize: number,
): ChunkRequest[] {
  const chunksWide = Math.max(1, Math.ceil(bounds.widthTiles / chunkSize))
  const chunksHigh = Math.max(1, Math.ceil(bounds.heightTiles / chunkSize))
  const requests: ChunkRequest[] = []

  for (let chunkY = 0; chunkY < chunksHigh; chunkY += 1) {
    for (let chunkX = 0; chunkX < chunksWide; chunkX += 1) {
      requests.push({
        chunkX,
        chunkY,
        key: createChunkKey(chunkX, chunkY),
      })
    }
  }

  return requests
}

export function createChunkKey(
  chunkX: number,
  chunkY: number,
): GeneratedWorldChunk['key'] {
  return `${chunkX}:${chunkY}`
}
