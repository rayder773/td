import type { ModelChunk } from './model'

export type ChunkRequest = {
  chunkX: number
  chunkY: number
  key: string
}

export function createChunkKey(
  chunkX: number,
  chunkY: number,
): ModelChunk['key'] {
  return `${chunkX}:${chunkY}`
}
