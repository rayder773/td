import type { TerrainType } from '../features/World/definitions'

export type StructureFootprintCell = {
  x: number
  y: number
}

export type StructureDefinition = {
  key: string
  name: string
  allowedTerrain: TerrainType[]
  footprint: StructureFootprintCell[]
  color: string
  borderColor?: string
  borderWidth?: number
  maxHealth?: number
  playerBuildable: boolean
}

export const structures: Record<string, StructureDefinition> = {
  stronghold: {
    key: 'stronghold',
    name: 'База',
    allowedTerrain: ['river', 'bridge', 'sand', 'path', 'grass', 'forest', 'mountain', 'snow'],
    footprint: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
    color: '#dc2626',
    borderColor: '#450a0a',
    borderWidth: 2,
    maxHealth: 250,
    playerBuildable: false,
  },
  tower: {
    key: 'tower',
    name: 'Башня',
    allowedTerrain: ['grass', 'forest', 'sand', 'path'],
    footprint: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
    color: '#4f8cff',
    playerBuildable: true,
  },
  wall: {
    key: 'wall',
    name: 'Стена',
    allowedTerrain: ['grass', 'forest', 'sand', 'path'],
    footprint: [{ x: 0, y: 0 }],
    color: '#8f9aa8',
    playerBuildable: true,
  },
  barracks: {
    key: 'barracks',
    name: 'Казарма',
    allowedTerrain: ['grass', 'forest', 'sand'],
    footprint: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
    ],
    color: '#c27a39',
    playerBuildable: true,
  },
  farm: {
    key: 'farm',
    name: 'Ферма',
    allowedTerrain: ['grass'],
    footprint: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 0, y: 2 },
      { x: 1, y: 2 },
    ],
    color: '#64a84a',
    playerBuildable: true,
  },
}
