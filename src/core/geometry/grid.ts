export type Point = {
  x: number
  y: number
}

export type TilePoint = {
  x: number
  y: number
}

export type WorldBounds = {
  widthTiles: number
  heightTiles: number
}

export function worldPointToNearestTile(
  point: Point,
  tileSize: number,
): TilePoint {
  return {
    x: Math.round(point.x / tileSize),
    y: Math.round(point.y / tileSize),
  }
}

export function isTileInsideBounds(
  tile: TilePoint,
  bounds: WorldBounds,
): boolean {
  return (
    tile.x >= 0 &&
    tile.y >= 0 &&
    tile.x < bounds.widthTiles &&
    tile.y < bounds.heightTiles
  )
}
