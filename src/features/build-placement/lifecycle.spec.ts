import { Signal } from '../../core/signal'
import { World } from '../../core/world'
import { assertEqual } from '../../type-tests/assert'
import type { BuildingsModel } from '../buildings'
import { createGameComponentStores } from '../buildings'
import type { CameraModel } from '../camera'
import { createBuildPlacementFeature } from './index'
import type { WorldGenerationModel } from '../world-generation'

export function runBuildPlacementLifecycleSpecs(): void {
  const feature = createBuildPlacementFeature({
    cameraModel: new Signal<CameraModel>({
      x: 0,
      y: 0,
      viewportWidth: 100,
      viewportHeight: 100,
      screenPointToWorldPoint: (point) => point,
    }),
    worldModel: new Signal<WorldGenerationModel>({
      tileSize: 16,
      chunkSize: 16,
      generationMarginChunks: 1,
      bounds: { widthTiles: 10, heightTiles: 10 },
      renderConfig: {
        terrainColors: {
          grass: '#0f0',
          water: '#00f',
          sand: '#ff0',
          rock: '#999',
        },
      },
      terrainConfig: {
        terrainRules: [],
        generationConfig: {
          scale: 1,
          octaves: 1,
          persistence: 1,
          lacunarity: 1,
          exponent: 1,
          seedOffset: 0,
        },
      },
      chunks: [],
      getTerrainAtTile: () => 'grass',
    }),
    buildingsModel: new Signal<BuildingsModel>({
      buildings: [],
      occupiedCells: new Set(),
      isOccupied: () => false,
    }),
    world: new World(createGameComponentStores()),
  })

  assertEqual(typeof feature.mount, 'function', 'feature exposes mount capability')
  assertEqual(typeof feature.start, 'function', 'feature exposes start capability')
  assertEqual(typeof feature.stop, 'function', 'feature exposes stop capability')
}
