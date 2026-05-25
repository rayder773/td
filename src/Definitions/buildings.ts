import type { TerrainType } from './terrain'

export type BuildingDefinition = {
  key: string
  name: string
  buildableTerrain: TerrainType[]
}

export const buildings: Record<string, BuildingDefinition> = {
  tower: {
    key: 'tower',
    name: 'Башня',
    buildableTerrain: ['grass', 'forest', 'sand', 'path'],
  },
  wall: {
    key: 'wall',
    name: 'Стена',
    buildableTerrain: ['grass', 'forest', 'sand', 'path'],
  },
  barracks: {
    key: 'barracks',
    name: 'Казарма',
    buildableTerrain: ['grass', 'forest', 'sand'],
  },
  farm: {
    key: 'farm',
    name: 'Ферма',
    buildableTerrain: ['grass'],
  },
}
