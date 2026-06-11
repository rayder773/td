// @vitest-environment happy-dom

import { describe, expect, it, vi } from 'vitest'
// @ts-expect-error BuildPlacement is the production module specified by this red test suite.
import { BuildPlacement } from '.'
import { buildings } from './definitions'
import type {
  BlockNode,
  ButtonNode,
  DomEvent,
  WindowEventDescriptor,
} from '../../core/dom'
import type {
  DrawEvent,
  DrawEventContext,
  DrawLayerNode,
  DrawRectNode,
} from '../../core/draw-dsl'
import type { TerrainType } from '../World/definitions'

describe('BuildPlacement', () => {
  it('returns a stable view contract with a building list and an empty placement layer', () => {
    const feature = createFeature()
    const view = feature.getView()

    expect(view).toEqual({
      drawPlacement: expect.objectContaining({
        type: 'layer',
        key: 'build-placement',
        children: [],
      }),
      htmlBuildingList: expect.objectContaining({
        type: 'block',
        className: 'html-slot html-slot--bottom-panel',
      }),
    })
    expect(getButtons(view.htmlBuildingList).map((button) => button.label)).toEqual(
      Object.values(buildings).map((building) => building.name),
    )
  })

  it('selects and toggles a building from the HTML list', () => {
    const feature = createFeature()
    const towerButton = getButton(feature.getView().htmlBuildingList, 'Башня')

    dispatchDomEvent(towerButton.events, 'click')

    expect(feature.getState()).toMatchObject({
      selectedDefinitionId: 'tower',
    })
    expect(getSelectedBuildingLabels(feature.getView().htmlBuildingList)).toEqual(['Башня'])

    dispatchDomEvent(getButton(feature.getView().htmlBuildingList, 'Башня').events, 'click')

    expect(feature.getState()).toMatchObject({
      selectedDefinitionId: null,
    })
    expect(feature.getView().drawPlacement.children).toEqual([])
  })

  it('reactively draws the selected footprint at the latest pointer position', () => {
    const feature = createFeature({
      camera: {
        screenPointToWorldPoint: ({ x, y }) => ({ x: x + 10, y: y + 20 }),
      },
    })

    dispatchDomEvent(getButton(feature.getView().htmlBuildingList, 'Башня').events, 'click')
    dispatchDrawEvent(feature.getView().drawPlacement.events, 'pointermove', {
      point: { x: 20, y: 10 },
    })

    expect(feature.getState()).toMatchObject({
      selectedDefinitionId: 'tower',
      pointerScreenPosition: { x: 20, y: 10 },
    })
    expect(getPlacementRects(feature.getView().drawPlacement)).toEqual([
      expect.objectContaining({ x: 20, y: 20, width: 10, height: 10, fill: '#4f8cff88' }),
      expect.objectContaining({ x: 30, y: 20, width: 10, height: 10, fill: '#4f8cff88' }),
      expect.objectContaining({ x: 20, y: 30, width: 10, height: 10, fill: '#4f8cff88' }),
      expect.objectContaining({ x: 30, y: 30, width: 10, height: 10, fill: '#4f8cff88' }),
    ])

    dispatchDomEvent(getButton(feature.getView().htmlBuildingList, 'Стена').events, 'click')

    expect(getPlacementRects(feature.getView().drawPlacement)).toEqual([
      expect.objectContaining({ x: 30, y: 30, width: 10, height: 10, fill: '#8f9aa888' }),
    ])
  })

  it('marks terrain, bounds, missing terrain, and occupied cells as invalid', () => {
    const feature = createFeature({
      world: {
        tileSize: 10,
        bounds: { widthTiles: 3, heightTiles: 3 },
        getTerrainAtTile: (x, y) => {
          if (x === 1 && y === 1) {
            return 'water'
          }

          if (x === 2 && y === 1) {
            return null
          }

          return 'grass'
        },
      },
      isOccupied: ({ x, y }) => x === 1 && y === 2,
    })

    dispatchDomEvent(getButton(feature.getView().htmlBuildingList, 'Башня').events, 'click')
    dispatchDrawEvent(feature.getView().drawPlacement.events, 'pointermove', {
      point: { x: 20, y: 20 },
    })

    const cells = getPlacementRects(feature.getView().drawPlacement)

    expect(cells).toEqual([
      expect.objectContaining({ fill: '#ff334488', data: expect.objectContaining({ reason: 'terrain' }) }),
      expect.objectContaining({
        fill: '#ff334488',
        data: expect.objectContaining({ reason: 'missing-terrain' }),
      }),
      expect.objectContaining({
        fill: '#ff334488',
        data: expect.objectContaining({ reason: 'occupied' }),
      }),
      expect.objectContaining({ fill: '#4f8cff88', data: expect.objectContaining({ isValid: true }) }),
    ])

    dispatchDrawEvent(feature.getView().drawPlacement.events, 'pointermove', {
      point: { x: 0, y: 0 },
    })

    expect(getPlacementRects(feature.getView().drawPlacement)).toContainEqual(
      expect.objectContaining({
        fill: '#ff334488',
        data: expect.objectContaining({ reason: 'outside-world' }),
      }),
    )
  })

  it('logs a valid placement payload and clears the selection', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const feature = createFeature()

    dispatchDomEvent(getButton(feature.getView().htmlBuildingList, 'Башня').events, 'click')
    dispatchDrawEvent(feature.getView().drawPlacement.events, 'click', {
      point: { x: 20, y: 20 },
    })

    expect(log).toHaveBeenCalledWith('Building placed', {
      definitionId: 'tower',
      anchorTile: { x: 1, y: 1 },
      footprintTiles: [
        { x: 1, y: 1 },
        { x: 2, y: 1 },
        { x: 1, y: 2 },
        { x: 2, y: 2 },
      ],
    })
    expect(feature.getState()).toMatchObject({
      selectedDefinitionId: null,
    })
    expect(feature.getView().drawPlacement.children).toEqual([])
  })

  it('keeps the building selected and does not log an invalid placement', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const feature = createFeature({
      world: {
        tileSize: 10,
        bounds: { widthTiles: 3, heightTiles: 3 },
        getTerrainAtTile: () => 'water',
      },
    })

    dispatchDomEvent(getButton(feature.getView().htmlBuildingList, 'Ферма').events, 'click')
    dispatchDrawEvent(feature.getView().drawPlacement.events, 'click', {
      point: { x: 10, y: 10 },
    })

    expect(log).not.toHaveBeenCalledWith('Building placed', expect.anything())
    expect(feature.getState()).toMatchObject({
      selectedDefinitionId: 'farm',
    })
  })

  it('does nothing on canvas clicks until a building is selected', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const feature = createFeature()

    dispatchDrawEvent(feature.getView().drawPlacement.events, 'click', {
      point: { x: 20, y: 20 },
    })

    expect(log).not.toHaveBeenCalledWith('Building placed', expect.anything())
    expect(feature.getState()).toMatchObject({
      selectedDefinitionId: null,
    })
  })

  it('cancels placement with Escape and right click while preventing the context menu', () => {
    const feature = createFeature()

    dispatchDomEvent(getButton(feature.getView().htmlBuildingList, 'Казарма').events, 'click')
    dispatchWindowEvent(feature.getView().htmlBuildingList.windowEvents, 'keydown', {
      key: 'Escape',
    } as KeyboardEvent)

    expect(feature.getState()).toMatchObject({
      selectedDefinitionId: null,
    })

    dispatchDomEvent(getButton(feature.getView().htmlBuildingList, 'Казарма').events, 'click')
    const preventDefault = vi.fn()
    dispatchDrawEvent(feature.getView().drawPlacement.events, 'contextmenu', {
      point: { x: 10, y: 10 },
      nativeEvent: { preventDefault },
    })

    expect(preventDefault).toHaveBeenCalledOnce()
    expect(feature.getState()).toMatchObject({
      selectedDefinitionId: null,
    })
  })

  it('keeps the last preview when the pointer leaves the canvas', () => {
    const feature = createFeature()

    dispatchDomEvent(getButton(feature.getView().htmlBuildingList, 'Стена').events, 'click')
    dispatchDrawEvent(feature.getView().drawPlacement.events, 'pointermove', {
      point: { x: 20, y: 20 },
    })
    const preview = feature.getView().drawPlacement.children

    dispatchDrawEvent(feature.getView().drawPlacement.events, 'pointerleave', {
      point: { x: 100, y: 100 },
    })

    expect(feature.getView().drawPlacement.children).toEqual(preview)
  })
})

