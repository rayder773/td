import type { TerrainType } from './terrain'

export type BiomeDefinition = {
  key: string
  name: string
  terrain: TerrainType[]
}

export const biomes: Record<string, BiomeDefinition> = {}
