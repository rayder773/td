import { structures } from '../../Definitions'
import { computed, Feature, layer, on as onDraw, reactive, rect, ref } from '../../core'
import { block, button, className, on, onWindow, repeat, selected } from '../../core/dom'
import type {
  ComputedRef,
  DrawEventContext,
  DrawLayerNode,
  DrawRectNode,
  FeatureModel,
  Ref,
} from '../../core'
import type { BlockNode, WindowEventMap } from '../../core/dom'
import type { StructureDefinition, StructureFootprintCell } from '../../Definitions'
import type { PlaceStructureResult, StructurePlacement, StructureTile } from '../Structures'

export function BuildMode(initialDeps: Partial<BuildModeDeps> = {}): BuildModeModel {
  const deps = ref<BuildModeDeps>({
    ...createDefaultDeps(),
    ...initialDeps,
  })
  const state = reactive<BuildModeState>({
    selectedDefinitionId: null,
    pointerScreenPosition: null,
  })

  const utils = Utils(state, deps)
  const actions = Actions(state, deps, utils)
  const handlers = Handlers(actions)
  const view = View(state, utils, handlers)

  return Model(deps, state, view)
}

function Utils(state: BuildModeState, deps: Ref<BuildModeDeps>) {
  function getFootprintSize(cells: StructureFootprintCell[]): {
    width: number
    height: number
  } {
    return {
      width: Math.max(...cells.map((cell) => cell.x)) + 1,
      height: Math.max(...cells.map((cell) => cell.y)) + 1,
    }
  }

  function getAnchorTile(
    definition: StructureDefinition,
    screenPoint: BuildModePoint,
  ): StructureTile {
    const worldConfig = deps.value.getWorldConfig()
    const worldPoint = deps.value.screenPointToWorldPoint(screenPoint)
    const centerTile = {
      x: Math.round(worldPoint.x / worldConfig.tileSize),
      y: Math.round(worldPoint.y / worldConfig.tileSize),
    }
    const size = getFootprintSize(definition.footprint)

    return {
      x: centerTile.x - Math.floor(size.width / 2),
      y: centerTile.y - Math.floor(size.height / 2),
    }
  }

  function getPlacement(
    definition: StructureDefinition,
    screenPoint: BuildModePoint,
  ): StructurePlacement {
    return deps.value.getPlacement(definition.key, getAnchorTile(definition, screenPoint))
  }

  return {
    getSelectedDefinition(): StructureDefinition | undefined {
      return state.selectedDefinitionId === null
        ? undefined
        : structures[state.selectedDefinitionId]
    },
    getAnchorTile,
    getPlacement,
    createPreview(definition: StructureDefinition, screenPoint: BuildModePoint): DrawRectNode[] {
      const { tileSize } = deps.value.getWorldConfig()
      const placement = getPlacement(definition, screenPoint)

      return placement.cells.map((cell) =>
        rect(`${cell.x}:${cell.y}`, cell, {
          x: cell.x * tileSize,
          y: cell.y * tileSize,
          width: tileSize,
          height: tileSize,
          fill: cell.isValid ? `${definition.color}88` : '#ff334488',
        }),
      )
    },
    getFootprintSize,
  }
}

function Actions(state: BuildModeState, deps: Ref<BuildModeDeps>, utils: ReturnType<typeof Utils>) {
  function cancelBuildMode(): void {
    state.selectedDefinitionId = null
  }

  return {
    toggleStructure(definitionId: string): void {
      state.selectedDefinitionId = state.selectedDefinitionId === definitionId ? null : definitionId
    },
    cancelBuildMode,
    updatePointerPosition(point?: BuildModePoint): void {
      if (point !== undefined) {
        state.pointerScreenPosition = point
      }
    },
    placeStructure(point?: BuildModePoint): void {
      if (point === undefined) {
        return
      }

      const definition = utils.getSelectedDefinition()

      if (definition === undefined) {
        return
      }

      const anchorTile = utils.getAnchorTile(definition, point)
      const result = deps.value.placeStructure(definition.key, anchorTile)

      if (result.ok) {
        cancelBuildMode()
      }
    },
  }
}

