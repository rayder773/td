import type { BuildingDefinition, TerrainType } from '../../Definitions'
import type { TilePoint, WorldBounds } from '../../core/geometry'
import { isTileInsideBounds } from '../../core/geometry'

export type PlacementInvalidReason =
  | 'terrain'
  | 'occupied'
  | 'outside-world'
  | 'missing-terrain'

export type PlacementCellPreview = TilePoint & {
  isValid: boolean
  reason?: PlacementInvalidReason
}

export type PlacementValidation = {
  canBuild: boolean
  cells: PlacementCellPreview[]
}

export type PlacementValidationInput = {
  definition: BuildingDefinition
  footprintTiles: TilePoint[]
  bounds: WorldBounds
  getTerrainAtTile: (x: number, y: number) => TerrainType | null
  isOccupied: (tile: TilePoint) => boolean
}

export function validatePlacement(
  input: PlacementValidationInput,
): PlacementValidation {
  const cells = input.footprintTiles.map((tile): PlacementCellPreview => {
    if (!isTileInsideBounds(tile, input.bounds)) {
      return { ...tile, isValid: false, reason: 'outside-world' }
    }

    const terrain = input.getTerrainAtTile(tile.x, tile.y)

    if (terrain === null) {
      return { ...tile, isValid: false, reason: 'missing-terrain' }
    }

    if (!input.definition.buildableTerrain.includes(terrain)) {
      return { ...tile, isValid: false, reason: 'terrain' }
    }

    if (input.isOccupied(tile)) {
      return { ...tile, isValid: false, reason: 'occupied' }
    }

    return { ...tile, isValid: true }
  })

  return {
    canBuild: cells.every((cell) => cell.isValid),
    cells,
  }
}
