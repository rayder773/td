import { assertEqual } from '../../type-tests/assert'
import { bootstrapWorld } from './actions/bootstrap-world'
import type { ChunkRequest } from './chunk-coordinates'
import { GeneratedWorldStore } from './generated-world-store'
import { WorldGenerator } from './world-generator'

export function runWorldBootstrapSpecs(): void {
  const store = new GeneratedWorldStore()
  const generator = new WorldGenerator()

  const seed = bootstrapWorld(store, generator, {
    seed: '',
    chunks: [{ chunkX: 0, chunkY: 0, key: '0:0' }],
  })

  assertEqual(store.isEmpty(), false, 'bootstrap marks store as non-empty')
  assertEqual(typeof seed, 'string', 'bootstrap returns a seed')
  assertEqual(store.getChunks().length, 1, 'bootstrap stores initial chunk')

  const guardedStore = new GeneratedWorldStore()
  let generateCalls = 0
  const guardedGenerator = {
    generateChunks: (_seed: string, chunks: ChunkRequest[]) => {
      generateCalls += 1

      return [
        {
          chunkX: chunks[0].chunkX,
          chunkY: chunks[0].chunkY,
          key: chunks[0].key,
          tiles: [],
        },
      ]
    },
  } as WorldGenerator

  assertEqual(guardedStore.isEmpty(), true, 'store starts empty')

  bootstrapWorld(guardedStore, guardedGenerator, {
    seed: 'fixed-seed',
    chunks: [{ chunkX: 0, chunkY: 0, key: '0:0' }],
  })
  bootstrapWorld(guardedStore, guardedGenerator, {
    seed: 'fixed-seed',
    chunks: [{ chunkX: 0, chunkY: 0, key: '0:0' }],
  })

  assertEqual(generateCalls, 1, 'bootstrap skips generation when store already has chunks')
  assertEqual(guardedStore.getChunks().length, 1, 'bootstrap remains idempotent once seeded')
}
