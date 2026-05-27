import type { TilePoint } from '../../core/geometry'
import { computed, type ReadonlySignal } from '../../core/signal'
import type { World } from '../../core/world'
import type { GameComponentMap } from './components'

export type BuiltBuilding = {
  definitionId: string
  anchorTile: TilePoint
  footprintTiles: TilePoint[]
}

export type BuildingsModel = {
  buildings: BuiltBuilding[]
  occupiedCells: Set<string>
  isOccupied: (tile: TilePoint) => boolean
}

export function createBuildingsModel(
  world: World<GameComponentMap>,
): ReadonlySignal<BuildingsModel> {
  return computed([world.version], () => {
    const buildings = world
      .queryComponents('building', 'tilePosition', 'footprint')
      .map(({ components }) => {
        const [building, tilePosition, footprint] = components

        return {
          definitionId: building.definitionId,
          anchorTile: tilePosition,
          footprintTiles: footprint.cells,
        }
      })
    const occupiedCells = new Set<string>()

    for (const building of buildings) {
      for (const cell of building.footprintTiles) {
        occupiedCells.add(`${cell.x}:${cell.y}`)
      }
    }

    return {
      buildings,
      occupiedCells,
      isOccupied: (tile) => occupiedCells.has(`${tile.x}:${tile.y}`),
    }
  })
}
