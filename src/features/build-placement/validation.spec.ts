import type { BuildingDefinition, TerrainType } from '../../Definitions'
import { assertDeepEqual, assertEqual } from '../../type-tests/assert'
import { validatePlacement } from './validation'

const definition: BuildingDefinition = {
  key: 'tower',
  name: 'Башня',
  buildableTerrain: ['grass'],
  footprint: [{ x: 0, y: 0 }],
  color: '#4f8cff',
}

export function runPlacementValidationSpecs(): void {
  const valid = validatePlacement({
    definition,
    footprintTiles: [{ x: 1, y: 1 }],
    bounds: { widthTiles: 4, heightTiles: 4 },
    getTerrainAtTile: () => 'grass',
    isOccupied: () => false,
  })
  assertEqual(valid.canBuild, true, 'valid grass cell can build')

  const outside = validatePlacement({
    definition,
    footprintTiles: [{ x: 4, y: 1 }],
    bounds: { widthTiles: 4, heightTiles: 4 },
    getTerrainAtTile: () => 'grass',
    isOccupied: () => false,
  })
  assertDeepEqual(
    outside.cells[0],
    { x: 4, y: 1, isValid: false, reason: 'outside-world' },
    'outside bounds is invalid',
  )

  const missingTerrain = validatePlacement({
    definition,
    footprintTiles: [{ x: 1, y: 1 }],
    bounds: { widthTiles: 4, heightTiles: 4 },
    getTerrainAtTile: () => null,
    isOccupied: () => false,
  })
  assertDeepEqual(
    missingTerrain.cells[0],
    { x: 1, y: 1, isValid: false, reason: 'missing-terrain' },
    'missing terrain is invalid',
  )

  const badTerrain = validatePlacement({
    definition,
    footprintTiles: [{ x: 1, y: 1 }],
    bounds: { widthTiles: 4, heightTiles: 4 },
    getTerrainAtTile: (): TerrainType => 'water',
    isOccupied: () => false,
  })
  assertDeepEqual(
    badTerrain.cells[0],
    { x: 1, y: 1, isValid: false, reason: 'terrain' },
    'unlisted terrain is invalid',
  )

  const occupied = validatePlacement({
    definition,
    footprintTiles: [{ x: 1, y: 1 }],
    bounds: { widthTiles: 4, heightTiles: 4 },
    getTerrainAtTile: () => 'grass',
    isOccupied: () => true,
  })
  assertDeepEqual(
    occupied.cells[0],
    { x: 1, y: 1, isValid: false, reason: 'occupied' },
    'occupied cell is invalid',
  )
}
