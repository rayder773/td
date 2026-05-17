import type { ComponentStore } from './types'

export type TerrainType =
  | 'water'
  | 'sand'
  | 'grass'
  | 'forest'
  | 'mountain'
  | 'snow'

export type TerrainColors = Record<TerrainType, string>

export type TerrainRule = {
  maxNoiseValue: number
  terrain: TerrainType
}

export type GameComponentMap = {
  mapConfig: {
    screenWidth: number
    screenHeight: number
    tileSize: number
    seed: string
  }
  renderConfig: {
    terrainColors: TerrainColors
  }
  terrainConfig: {
    terrainRules: TerrainRule[]
  }
  position: {
    x: number
    y: number
  }
  tile: {
    terrain: TerrainType
    noiseValue: number
  }
}

export const terrainColors: TerrainColors = {
  water: '#1f6ed4',
  sand: '#d9c177',
  grass: '#4f9d45',
  forest: '#1f6b3a',
  mountain: '#777b82',
  snow: '#f3f4f6',
}

export const terrainRules: TerrainRule[] = [
  { maxNoiseValue: 0.28, terrain: 'water' },
  { maxNoiseValue: 0.36, terrain: 'sand' },
  { maxNoiseValue: 0.62, terrain: 'grass' },
  { maxNoiseValue: 0.76, terrain: 'forest' },
  { maxNoiseValue: 0.9, terrain: 'mountain' },
  { maxNoiseValue: 1, terrain: 'snow' },
]

export const gameComponentStores: ComponentStore<GameComponentMap> = {
  mapConfig: new Map(),
  renderConfig: new Map(),
  terrainConfig: new Map(),
  position: new Map(),
  tile: new Map(),
}
