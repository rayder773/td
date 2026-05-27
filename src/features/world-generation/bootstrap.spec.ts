import { assertEqual } from '../../type-tests/assert'
import { bootstrapWorld } from './actions/bootstrap-world'
import { GeneratedWorldStore } from './generated-world-store'
import { WorldGenerator } from './world-generator'

export function runWorldBootstrapSpecs(): void {
  const store = new GeneratedWorldStore()
  const generator = new WorldGenerator()

  const seed = bootstrapWorld(store, generator, {
    seed: '',
    chunks: [{ chunkX: 0, chunkY: 0, key: '0:0' }],
  })

  assertEqual(typeof seed, 'string', 'bootstrap returns a seed')
  assertEqual(store.getChunks().length, 1, 'bootstrap stores initial chunk')
}
