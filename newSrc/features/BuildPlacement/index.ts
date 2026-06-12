import { computed, Feature, layer, on as onDraw, reactive, rect, ref } from '../../core'
import { block, button, className, on, onWindow, repeat, selected } from '../../core/dom'
import { buildings } from './definitions'
import type { DrawEventContext, DrawLayerNode, DrawRectNode, FeatureModel } from '../../core'
import type { BlockNode } from '../../core/dom'
import type { TerrainType } from '../World/definitions'
import type { BuildingDefinition, BuildingFootprintCell } from './definitions'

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

export function BuildPlacement(initialDeps: Partial<BuildPlacementDeps> = {}): BuildPlacementModel {
  const deps = ref<BuildPlacementDeps>({
    screenPointToWorldPoint: (point) => point,
    getWorldConfig: () => ({
      tileSize: 10,
      bounds: { widthTiles: 0, heightTiles: 0 },
    }),
    getTerrainAtTile: () => null,
    isOccupied: () => false,
    ...initialDeps,
  })
  const state = reactive<BuildPlacementState>({
    selectedDefinitionId: null,
    pointerScreenPosition: null,
  })

  const toggleBuilding = (definitionId: string): void => {
    state.selectedDefinitionId = state.selectedDefinitionId === definitionId ? null : definitionId
  }
  const cancelPlacement = (): void => {
    state.selectedDefinitionId = null
  }
  const updatePointerPosition = (context?: DrawEventContext): void => {
    if (context?.point !== undefined) {
      state.pointerScreenPosition = context.point
    }
  }
  const placeBuilding = (context?: DrawEventContext): void => {
    if (context?.point === undefined) {
      return
    }

    const definition = getSelectedDefinition(state)

    if (definition === undefined) {
      return
    }

    const placement = getPlacement(definition, context.point, deps.value)

    if (!placement.canBuild) {
      return
    }

    console.log('Building placed', {
      definitionId: definition.key,
      anchorTile: placement.anchorTile,
      footprintTiles: placement.cells.map(({ x, y }) => ({ x, y })),
    })
    cancelPlacement()
  }

  const view = computed<BuildPlacementView>(() => {
    const definition = getSelectedDefinition(state)
    const preview =
      definition === undefined || state.pointerScreenPosition === null
        ? []
        : createPreview(definition, state.pointerScreenPosition, deps.value)

    return {
      drawPlacement: layer(
        'build-placement',
        preview,
        { zIndex: 30 },
        onDraw('pointermove', updatePointerPosition),
        onDraw('click', placeBuilding),
        onDraw('contextmenu', (context) => {
          context?.preventDefault?.()
          cancelPlacement()
        }),
        onDraw('pointerleave', () => undefined),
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
                on('click', () => toggleBuilding(building.key)),
              ),
            ),
        ),
        onWindow('keydown', (event) => {
          if (event.key === 'Escape') {
            cancelPlacement()
          }
        }),
      ),
    }
  })

  return Feature({
    deps,
    state,
    view,
  })
}

function createPreview(
  definition: BuildingDefinition,
  screenPoint: BuildPlacementPoint,
  deps: BuildPlacementDeps,
): DrawRectNode[] {
  const worldConfig = deps.getWorldConfig()
  const placement = getPlacement(definition, screenPoint, deps)

  return placement.cells.map((cell) =>
    rect(`${cell.x}:${cell.y}`, cell, {
      x: cell.x * worldConfig.tileSize,
      y: cell.y * worldConfig.tileSize,
      width: worldConfig.tileSize,
      height: worldConfig.tileSize,
      fill: cell.isValid ? `${definition.color}88` : '#ff334488',
    }),
  )
}

function getPlacement(
  definition: BuildingDefinition,
  screenPoint: BuildPlacementPoint,
  deps: BuildPlacementDeps,
): Placement {
  const worldConfig = deps.getWorldConfig()
  const worldPoint = deps.screenPointToWorldPoint(screenPoint)
  const centerTile = {
    x: Math.round(worldPoint.x / worldConfig.tileSize),
    y: Math.round(worldPoint.y / worldConfig.tileSize),
  }
  const size = getFootprintSize(definition.footprint)
  const anchorTile = {
    x: centerTile.x - Math.floor(size.width / 2),
    y: centerTile.y - Math.floor(size.height / 2),
  }
  const cells = definition.footprint.map((cell) =>
    validateCell(
      {
        x: anchorTile.x + cell.x,
        y: anchorTile.y + cell.y,
      },
      definition,
      deps,
      worldConfig,
    ),
  )

  return {
    anchorTile,
    cells,
    canBuild: cells.every((cell) => cell.isValid),
  }
}

function validateCell(
  tile: BuildPlacementPoint,
  definition: BuildingDefinition,
  deps: BuildPlacementDeps,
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

  const terrain = deps.getTerrainAtTile(tile.x, tile.y)

  if (terrain === null) {
    return { ...tile, isValid: false, reason: 'missing-terrain' }
  }

  if (!definition.buildableTerrain.includes(terrain)) {
    return { ...tile, isValid: false, reason: 'terrain' }
  }

  if (deps.isOccupied(tile)) {
    return { ...tile, isValid: false, reason: 'occupied' }
  }

  return { ...tile, isValid: true }
}

function getFootprintSize(cells: BuildingFootprintCell[]): {
  width: number
  height: number
} {
  return {
    width: Math.max(...cells.map((cell) => cell.x)) + 1,
    height: Math.max(...cells.map((cell) => cell.y)) + 1,
  }
}

function getSelectedDefinition(state: BuildPlacementState): BuildingDefinition | undefined {
  return state.selectedDefinitionId === null ? undefined : buildings[state.selectedDefinitionId]
}
