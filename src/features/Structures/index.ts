import { computed, Feature, layer, reactive, rect, ref } from '../../core'
import { structures } from '../../Definitions'
import type { ComputedRef, DrawLayerNode, DrawRectNode, FeatureModel, Ref } from '../../core'
import type { TerrainType } from '../World/definitions'

export function Structures(initialDeps: Partial<StructuresDeps> = {}): StructuresModel {
  const deps = ref<StructuresDeps>({
    ...createDefaultDeps(),
    ...initialDeps,
  })
  const state = reactive<StructuresState>({
    structures: [],
  })
  let nextStructureId = 1

  const utils = Utils(state, deps)
  const actions = Actions(state, utils, () => nextStructureId++)
  const view = View(state, deps)

  return Model(deps, state, utils, actions, view)
}

function Utils(state: StructuresState, deps: Ref<StructuresDeps>) {
  function isOccupied(tile: StructureTile): boolean {
    return state.structures.some((structure) =>
      structure.footprintTiles.some(
        (footprintTile) => footprintTile.x === tile.x && footprintTile.y === tile.y,
      ),
    )
  }

  return {
    isOccupied,
    getPlacement(definitionId: string, anchorTile: StructureTile): StructurePlacement {
      const definition = structures[definitionId]

      if (definition === undefined) {
        return {
          definitionId,
          anchorTile,
          cells: [],
          isValid: false,
          reason: 'unknown-definition',
        }
      }

      const worldConfig = deps.value.getWorldConfig()
      const cells = definition.footprint.map((cell): StructurePlacementCell => {
        const tile = {
          x: anchorTile.x + cell.x,
          y: anchorTile.y + cell.y,
        }

        if (
          tile.x < 0 ||
          tile.y < 0 ||
          tile.x >= worldConfig.bounds.widthTiles ||
          tile.y >= worldConfig.bounds.heightTiles
        ) {
          return { ...tile, isValid: false, reason: 'outside-world' }
        }

        const terrain = deps.value.getTerrainAtTile(tile.x, tile.y)

        if (terrain === null) {
          return { ...tile, isValid: false, reason: 'missing-terrain' }
        }

        if (!definition.allowedTerrain.includes(terrain)) {
          return { ...tile, isValid: false, reason: 'terrain' }
        }

        if (isOccupied(tile)) {
          return { ...tile, isValid: false, reason: 'occupied' }
        }

        return { ...tile, isValid: true }
      })

      return {
        definitionId,
        anchorTile,
        cells,
        isValid: cells.every((cell) => cell.isValid),
      }
    },
  }
}

function Actions(
  state: StructuresState,
  utils: ReturnType<typeof Utils>,
  getNextStructureId: () => number,
) {
  return {
    placeStructure(definitionId: string, anchorTile: StructureTile): PlaceStructureResult {
      const placement = utils.getPlacement(definitionId, anchorTile)

      if (!placement.isValid) {
        return {
          ok: false,
          reason:
            placement.reason === 'unknown-definition' ? 'unknown-definition' : 'invalid-placement',
          placement,
        }
      }

      const structure: PlacedStructure = {
        id: getNextStructureId(),
        definitionId,
        anchorTile,
        footprintTiles: placement.cells.map(({ x, y }) => ({ x, y })),
      }
      state.structures = [...state.structures, structure]

      return { ok: true, structure }
    },
  }
}

function View(state: StructuresState, deps: Ref<StructuresDeps>): ComputedRef<StructuresView> {
  return computed<StructuresView>(() => {
    const { tileSize } = deps.value.getWorldConfig()
    const cells = state.structures.flatMap((structure) => {
      const definition = structures[structure.definitionId]

      if (definition === undefined) {
        return []
      }

      return structure.footprintTiles.map(
        (tile, tileIndex): DrawRectNode =>
          rect(`${structure.id}:${tileIndex}:${tile.x}:${tile.y}`, tile, {
            x: tile.x * tileSize,
            y: tile.y * tileSize,
            width: tileSize,
            height: tileSize,
            fill: definition.color,
            ...(definition.borderColor === undefined || definition.borderWidth === undefined
              ? {}
              : {
                  stroke: {
                    color: definition.borderColor,
                    width: definition.borderWidth,
                  },
                }),
          }),
      )
    })

    return layer('structures', cells)
  })
}

function Model(
  deps: Ref<StructuresDeps>,
  state: StructuresState,
  utils: ReturnType<typeof Utils>,
  actions: ReturnType<typeof Actions>,
  view: ComputedRef<StructuresView>,
): StructuresModel {
  return Feature<StructuresDeps, StructuresView, void, StructuresModelMethods, StructuresState>({
    deps,
    state,
    view,
    model: {
      getPlacement: utils.getPlacement,
      placeStructure: actions.placeStructure,
      isOccupied: utils.isOccupied,
    },
  })
}

function createDefaultDeps(): StructuresDeps {
  return {
    getWorldConfig: () => ({
      tileSize: 10,
      bounds: {
        widthTiles: 0,
        heightTiles: 0,
      },
    }),
    getTerrainAtTile: () => null,
  }
}

export type StructureTile = {
  x: number
  y: number
}

export type PlacedStructure = {
  id: number
  definitionId: string
  anchorTile: StructureTile
  footprintTiles: StructureTile[]
}

export type StructuresWorldConfig = {
  tileSize: number
  bounds: {
    widthTiles: number
    heightTiles: number
  }
}

export type StructuresDeps = {
  getWorldConfig: () => StructuresWorldConfig
  getTerrainAtTile: (x: number, y: number) => TerrainType | null
}

export type StructuresState = {
  structures: PlacedStructure[]
}

export type StructuresView = DrawLayerNode

export type StructurePlacementInvalidReason =
  | 'terrain'
  | 'occupied'
  | 'outside-world'
  | 'missing-terrain'

export type StructurePlacementCell = StructureTile &
  (
    | {
        isValid: true
      }
    | {
        isValid: false
        reason: StructurePlacementInvalidReason
      }
  )

export type StructurePlacement =
  | {
      definitionId: string
      anchorTile: StructureTile
      cells: StructurePlacementCell[]
      isValid: boolean
      reason?: never
    }
  | {
      definitionId: string
      anchorTile: StructureTile
      cells: []
      isValid: false
      reason: 'unknown-definition'
    }

export type PlaceStructureResult =
  | {
      ok: true
      structure: PlacedStructure
    }
  | {
      ok: false
      reason: 'unknown-definition' | 'invalid-placement'
      placement: StructurePlacement
    }

type StructuresModelMethods = {
  getPlacement: (definitionId: string, anchorTile: StructureTile) => StructurePlacement
  placeStructure: (definitionId: string, anchorTile: StructureTile) => PlaceStructureResult
  isOccupied: (tile: StructureTile) => boolean
}

export type StructuresModel = FeatureModel<StructuresDeps, StructuresView, void, StructuresState> &
  StructuresModelMethods