type Point = { x: number; y: number }

type BuildPlacementDeps = {
  camera: {
    screenPointToWorldPoint: (point: Point) => Point
  }
  world: {
    tileSize: number
    bounds: { widthTiles: number; heightTiles: number }
    getTerrainAtTile: (x: number, y: number) => TerrainType | null
  }
  isOccupied: (tile: Point) => boolean
}

type InteractiveLayer = DrawLayerNode & {
  events: DrawEvent[]
}

type BuildPlacementView = {
  drawPlacement: InteractiveLayer
  htmlBuildingList: BlockNode
}

type BuildPlacementState = {
  selectedDefinitionId: string | null
  pointerScreenPosition: Point | null
}

type BuildPlacementModel = {
  getView(): BuildPlacementView
  getState(): Readonly<BuildPlacementState>
}

type BuildPlacementFactory = (deps: BuildPlacementDeps) => BuildPlacementModel

function createFeature(deps: Partial<BuildPlacementDeps> = {}): BuildPlacementModel {
  const createBuildPlacement = BuildPlacement as BuildPlacementFactory

  return createBuildPlacement({
    camera: {
      screenPointToWorldPoint: (point: Point) => point,
      ...deps.camera,
    },
    world: {
      tileSize: 10,
      bounds: { widthTiles: 10, heightTiles: 10 },
      getTerrainAtTile: () => 'grass',
      ...deps.world,
    },
    isOccupied: deps.isOccupied ?? (() => false),
  })
}

