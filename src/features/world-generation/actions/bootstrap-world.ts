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

  if (!store.isEmpty()) {
    return seed
  }

  const chunks = generator.generateChunks(seed, payload.chunks)

  store.addChunks(chunks)
  return seed
}

function resolveSeed(seed?: string): string {
  return seed && seed !== '' ? seed : createSeed()
}

function createSeed(): string {
  return `${Date.now()}-${Math.round(Math.random() * 1_000_000)}`
}
