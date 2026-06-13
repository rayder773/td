import { computed, Feature, layer, on as onDraw, reactive, rect, ref } from '../../core'
import { block, button, className, on, onWindow, repeat, selected } from '../../core/dom'
import { buildings } from './definitions'
import type {
  ComputedRef,
  DrawEventContext,
  DrawLayerNode,
  DrawRectNode,
  FeatureModel,
  Ref,
} from '../../core'
import type { BlockNode, WindowEventMap } from '../../core/dom'
import type { PlacedBuilding } from '../Buildings'
import type { TerrainType } from '../World/definitions'
import type { BuildingDefinition, BuildingFootprintCell } from './definitions'

export function BuildPlacement(initialDeps: Partial<BuildPlacementDeps> = {}): BuildPlacementModel {
  const deps = ref<BuildPlacementDeps>({
    ...createDefaultDeps(),
    ...initialDeps,
  })
  const state = reactive<BuildPlacementState>({
    selectedDefinitionId: null,
    pointerScreenPosition: null,
  })

  const utils = Utils(state, deps)
  const actions = Actions(state, deps, utils)
  const handlers = Handlers(actions)
  const view = View(state, utils, handlers)

  return Model(deps, state, view)
}

function Utils(state: BuildPlacementState, deps: Ref<BuildPlacementDeps>) {
  return {
    getSelectedDefinition(): BuildingDefinition | undefined {
      return state.selectedDefinitionId === null ? undefined : buildings[state.selectedDefinitionId]
    },
    createPreview(
      definition: BuildingDefinition,
      screenPoint: BuildPlacementPoint,
    ): DrawRectNode[] {
      const worldConfig = deps.value.getWorldConfig()
      const placement = this.getPlacement(definition, screenPoint)

      return placement.cells.map((cell) =>
        rect(`${cell.x}:${cell.y}`, cell, {
          x: cell.x * worldConfig.tileSize,
          y: cell.y * worldConfig.tileSize,
          width: worldConfig.tileSize,
          height: worldConfig.tileSize,
          fill: cell.isValid ? `${definition.color}88` : '#ff334488',
        }),
      )
    },
    getPlacement(definition: BuildingDefinition, screenPoint: BuildPlacementPoint): Placement {
      const worldConfig = deps.value.getWorldConfig()
      const worldPoint = deps.value.screenPointToWorldPoint(screenPoint)
      const centerTile = {
        x: Math.round(worldPoint.x / worldConfig.tileSize),
        y: Math.round(worldPoint.y / worldConfig.tileSize),
      }
      const size = this.getFootprintSize(definition.footprint)
      const anchorTile = {
        x: centerTile.x - Math.floor(size.width / 2),
        y: centerTile.y - Math.floor(size.height / 2),
      }
      const cells = definition.footprint.map((cell) =>
        this.validateCell(
          {
            x: anchorTile.x + cell.x,
            y: anchorTile.y + cell.y,
          },
          definition,
          worldConfig,
        ),
      )

      return {
        anchorTile,
        cells,
        canBuild: cells.every((cell) => cell.isValid),
      }
    },
    validateCell(
      tile: BuildPlacementPoint,
      definition: BuildingDefinition,
      worldConfig: BuildPlacementWorldConfig,
    ): PlacementCell {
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

      if (!definition.buildableTerrain.includes(terrain)) {
        return { ...tile, isValid: false, reason: 'terrain' }
      }

      if (deps.value.isOccupied(tile)) {
        return { ...tile, isValid: false, reason: 'occupied' }
      }

      return { ...tile, isValid: true }
    },
    getFootprintSize(cells: BuildingFootprintCell[]): {
      width: number
      height: number
    } {
      return {
        width: Math.max(...cells.map((cell) => cell.x)) + 1,
        height: Math.max(...cells.map((cell) => cell.y)) + 1,
      }
    },
  }
}

function Actions(
  state: BuildPlacementState,
  deps: Ref<BuildPlacementDeps>,
  utils: ReturnType<typeof Utils>,
) {
  function cancelPlacement(): void {
    state.selectedDefinitionId = null
  }

  return {
    toggleBuilding(definitionId: string): void {
      state.selectedDefinitionId = state.selectedDefinitionId === definitionId ? null : definitionId
    },
    cancelPlacement,
    updatePointerPosition(point?: BuildPlacementPoint): void {
      if (point !== undefined) {
        state.pointerScreenPosition = point
      }
    },
    placeBuilding(point?: BuildPlacementPoint): void {
      if (point === undefined) {
        return
      }

      const definition = utils.getSelectedDefinition()

      if (definition === undefined) {
        return
      }

      const placement = utils.getPlacement(definition, point)

      if (!placement.canBuild) {
        return
      }

      deps.value.placeBuilding({
        definitionId: definition.key,
        anchorTile: placement.anchorTile,
        footprintTiles: placement.cells.map(({ x, y }) => ({ x, y })),
      })
      cancelPlacement()
    },
  }
}

