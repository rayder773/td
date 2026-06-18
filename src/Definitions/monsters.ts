import type { TerrainType } from '../features/World/definitions'

export type DamageType = 'physical'

export type MonsterDefinition = {
  key: string
  name: string
  maxHealth: number
  damage: number
  damageType: DamageType
  speed: number
  radius: number
  blockedTerrain: TerrainType[]
  terrainCosts?: Partial<Record<TerrainType, number>>
  allowDiagonal?: boolean
  color: string
}

export const monsters: Record<string, MonsterDefinition> = {
  grunt: {
    key: 'grunt',
    name: 'Grunt',
    maxHealth: 40,
    damage: 8,
    damageType: 'physical',
    speed: 2,
    radius: 0.28,
    blockedTerrain: ['water', 'river', 'mountain', 'snow'],
    terrainCosts: {
      forest: 1.5,
      sand: 1.2,
      path: 0.75,
    },
    allowDiagonal: true,
    color: '#7c3aed',
  },
}
