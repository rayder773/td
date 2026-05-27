import type { ChunkRequest } from '../chunk-coordinates'
import type { GeneratedWorldStore } from '../generated-world-store'
import type { WorldGenerator } from '../world-generator'

export function bootstrapWorld(
  store: GeneratedWorldStore,
  generator: WorldGenerator,
  payload: {
    seed?: string
    chunks: ChunkRequest[]
  },
): string {
  const seed = resolveSeed(payload.seed)
  const missingChunks = store.getMissingChunkRequests(payload.chunks)

  if (missingChunks.length === 0) {
    return seed
  }

  const chunks = generator.generateChunks(seed, missingChunks)

  store.addChunks(chunks)
  return seed
}

function resolveSeed(seed?: string): string {
  return seed && seed !== '' ? seed : createSeed()
}

function createSeed(): string {
  return `${Date.now()}-${Math.round(Math.random() * 1_000_000)}`
}