function getButtons(root: BlockNode): ButtonNode[] {
  return root.children.flatMap((child) => {
    if (child.type === 'button') {
      return [child]
    }

    return child.type === 'block' ? getButtons(child) : []
  })
}

function getButton(root: BlockNode, label: string): ButtonNode {
  const result = getButtons(root).find((button) => button.label === label)

  if (result === undefined) {
    throw new Error(`Missing building button: ${label}`)
  }

  return result
}

function getSelectedBuildingLabels(root: BlockNode): string[] {
  const selected: string[] = []

  function visit(node: BlockNode): void {
    const childButton = node.children.find((child): child is ButtonNode => child.type === 'button')

    if (
      childButton !== undefined &&
      String(node.className).includes('build-panel__item--selected')
    ) {
      selected.push(String(childButton.label))
    }

    for (const child of node.children) {
      if (child.type === 'block') {
        visit(child)
      }
    }
  }

  visit(root)
  return selected
}

function getPlacementRects(layer: DrawLayerNode): DrawRectNode[] {
  return layer.children.filter((node): node is DrawRectNode => node.type === 'rect')
}

function dispatchDomEvent(
  events: readonly DomEvent[],
  eventName: DomEvent['event'],
): void {
  events.find((event) => event.event === eventName)?.handler(new MouseEvent(eventName))
}

function dispatchWindowEvent<K extends keyof WindowEventMap>(
  events: readonly WindowEventDescriptor[],
  eventName: K,
  event: WindowEventMap[K],
): void {
  events.find((descriptor) => descriptor.event === eventName)?.handler(event)
}

function dispatchDrawEvent(
  events: readonly DrawEvent[],
  eventName: DrawEvent['event'] | 'contextmenu',
  context: Omit<DrawEventContext, 'key'> & {
    nativeEvent?: { preventDefault(): void }
  },
): void {
  const event = events.find(
    (candidate) => (candidate.event as DrawEvent['event'] | 'contextmenu') === eventName,
  )

  event?.handler({
    key: 'build-placement',
    ...context,
  })
}
