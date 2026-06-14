import { computed, Feature, layer, reactive, rect, ref } from '../../core'
import { structures } from '../../Definitions'
import type { ComputedRef, DrawLayerNode, FeatureModel, Ref } from '../../core'
import type { WorldRect } from '../Camera'
import type {
  PlacedStructure,
  PlaceStructureResult,
  StructurePlacement,
  StructuresWorldConfig,
  StructureTile,
} from '../Structures'

const definitionId = 'stronghold'
const healthBarHeight = 8
const healthBarGap = 4

export function Stronghold(initialDeps: Partial<StrongholdDeps> = {}): StrongholdModel {
  const deps = ref<StrongholdDeps>({
    ...createDefaultDeps(),
    ...initialDeps,
  })
  const state = reactive<StrongholdState>({
    health: getMaxHealth(),
    structure: null,
  })

  const actions = Actions(state, deps)
  const utils = Utils(state, deps)
  const view = View(state, utils)

  return Model(deps, state, actions, utils, view)
}

function Utils(state: StrongholdState, deps: Ref<StrongholdDeps>) {
  return {
    getWorldRect(): WorldRect | null {
      if (state.structure === null) {
        return null
      }

      const { tileSize } = deps.value.getWorldConfig()
      const bounds = getFootprintBounds(state.structure.footprintTiles)

      return {
        x: bounds.minX * tileSize,
        y: bounds.minY * tileSize,
        width: (bounds.maxX - bounds.minX + 1) * tileSize,
        height: (bounds.maxY - bounds.minY + 1) * tileSize,
      }
    },
  }
}

function Actions(state: StrongholdState, deps: Ref<StrongholdDeps>) {
  return {
    placeStronghold(): void {
      const { bounds } = deps.value.getWorldConfig()
      const placements: StructureTile[] = []

      for (let y = 0; y < bounds.heightTiles; y += 1) {
        for (let x = 0; x < bounds.widthTiles; x += 1) {
          const anchorTile = { x, y }

          if (deps.value.getPlacement(definitionId, anchorTile).isValid) {
            placements.push(anchorTile)
          }
        }
      }

      if (placements.length === 0) {
        return
      }

      const selectedIndex = Math.floor(Math.random() * placements.length)
      const selectedTile = placements[selectedIndex]

      if (selectedTile === undefined) {
        return
      }

      const result = deps.value.placeStructure(definitionId, selectedTile)

      if (result.ok) {
        state.structure = result.structure
      }
    },
  }
}

function View(
  state: StrongholdState,
  utils: ReturnType<typeof Utils>,
): ComputedRef<StrongholdView> {
  return computed(() => {
    const worldRect = utils.getWorldRect()

    if (worldRect === null) {
      return layer('stronghold')
    }

    const x = worldRect.x
    const y = worldRect.y - healthBarGap - healthBarHeight
    const width = worldRect.width
    const maxHealth = getMaxHealth()
    const healthRatio = maxHealth === 0 ? 0 : Math.max(0, Math.min(1, state.health / maxHealth))

    return layer(
      'stronghold',
      [
        rect('stronghold-health-background', {
          x,
          y,
          width,
          height: healthBarHeight,
          fill: '#3a1515',
          stroke: {
            color: '#ffffff',
            width: 2,
          },
        }),
        rect('stronghold-health', {
          x,
          y,
          width: width * healthRatio,
          height: healthBarHeight,
          fill: '#43a047',
        }),
      ],
      { zIndex: 20 },
    )
  })
}

function getFootprintBounds(tiles: StructureTile[]) {
  return {
    minX: Math.min(...tiles.map((tile) => tile.x)),
    minY: Math.min(...tiles.map((tile) => tile.y)),
    maxX: Math.max(...tiles.map((tile) => tile.x)),
    maxY: Math.max(...tiles.map((tile) => tile.y)),
  }
}

function getMaxHealth(): number {
  return structures[definitionId]?.maxHealth ?? 0
}

function Model(
  deps: Ref<StrongholdDeps>,
  state: StrongholdState,
  actions: ReturnType<typeof Actions>,
  utils: ReturnType<typeof Utils>,
  view: ComputedRef<StrongholdView>,
): StrongholdModel {
  return Feature<StrongholdDeps, StrongholdView, void, StrongholdModelMethods, StrongholdState>({
    deps,
    state,
    view,
    start: actions.placeStronghold,
    model: {
      getWorldRect: utils.getWorldRect,
    },
  })
}

function createDefaultDeps(): StrongholdDeps {
  return {
    getWorldConfig: () => ({
      tileSize: 10,
      bounds: {
        widthTiles: 0,
        heightTiles: 0,
      },
    }),
    getPlacement: (requestedDefinitionId, anchorTile) => ({
      definitionId: requestedDefinitionId,
      anchorTile,
      cells: [],
      isValid: false,
      reason: 'unknown-definition',
    }),
    placeStructure: (requestedDefinitionId, anchorTile) => ({
      ok: false,
      reason: 'unknown-definition',
      placement: {
        definitionId: requestedDefinitionId,
        anchorTile,
        cells: [],
        isValid: false,
        reason: 'unknown-definition',
      },
    }),
  }
}

export type StrongholdDeps = {
  getWorldConfig: () => StructuresWorldConfig
  getPlacement: (definitionId: string, anchorTile: StructureTile) => StructurePlacement
  placeStructure: (definitionId: string, anchorTile: StructureTile) => PlaceStructureResult
}

export type StrongholdState = {
  health: number
  structure: PlacedStructure | null
}

export type StrongholdView = DrawLayerNode

type StrongholdModelMethods = {
  getWorldRect: () => WorldRect | null
}

export type StrongholdModel = FeatureModel<StrongholdDeps, StrongholdView, void, StrongholdState> &
  StrongholdModelMethods
