import type { TilePoint } from '../../core/geometry'
import type { ComponentStore } from '../../core/world'

export type BuildingComponent = {
  definitionId: string
}

export type TilePositionComponent = TilePoint

export type FootprintComponent = {
  cells: TilePoint[]
}

export type NavigationBlockerComponent = {
  blocks: true
}

export type GameComponentMap = {
  building: BuildingComponent
  tilePosition: TilePositionComponent
  footprint: FootprintComponent
  navigationBlocker: NavigationBlockerComponent
}

export function createGameComponentStores(): ComponentStore<GameComponentMap> {
  return {
    building: new Map(),
    tilePosition: new Map(),
    footprint: new Map(),
    navigationBlocker: new Map(),
  }
}
