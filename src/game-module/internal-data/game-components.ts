import type { ComponentStore } from '../../core/world'

export type TerrainType =
  | 'water'
  | 'river'
  | 'bridge'
  | 'sand'
  | 'path'
  | 'grass'
  | 'forest'
  | 'mountain'
  | 'snow'

export type TerrainColors = Record<TerrainType, string>

export type TerrainRule = {
  maxNoiseValue: number
  terrain: TerrainType
}

export type TerrainNoiseLayerConfig = {
  scale: number
  octaves: number
}

export type TerrainGenerationConfig = {
  height: TerrainNoiseLayerConfig
  heightDetail: TerrainNoiseLayerConfig & {
    weight: number
  }
  moisture: TerrainNoiseLayerConfig
  river: TerrainNoiseLayerConfig & {
    width: number
    bridgeWidth: number
    minHeight: number
    maxHeight: number
  }
  path: TerrainNoiseLayerConfig & {
    width: number
    bridgeWidth: number
    maxHeight: number
    maxMoisture: number
    offsetX: number
    offsetY: number
  }
  waterMaxHeight: number
  sandMaxHeight: number
  forestMinHeight: number
  forestMinMoisture: number
  mountainMinHeight: number
  snowMinHeight: number
}

export type ChunkTile = {
  x: number
  y: number
  terrain: TerrainType
  noiseValue: number
}

export type GameComponentMap = {
  mapConfig: {
    screenWidth: number
    screenHeight: number
    tileSize: number
    seed: string
    chunkSize: number
    generationMarginChunks: number
  }
  renderConfig: {
    terrainColors: TerrainColors
  }
  terrainConfig: {
    terrainRules: TerrainRule[]
    generationConfig: TerrainGenerationConfig
  }
  cameraState: {
    x: number
    y: number
  }
  chunk: {
    chunkX: number
    chunkY: number
    key: string
    tiles: ChunkTile[]
  }
}

export const terrainColors: TerrainColors = {
  water: '#1f6ed4',
  river: '#2f8ee5',
  bridge: '#7a5431',
  sand: '#d9c177',
  path: '#9f7b4a',
  grass: '#4f9d45',
  forest: '#1f6b3a',
  mountain: '#777b82',
  snow: '#f3f4f6',
}

export const terrainRules: TerrainRule[] = [
  { maxNoiseValue: 0.28, terrain: 'water' },
  { maxNoiseValue: 0.36, terrain: 'sand' },
  { maxNoiseValue: 0.6, terrain: 'grass' },
  { maxNoiseValue: 0.72, terrain: 'forest' },
  { maxNoiseValue: 0.84, terrain: 'mountain' },
  { maxNoiseValue: 1, terrain: 'snow' },
]

export const terrainGenerationConfig: TerrainGenerationConfig = {
  height: {
    scale: 56,
    octaves: 5,
  },
  heightDetail: {
    scale: 14,
    octaves: 2,
    weight: 0.18,
  },
  moisture: {
    scale: 44,
    octaves: 4,
  },
  river: {
    scale: 72,
    octaves: 30,
    width: 0.024,
    bridgeWidth: 0.026,
    minHeight: 0.34,
    maxHeight: 0.78,
  },
  path: {
    scale: 50,
    octaves: 3,
    width: 0.018,
    bridgeWidth: 0.022,
    maxHeight: 0.72,
    maxMoisture: 0.72,
    offsetX: 5000,
    offsetY: -5000,
  },
  waterMaxHeight: 0.3,
  sandMaxHeight: 0.36,
  forestMinHeight: 0.42,
  forestMinMoisture: 0.58,
  mountainMinHeight: 0.76,
  snowMinHeight: 0.88,
}

export function createGameComponentStores(): ComponentStore<GameComponentMap> {
  return {
    mapConfig: new Map(),
    renderConfig: new Map(),
    terrainConfig: new Map(),
    cameraState: new Map(),
    chunk: new Map(),
  }
}
