import type { TilePoint } from '../../core/geometry'
import type { World } from '../../core/world'
import type { GameComponentMap } from './components'

export type CreateBuildingPayload = {
  definitionId: string
  anchorTile: TilePoint
  footprintTiles: TilePoint[]
}

export function createBuilding(
  world: World<GameComponentMap>,
  payload: CreateBuildingPayload,
): void {
  world.applyPatch({
    createEntities: [
      {
        building: { definitionId: payload.definitionId },
        tilePosition: payload.anchorTile,
        footprint: { cells: payload.footprintTiles },
        navigationBlocker: { blocks: true },
      },
    ],
  })
}
