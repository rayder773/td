import { computed, Feature, layer, reactive, rect, ref } from '../../core'
import { buildings } from '../BuildPlacement/definitions'
import type { ComputedRef, DrawLayerNode, DrawRectNode, FeatureModel, Ref } from '../../core'

export function Buildings(initialDeps: Partial<BuildingsDeps> = {}): BuildingsModel {
  const deps = ref<BuildingsDeps>({
    ...createDefaultDeps(),
    ...initialDeps,
  })
  const state = reactive<BuildingsState>({
    buildings: [],
  })

  const utils = Utils(state, deps)
  const actions = Actions(state)
  const handlers = Handlers(actions)
  const view = View(state, utils)

  return Model(deps, state, utils, handlers, view)
}

function Utils(state: BuildingsState, deps: Ref<BuildingsDeps>) {
  return {
    isOccupied(tile: BuildingTile): boolean {
      return state.buildings.some((building) =>
        building.footprintTiles.some(
          (footprintTile) => footprintTile.x === tile.x && footprintTile.y === tile.y,
        ),
      )
    },
    createBuildingCells(building: PlacedBuilding, buildingIndex: number): DrawRectNode[] {
      const definition = buildings[building.definitionId]

      if (definition === undefined) {
        return []
      }

      const { tileSize } = deps.value.getWorldConfig()

      return building.footprintTiles.map((tile, tileIndex) =>
        rect(`${buildingIndex}:${tileIndex}:${tile.x}:${tile.y}`, tile, {
          x: tile.x * tileSize,
          y: tile.y * tileSize,
          width: tileSize,
          height: tileSize,
          fill: definition.color,
        }),
      )
    },
  }
}

function Actions(state: BuildingsState) {
  return {
    placeBuilding(building: PlacedBuilding): void {
      state.buildings = [...state.buildings, building]
    },
  }
}

function Handlers(actions: ReturnType<typeof Actions>) {
  return {
    onPlaceBuilding(building: PlacedBuilding): void {
      actions.placeBuilding(building)
    },
  }
}

function View(state: BuildingsState, utils: ReturnType<typeof Utils>): ComputedRef<BuildingsView> {
  return computed<BuildingsView>(() => {
    return layer(
      'built-buildings',
      state.buildings.flatMap((building, buildingIndex) =>
        utils.createBuildingCells(building, buildingIndex),
      ),
    )
  })
}

function Model(
  deps: Ref<BuildingsDeps>,
  state: BuildingsState,
  utils: ReturnType<typeof Utils>,
  handlers: ReturnType<typeof Handlers>,
  view: ComputedRef<BuildingsView>,
): BuildingsModel {
  return Feature<BuildingsDeps, BuildingsView, void, BuildingsModelMethods, BuildingsState>({
    deps,
    state,
    view,
    model: {
      placeBuilding: handlers.onPlaceBuilding,
      isOccupied: utils.isOccupied,
    },
  })
}

function createDefaultDeps(): BuildingsDeps {
  return {
    getWorldConfig: () => ({
      tileSize: 10,
      bounds: {
        widthTiles: 0,
        heightTiles: 0,
      },
    }),
  }
}

export type BuildingTile = {
  x: number
  y: number
}

export type PlacedBuilding = {
  definitionId: string
  anchorTile: BuildingTile
  footprintTiles: BuildingTile[]
}

export type BuildingsWorldConfig = {
  tileSize: number
  bounds: {
    widthTiles: number
    heightTiles: number
  }
}

export type BuildingsDeps = {
  getWorldConfig: () => BuildingsWorldConfig
}

export type BuildingsState = {
  buildings: PlacedBuilding[]
}

export type BuildingsView = DrawLayerNode

type BuildingsModelMethods = {
  placeBuilding: (building: PlacedBuilding) => void
  isOccupied: (tile: BuildingTile) => boolean
}

export type BuildingsModel = FeatureModel<BuildingsDeps, BuildingsView, void, BuildingsState> &
  BuildingsModelMethods