function Handlers(actions: ReturnType<typeof Actions>) {
  return {
    onPointerMove(context?: DrawEventContext): void {
      actions.updatePointerPosition(context?.point)
    },
    onPlaceStructure(context?: DrawEventContext): void {
      actions.placeStructure(context?.point)
    },
    onCancelBuildMode(context?: DrawEventContext): void {
      context?.preventDefault?.()
      actions.cancelBuildMode()
    },
    onPointerLeave(): void {},
    onKeyDown(event: WindowEventMap['keydown']): void {
      if (event.key === 'Escape') {
        actions.cancelBuildMode()
      }
    },
    onStructureClick(definitionId: string): void {
      actions.toggleStructure(definitionId)
    },
  }
}

function View(
  state: BuildModeState,
  utils: ReturnType<typeof Utils>,
  handlers: ReturnType<typeof Handlers>,
) {
  return computed<BuildModeView>(() => {
    const definition = utils.getSelectedDefinition()
    const preview =
      definition === undefined || state.pointerScreenPosition === null
        ? []
        : utils.createPreview(definition, state.pointerScreenPosition)
    const playerBuildableStructures = Object.values(structures).filter(
      (structure) => structure.playerBuildable,
    )

    return {
      drawPreview: layer(
        'build-preview',
        preview,
        { zIndex: 30 },
        onDraw('pointermove', handlers.onPointerMove),
        onDraw('click', handlers.onPlaceStructure),
        onDraw('contextmenu', handlers.onCancelBuildMode),
        onDraw('pointerleave', handlers.onPointerLeave),
      ),
      htmlBuildPanel: block(
        className('html-slot html-slot--bottom-panel'),
        repeat(
          playerBuildableStructures,
          (structure) => structure.key,
          (structure) =>
            block(
              className(
                state.selectedDefinitionId === structure.key
                  ? 'build-panel__item build-panel__item--selected'
                  : 'build-panel__item',
              ),
              button(
                structure.name,
                selected(state.selectedDefinitionId === structure.key),
                on('click', () => handlers.onStructureClick(structure.key)),
              ),
            ),
        ),
        onWindow('keydown', handlers.onKeyDown),
      ),
    }
  })
}

function Model(
  deps: Ref<BuildModeDeps>,
  state: BuildModeState,
  view: ComputedRef<BuildModeView>,
): BuildModeModel {
  return Feature({
    deps,
    state,
    view,
  })
}

function createDefaultDeps(): BuildModeDeps {
  return {
    screenPointToWorldPoint: (point) => point,
    getWorldConfig: () => ({
      tileSize: 10,
      bounds: { widthTiles: 0, heightTiles: 0 },
    }),
    getPlacement: (definitionId, anchorTile) => ({
      definitionId,
      anchorTile,
      cells: [],
      isValid: false,
      reason: 'unknown-definition',
    }),
    placeStructure: (definitionId, anchorTile) => ({
      ok: false,
      reason: 'unknown-definition',
      placement: {
        definitionId,
        anchorTile,
        cells: [],
        isValid: false,
        reason: 'unknown-definition',
      },
    }),
  }
}

export type BuildModePoint = {
  x: number
  y: number
}

export type BuildModeWorldConfig = {
  tileSize: number
  bounds: {
    widthTiles: number
    heightTiles: number
  }
}

export type BuildModeDeps = {
  screenPointToWorldPoint: (point: BuildModePoint) => BuildModePoint
  getWorldConfig: () => BuildModeWorldConfig
  getPlacement: (definitionId: string, anchorTile: StructureTile) => StructurePlacement
  placeStructure: (definitionId: string, anchorTile: StructureTile) => PlaceStructureResult
}

export type BuildModeState = {
  selectedDefinitionId: string | null
  pointerScreenPosition: BuildModePoint | null
}

export type BuildModeView = {
  drawPreview: DrawLayerNode
  htmlBuildPanel: BlockNode
}

export type BuildModeModel = FeatureModel<BuildModeDeps, BuildModeView, void, BuildModeState>
