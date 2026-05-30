import { worldPointToNearestTile } from '../../../core/geometry'
import { buildingsDefinitions } from '../definitions'
import { getAnchorTileForCenteredFootprint, getFootprintTiles } from '../utils'
import { validatePlacement } from '../utils/validatePlacement'
import type { BuildingsModel } from '../../buildings'
import type { CameraModel } from '../../camera'
import type { WorldGenerationModel } from '../../world-generation'
import type { BuildPlacementStateSnapshot } from '../state'

export function createBuildPlacementCanvasLayer({
  state,
  camera,
  world,
  buildings,
}: {
  state: BuildPlacementStateSnapshot
  camera: CameraModel
  world: WorldGenerationModel
  buildings: BuildingsModel
}) {
  if (state.selectedDefinitionId === null || state.pointerScreenPosition === null) {
    return []
  }

  const definition = buildingsDefinitions[state.selectedDefinitionId]

  if (definition === undefined) {
    return []
  }

  // Курсор приходит в координатах экрана, например относительно canvas.
  // Переводим его в координаты мира с учетом позиции камеры.
  const pointerWorld = camera.screenPointToWorldPoint(state.pointerScreenPosition)

  // Находим ближайшую клетку мира к позиции курсора.
  // Эта клетка считается центром будущего здания.
  const centerTile = worldPointToNearestTile(pointerWorld, world.tileSize)

  // Footprint здания хранится относительно его начальной клетки.
  // Поэтому сначала ищем эту начальную клетку так, чтобы здание было вокруг centerTile.
  const anchorTile = getAnchorTileForCenteredFootprint(centerTile, definition.footprint)

  // Превращаем относительный footprint здания в реальные клетки мира,
  // которые здание займет при постановке в текущем месте.
  const footprintTiles = getFootprintTiles(anchorTile, definition.footprint)

  // Проверяем каждую клетку: внутри ли она мира, подходит ли terrain,
  // не занята ли она уже другим зданием и разрешено ли там строить.
  const validation = validatePlacement({
    definition,
    footprintTiles,
    bounds: world.bounds,
    getTerrainAtTile: world.getTerrainAtTile,
    isOccupied: buildings.isOccupied,
  })

  return [
    {
      // Отдельный canvas-слой для подсветки будущего места строительства.
      id: 'build-placement-preview',
      zIndex: 30,
      // Для каждой клетки footprint-а рисуем квадрат размером с один тайл.
      rectangles: validation.cells.map((cell) => ({
        // cell.x/cell.y - координаты клетки в мире.
        // Умножаем на размер тайла, чтобы получить пиксели мира,
        // и вычитаем позицию камеры, чтобы получить пиксели на экране.
        x: cell.x * world.tileSize - camera.x,
        y: cell.y * world.tileSize - camera.y,
        width: world.tileSize,
        height: world.tileSize,
        // Валидные клетки подсвечиваем цветом здания с прозрачностью.
        // Невалидные клетки подсвечиваем красным.
        color: cell.isValid ? `${definition.color}88` : '#ff334488',
      })),
    },
  ]
}