function Handlers(actions: ReturnType<typeof Actions>) {
  return {
    onPointerMove(context?: DrawEventContext): void {
      actions.updatePointerPosition(context?.point)
    },
    onPlaceBuilding(context?: DrawEventContext): void {
      actions.placeBuilding(context?.point)
    },
    onCancelPlacement(context?: DrawEventContext): void {
      context?.preventDefault?.()
      actions.cancelPlacement()
    },
    onPointerLeave(): void {},
    onKeyDown(event: WindowEventMap['keydown']): void {
      if (event.key === 'Escape') {
        actions.cancelPlacement()
      }
    },
    onBuildingClick(definitionId: string): void {
      actions.toggleBuilding(definitionId)
    },
  }
}

function View(
  state: BuildPlacementState,
  utils: ReturnType<typeof Utils>,
  handlers: ReturnType<typeof Handlers>,
) {
  return computed<BuildPlacementView>(() => {
    const definition = utils.getSelectedDefinition()
    const preview =
      definition === undefined || state.pointerScreenPosition === null
        ? []
        : utils.createPreview(definition, state.pointerScreenPosition)

    return {
      drawPlacement: layer(
        'build-placement',
        preview,
        { zIndex: 30 },
        onDraw('pointermove', handlers.onPointerMove),
        onDraw('click', handlers.onPlaceBuilding),
        onDraw('contextmenu', handlers.onCancelPlacement),
        onDraw('pointerleave', handlers.onPointerLeave),
      ),
      htmlBuildingList: block(
        className('html-slot html-slot--bottom-panel'),
        repeat(
          Object.values(buildings),
          (building) => building.key,
          (building) =>
            block(
              className(
                state.selectedDefinitionId === building.key
                  ? 'build-panel__item build-panel__item--selected'
                  : 'build-panel__item',
              ),
              button(
                building.name,
                selected(state.selectedDefinitionId === building.key),
                on('click', () => handlers.onBuildingClick(building.key)),
              ),
            ),
        ),
        onWindow('keydown', handlers.onKeyDown),
      ),
    }
  })
}

function Model(
  deps: Ref<BuildPlacementDeps>,
  state: BuildPlacementState,
  view: ComputedRef<BuildPlacementView>,
): BuildPlacementModel {
  return Feature({
    deps,
    state,
    view,
  })
}

function createDefaultDeps(): BuildPlacementDeps {
  return {
    screenPointToWorldPoint: (point) => point,
    getWorldConfig: () => ({
      tileSize: 10,
      bounds: { widthTiles: 0, heightTiles: 0 },
    }),
    getTerrainAtTile: () => null,
    isOccupied: () => false,
    placeBuilding: () => undefined,
  }
}

export type BuildPlacementPoint = {
  x: number
  y: number
}

export type BuildPlacementWorldConfig = {
  tileSize: number
  bounds: {
    widthTiles: number
    heightTiles: number
  }
}

export type BuildPlacementDeps = {
  screenPointToWorldPoint: (point: BuildPlacementPoint) => BuildPlacementPoint
  getWorldConfig: () => BuildPlacementWorldConfig
  getTerrainAtTile: (x: number, y: number) => TerrainType | null
  isOccupied: (tile: BuildPlacementPoint) => boolean
  placeBuilding: (building: PlacedBuilding) => void
}

export type BuildPlacementState = {
  selectedDefinitionId: string | null
  pointerScreenPosition: BuildPlacementPoint | null
}

export type BuildPlacementView = {
  drawPlacement: DrawLayerNode
  htmlBuildingList: BlockNode
}

export type BuildPlacementModel = FeatureModel<
  BuildPlacementDeps,
  BuildPlacementView,
  void,
  BuildPlacementState
>

type PlacementInvalidReason = 'terrain' | 'occupied' | 'outside-world' | 'missing-terrain'

type PlacementCell = BuildPlacementPoint & {
  isValid: boolean
  reason?: PlacementInvalidReason
}

type Placement = {
  anchorTile: BuildPlacementPoint
  cells: PlacementCell[]
  canBuild: boolean
}
