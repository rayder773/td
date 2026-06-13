import { chunkSize, terrainGenerationConfig, tileSize } from './terrain'
import type { TerrainGenerationConfig } from './terrain'

export type WorldConfig = {
  gap: number
  seed: string
  tileSize: number
  chunkSize: number
  terrainGenerationConfig: TerrainGenerationConfig
}

export const defaultWorldConfig: WorldConfig = {
  gap: 640,
  seed: '',
  tileSize,
  chunkSize,
  terrainGenerationConfig,
}
