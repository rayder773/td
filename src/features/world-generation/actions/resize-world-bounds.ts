export function normalizeWorldBounds(payload: {
  requestedWidthTiles: number
  requestedHeightTiles: number
  tileSize: number
  viewportWidth: number
  viewportHeight: number
  gap: number
}): { widthTiles: number; heightTiles: number } {
  const minimumWidthTiles = Math.ceil(
    (payload.viewportWidth + payload.gap * 2) / payload.tileSize,
  )
  const minimumHeightTiles = Math.ceil(
    (payload.viewportHeight + payload.gap * 2) / payload.tileSize,
  )

  return {
    widthTiles: Math.max(payload.requestedWidthTiles, minimumWidthTiles),
    heightTiles: Math.max(payload.requestedHeightTiles, minimumHeightTiles),
  }
}
