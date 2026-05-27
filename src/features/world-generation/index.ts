import type { ReadonlySignal } from '../../core/signal'
import { tileSize, type WorldConfig } from '../../Definitions'
import { bootstrapWorld } from './actions/bootstrap-world'
import { normalizeWorldBounds } from './actions/resize-world-bounds'
import { GeneratedWorldStore } from './generated-world-store'
import { createWorldGenerationModel, type WorldGenerationModel } from './model'
import { WorldGenerator } from './world-generator'

export { createChunkKey } from './chunk-coordinates'
export type { ChunkRequest } from './chunk-coordinates'
export { GeneratedWorldStore } from './generated-world-store'
export type { GeneratedWorldSnapshot } from './generated-world-store'
export { createWorldGenerationModel } from './model'
export type { WorldGenerationModel } from './model'
export { createTerrainCanvasLayer } from './view-model'
export { WorldGenerator } from './world-generator'

export type WorldGenerationFeature = {
  model: ReadonlySignal<WorldGenerationModel>
  start: () => void
}

export function createWorldGenerationFeature(payload: {
  worldConfig: WorldConfig
  viewport: { width: number; height: number }
  gap: number
  seed?: string
}): WorldGenerationFeature {
  const store = new GeneratedWorldStore()
  const generator = new WorldGenerator()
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

  return {
    model,
    start: () => {
      bootstrapWorld(store, generator, {
        seed: payload.seed,
        chunks: [{ chunkX: 0, chunkY: 0, key: '0:0' }],
      })
    },
  }
}
