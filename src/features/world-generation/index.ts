import { chunkSize, tileSize } from '../../Definitions'
import { bootstrapWorld } from './actions/bootstrap-world'
import { normalizeWorldBounds } from './actions/resize-world-bounds'
import { createChunkRequestsForBounds } from './chunk-coordinates'
import { GeneratedWorldStore } from './generated-world-store'
import { createWorldGenerationModel } from './model'
import { WorldGenerator } from './world-generator'
import type { ReadonlySignal } from '../../core/signal'
import type { WorldConfig } from '../../Definitions'
import type { WorldGenerationModel } from './model'

export { createChunkKey } from './chunk-coordinates'
export { GeneratedWorldStore } from './generated-world-store'
export { createWorldGenerationModel } from './model'
export { createTerrainCanvasLayer } from './view-model'
export { WorldGenerator } from './world-generator'
export type { ChunkRequest } from './chunk-coordinates'
export type { GeneratedWorldSnapshot } from './generated-world-store'
export type { WorldGenerationModel } from './model'

export type WorldGenerationFeature = {
  model: ReadonlySignal<WorldGenerationModel>
  mount: () => void
  start: () => string
  stop: () => void
}

export function createWorldGenerationFeature(payload: {
  worldConfig: WorldConfig
  viewport: { width: number; height: number }
  gap: number
  seed?: string
  generator?: WorldGenerator
}): WorldGenerationFeature {
  const store = new GeneratedWorldStore()
  const generator = payload.generator ?? new WorldGenerator()
  let resolvedSeed: string | undefined
  const bounds = normalizeWorldBounds({
    requestedWidthTiles: payload.worldConfig.widthTiles,
    requestedHeightTiles: payload.worldConfig.heightTiles,
    tileSize,
    viewportWidth: payload.viewport.width,
    viewportHeight: payload.viewport.height,
    gap: payload.gap,
  })
  const model = createWorldGenerationModel(store, {
    ...payload.worldConfig,
    widthTiles: bounds.widthTiles,
    heightTiles: bounds.heightTiles,
  })
  const initialChunks = createChunkRequestsForBounds(bounds, chunkSize)

  return {
    model,
    mount: () => {},
    start: () => {
      resolvedSeed = bootstrapWorld(store, generator, {
        seed: resolvedSeed ?? payload.seed,
        chunks: initialChunks,
      })

      return resolvedSeed
    },
    stop: () => {},
  }
}
