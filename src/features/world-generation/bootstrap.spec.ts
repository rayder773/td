import { assertEqual } from '../../type-tests/assert'
import { bootstrapWorld } from './actions/bootstrap-world'
import type { ChunkRequest } from './chunk-coordinates'
import { createWorldGenerationFeature } from './index'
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

  const partialStore = new GeneratedWorldStore()
  const generatedKeys: string[] = []
  const partialGenerator = {
    generateChunks: (_seed: string, chunks: ChunkRequest[]) => {
      generatedKeys.push(chunks.map((chunk) => chunk.key).join(','))

      return chunks.map((chunk) => ({
        chunkX: chunk.chunkX,
        chunkY: chunk.chunkY,
        key: chunk.key,
        tiles: [],
      }))
    },
  } as WorldGenerator

  assertEqual(partialStore.isEmpty(), true, 'store starts empty')

  const resolvedSeed = bootstrapWorld(partialStore, partialGenerator, {
    seed: 'fixed-seed',
    chunks: [{ chunkX: 0, chunkY: 0, key: '0:0' }],
  })
  const repeatedSeed = bootstrapWorld(partialStore, partialGenerator, {
    seed: resolvedSeed,
    chunks: [
      { chunkX: 0, chunkY: 0, key: '0:0' },
      { chunkX: 1, chunkY: 0, key: '1:0' },
    ],
  })

  assertEqual(repeatedSeed, resolvedSeed, 'bootstrap returns the provided resolved seed')
  assertEqual(
    generatedKeys.join('|'),
    '0:0|1:0',
    'bootstrap generates only requested chunks that are still missing',
  )
  assertEqual(partialStore.getChunks().length, 2, 'bootstrap adds missing requested chunks')

  const featureSeeds: string[] = []
  let featureGenerateCalls = 0
  const featureGenerator = {
    generateChunks: (featureSeed: string, chunks: ChunkRequest[]) => {
      featureSeeds.push(featureSeed)
      featureGenerateCalls += 1

      return chunks.map((chunk) => ({
        chunkX: chunk.chunkX,
        chunkY: chunk.chunkY,
        key: chunk.key,
        tiles: [],
      }))
    },
  } as WorldGenerator
  const feature = createWorldGenerationFeature({
    worldConfig: { widthTiles: 8, heightTiles: 8 },
    viewport: { width: 200, height: 120 },
    gap: 64,
    seed: '',
    generator: featureGenerator,
  })

  assertEqual(typeof feature.mount, 'function', 'world feature exposes mount capability')
  assertEqual(typeof feature.start, 'function', 'world feature exposes start capability')
  assertEqual(typeof feature.stop, 'function', 'world feature exposes stop capability')

  const firstFeatureSeed = feature.start()
  const secondFeatureSeed = feature.start()

  assertEqual(typeof firstFeatureSeed, 'string', 'feature start resolves a seed')
  assertEqual(secondFeatureSeed, firstFeatureSeed, 'feature start reuses the resolved seed')
  assertEqual(featureGenerateCalls, 1, 'feature start does not regenerate the initial chunk')
  assertEqual(featureSeeds.join('|'), firstFeatureSeed, 'feature generator uses the remembered resolved seed')

  const initialChunkKeys: string[] = []
  const largeViewportGenerator = {
    generateChunks: (_seed: string, chunks: ChunkRequest[]) => {
      initialChunkKeys.push(...chunks.map((chunk) => chunk.key))

      return chunks.map((chunk) => ({
        chunkX: chunk.chunkX,
        chunkY: chunk.chunkY,
        key: chunk.key,
        tiles: [],
      }))
    },
  } as WorldGenerator
  const largeViewportFeature = createWorldGenerationFeature({
    worldConfig: { widthTiles: 8, heightTiles: 8 },
    viewport: { width: 1200, height: 700 },
    gap: 64,
    seed: 'fixed-seed',
    generator: largeViewportGenerator,
  })

  largeViewportFeature.start()

  assertEqual(
    initialChunkKeys.join(','),
    '0:0,1:0,2:0,0:1,1:1,2:1',
    'feature start bootstraps every chunk needed for the normalized world bounds',
  )
}
