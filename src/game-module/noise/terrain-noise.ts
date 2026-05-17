import Alea from 'alea'
import { createNoise2D } from 'simplex-noise'

import type {
  TerrainGenerationConfig,
  TerrainNoiseLayerConfig,
  TerrainType,
} from '../internal-data/game-components'

export type TerrainNoiseOptions = {
  seed: string
  scale: number
  octaves: number
}

export type TerrainSample = {
  terrain: TerrainType
  height: number
}

type TerrainMetrics = {
  height: number
  moisture: number
  riverDistance: number
  pathDistance: number
}

export function createTerrainNoise(options: TerrainNoiseOptions) {
  const random = Alea(options.seed)
  const noise2D = createNoise2D(random)

  return (x: number, y: number): number => {
    let amplitude = 1
    let frequency = 1
    let value = 0
    let amplitudeSum = 0

    for (let octave = 0; octave < options.octaves; octave += 1) {
      value +=
        noise2D(
          (x / options.scale) * frequency,
          (y / options.scale) * frequency,
        ) * amplitude
      amplitudeSum += amplitude
      amplitude *= 0.5
      frequency *= 2
    }

    return value / amplitudeSum / 2 + 0.5
  }
}

export function createTerrainSampler(
  seed: string,
  config: TerrainGenerationConfig,
) {
  const heightNoise = createLayerNoise(seed, 'height', config.height)
  const detailNoise = createLayerNoise(seed, 'height-detail', config.heightDetail)
  const moistureNoise = createLayerNoise(seed, 'moisture', config.moisture)
  const riverNoise = createLayerNoise(seed, 'river', config.river)
  const pathNoise = createLayerNoise(seed, 'path', config.path)

  return (x: number, y: number): TerrainSample => {
    const metrics = sampleTerrainMetrics(x, y, config, {
      heightNoise,
      detailNoise,
      moistureNoise,
      riverNoise,
      pathNoise,
    })

    return {
      terrain: getTerrainFromMetrics(metrics, config),
      height: metrics.height,
    }
  }
}

function sampleTerrainMetrics(
  x: number,
  y: number,
  config: TerrainGenerationConfig,
  layers: {
    heightNoise: (x: number, y: number) => number
    detailNoise: (x: number, y: number) => number
    moistureNoise: (x: number, y: number) => number
    riverNoise: (x: number, y: number) => number
    pathNoise: (x: number, y: number) => number
  },
): TerrainMetrics {
  const detailWeight = config.heightDetail.weight
  const height = clamp01(
    layers.heightNoise(x, y) * (1 - detailWeight) +
      layers.detailNoise(x, y) * detailWeight,
  )

  return {
    height,
    moisture: layers.moistureNoise(x, y),
    riverDistance: Math.abs(layers.riverNoise(x, y) - 0.5),
    pathDistance: Math.abs(
      layers.pathNoise(x + config.path.offsetX, y + config.path.offsetY) - 0.5,
    ),
  }
}

function getTerrainFromMetrics(
  metrics: TerrainMetrics,
  config: TerrainGenerationConfig,
): TerrainType {
  if (metrics.height < config.waterMaxHeight) {
    return 'water'
  }

  if (
    metrics.riverDistance < config.river.bridgeWidth &&
    metrics.pathDistance < config.path.bridgeWidth &&
    metrics.height > config.river.minHeight &&
    metrics.height < config.path.maxHeight
  ) {
    return 'bridge'
  }

  if (
    metrics.riverDistance < config.river.width &&
    metrics.height > config.river.minHeight &&
    metrics.height < config.river.maxHeight
  ) {
    return 'river'
  }

  if (metrics.height < config.sandMaxHeight) {
    return 'sand'
  }

  if (
    metrics.pathDistance < config.path.width &&
    metrics.height < config.path.maxHeight &&
    metrics.moisture < config.path.maxMoisture
  ) {
    return 'path'
  }

  if (metrics.height > config.snowMinHeight) {
    return 'snow'
  }

  if (metrics.height > config.mountainMinHeight) {
    return 'mountain'
  }

  if (
    metrics.moisture > config.forestMinMoisture &&
    metrics.height > config.forestMinHeight
  ) {
    return 'forest'
  }

  return 'grass'
}

function createLayerNoise(
  seed: string,
  salt: string,
  config: TerrainNoiseLayerConfig,
) {
  return createTerrainNoise({
    seed: `${seed}:${salt}`,
    scale: config.scale,
    octaves: config.octaves,
  })
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}
