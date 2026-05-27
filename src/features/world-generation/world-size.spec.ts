import { assertDeepEqual } from '../../type-tests/assert'
import { normalizeWorldBounds } from './actions/resize-world-bounds'

export function runWorldSizeSpecs(): void {
  const bounds = normalizeWorldBounds({
    requestedWidthTiles: 10,
    requestedHeightTiles: 8,
    tileSize: 16,
    viewportWidth: 600,
    viewportHeight: 400,
    gap: 64,
  })

  assertDeepEqual(
    bounds,
    {
      widthTiles: 46,
      heightTiles: 33,
    },
    'world bounds grow to viewport plus gap on both sides',
  )
}
