import type { TerrainType } from '../../../Definitions'

export type BuildingFootprintCell = {
  x: number
  y: number
}

export type BuildingDefinition = {
  key: string
  name: string
  buildableTerrain: TerrainType[]
  footprint: BuildingFootprintCell[]
  color: string
}

export const buildingsDefinitions: Record<string, BuildingDefinition> = {
  tower: {
    key: 'tower',
    name: 'Башня',
    buildableTerrain: ['grass', 'forest', 'sand', 'path'],
    footprint: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
    color: '#4f8cff',
  },
  wall: {
    key: 'wall',
    name: 'Стена',
    buildableTerrain: ['grass', 'forest', 'sand', 'path'],
    footprint: [{ x: 0, y: 0 }],
    color: '#8f9aa8',
  },
  barracks: {
    key: 'barracks',
    name: 'Казарма',
    buildableTerrain: ['grass', 'forest', 'sand'],
    footprint: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
    ],
    color: '#c27a39',
  },
  farm: {
    key: 'farm',
    name: 'Ферма',
    buildableTerrain: ['grass'],
    footprint: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 0, y: 2 },
      { x: 1, y: 2 },
    ],
    color: '#64a84a',
  },
}
