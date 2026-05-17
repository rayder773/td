export type EntityId = number

export type TerrainType =
  | 'water'
  | 'sand'
  | 'grass'
  | 'forest'
  | 'mountain'
  | 'snow'

export type ComponentMap = {
  mapConfig: {
    screenWidth: number
    screenHeight: number
    tileSize: number
    seed: string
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

export type ComponentType = keyof ComponentMap
