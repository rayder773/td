import type { TilePoint } from '../../../core/geometry'
import type { BuildingFootprintCell } from '../definitions'

export function getFootprintSize(cells: BuildingFootprintCell[]): {
  width: number
  height: number
} {
  // Footprint хранит клетки относительно начала здания.
  // Например клетка { x: 2, y: 1 } означает, что footprint доходит
  // до третьей колонки и второй строки, поэтому размер будет 3 на 2.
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
  // centerTile - клетка под курсором, которую мы считаем центром здания.
  // anchorTile - начальная клетка footprint-а, обычно верхний левый угол.
  const size = getFootprintSize(cells)

  return {
    // Сдвигаемся от центра назад на половину ширины и высоты,
    // чтобы footprint оказался вокруг клетки под курсором.
    x: centerTile.x - Math.floor(size.width / 2),
    y: centerTile.y - Math.floor(size.height / 2),
  }
}

export function getFootprintTiles(
  anchorTile: TilePoint,
  cells: BuildingFootprintCell[],
): TilePoint[] {
  // Переносим footprint из локальных координат здания в координаты мира.
  // anchorTile - где здание начинается в мире.
  // cell.x/cell.y - смещение конкретной клетки внутри footprint-а.
  return cells.map((cell) => ({
    x: anchorTile.x + cell.x,
    y: anchorTile.y + cell.y,
  }))
}
