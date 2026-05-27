import { assertDeepEqual } from '../../type-tests/assert'
import {
  getAnchorTileForCenteredFootprint,
  getFootprintTiles,
} from './footprint'

export function runFootprintSpecs(): void {
  const footprint = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: 1, y: 1 },
  ]

  assertDeepEqual(
    getAnchorTileForCenteredFootprint({ x: 10, y: 12 }, footprint),
    { x: 9, y: 11 },
    'centers even footprint with left/up bias',
  )
  assertDeepEqual(
    getFootprintTiles({ x: 9, y: 11 }, footprint),
    [
      { x: 9, y: 11 },
      { x: 10, y: 11 },
      { x: 9, y: 12 },
      { x: 10, y: 12 },
    ],
    'expands relative footprint into world tiles',
  )
}
