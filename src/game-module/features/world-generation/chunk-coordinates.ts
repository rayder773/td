import type { GeneratedWorldChunk } from '../../../Definitions'

export type ChunkRequest = {
  chunkX: number
  chunkY: number
  key: string
}

export function createChunkKey(
  chunkX: number,
  chunkY: number,
): GeneratedWorldChunk['key'] {
  return `${chunkX}:${chunkY}`
}
