import type { BuildingFootprintCell } from '../../Definitions'
import type { TilePoint } from '../../core/geometry'

export function getFootprintSize(cells: BuildingFootprintCell[]): {
  width: number
  height: number
} {
  const maxX = Math.max(...cells.map((cell) => cell.x))
  const maxY = Math.max(...cells.map((cell) => cell.y))

  return {
    width: maxX + 1,
    height: maxY + 1,
  }
}

export function getAnchorTileForCenteredFootprint(
  centerTile: TilePoint,
  cells: BuildingFootprintCell[],
): TilePoint {
  const size = getFootprintSize(cells)

  return {
    x: centerTile.x - Math.floor(size.width / 2),
    y: centerTile.y - Math.floor(size.height / 2),
  }
}

export function getFootprintTiles(
  anchorTile: TilePoint,
  cells: BuildingFootprintCell[],
): TilePoint[] {
  return cells.map((cell) => ({
    x: anchorTile.x + cell.x,
    y: anchorTile.y + cell.y,
  }))
}
