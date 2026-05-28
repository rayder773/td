import type {} from '../core/events/connect-events.type-test'
import { Signal } from '../core/signal'
import { element, HtmlEventRegistry, reconcile } from '../core/html-dsl'
import {
  CanvasSurface,
  createCanvasViewModel,
  sortCanvasLayers,
} from '../app-shell-module/surfaces/canvas/canvas-surface'
import { createHtmlViewModel } from '../app-shell-module/surfaces/html/html-surface'
import { createTerrainCanvasLayer } from '../features/world-generation'
import type { CanvasLayerViewModel } from '../app-shell-module/surfaces/canvas/types'
import type { HtmlSlotContribution } from '../app-shell-module/surfaces/html/types'
import type { CameraModel } from '../features/camera'
import type { WorldGenerationModel } from '../features/world-generation'
import {
  createBuildPlacementCanvasLayer,
  createBuildPlacementHtmlSlots,
} from '../features/build-placement'
import type { BuildPlacementStateSnapshot } from '../features/build-placement'
import { createAppShellModule } from '../app-shell-module'
import { runFootprintSpecs } from '../features/build-placement/footprint.spec'
import { runBuildPlacementActionSpecs } from '../features/build-placement/actions.spec'
import { runBuildPlacementLifecycleSpecs } from '../features/build-placement/lifecycle.spec'
import { runPlacementValidationSpecs } from '../features/build-placement/validation.spec'
import type { BuildingsModel } from '../features/buildings'
import { runBuildingsCommandSpecs } from '../features/buildings/commands.spec'
import { runEventOrchestratorSpecs } from '../core/events/event-orchestrator.spec'
import { runCameraBoundsSpecs } from '../features/camera/camera-bounds.spec'
import { runWorldBootstrapSpecs } from '../features/world-generation/bootstrap.spec'
import { runWorldSizeSpecs } from '../features/world-generation/world-size.spec'

type TestCase = {
  name: string
  run: () => void
}

type Attribute = {
  name: string
  value: string
}

type TestNode = TestElement | TestTextNode

class TestTextNode {
  readonly nodeType = 3
  parentElement: TestElement | null = null
  readonly textContent: string

  constructor(textContent: string) {
    this.textContent = textContent
  }

  remove(): void {
    this.parentElement?.removeChildNode(this)
  }
}

class TestElement {
  readonly nodeType = 1
  readonly dataset: Record<string, string> = {}
  readonly style: Record<string, string> = {}
  readonly attributes: Attribute[] = []
  readonly children: TestElement[] = []
  readonly childNodes: TestNode[] = []
  parentElement: TestElement | null = null
  className = ''
  width = 300
  height = 150
  fillStyle = ''
  readonly tagName: string
  readonly listenerCounts = new Map<string, number>()
  private readonly attributeValues = new Map<string, string>()
  private context: TestCanvasContext | null = null

  constructor(tagName: string) {
    this.tagName = tagName
  }

  get textContent(): string {
    return this.childNodes.map((node) => node.textContent).join('')
  }

  set textContent(value: string) {
    for (const child of this.children) {
      child.parentElement = null
    }

    this.children.length = 0
    this.childNodes.length = 0

    if (value !== '') {
      const textNode = new TestTextNode(value)
      textNode.parentElement = this
      this.childNodes.push(textNode)
    }
  }

  append(...children: TestElement[]): void {
    for (const child of children) {
      child.remove()
      child.parentElement = this
      this.children.push(child)
      this.childNodes.push(child)
    }
  }

  remove(): void {
    if (this.parentElement === null) {
      return
    }

    this.parentElement.removeChildNode(this)
    this.parentElement = null
  }

  removeChildNode(child: TestNode): void {
    const childNodeIndex = this.childNodes.indexOf(child)

    if (childNodeIndex !== -1) {
      this.childNodes.splice(childNodeIndex, 1)
    }

    if (child instanceof TestTextNode) {
      child.parentElement = null
      return
    }

    const index = this.children.indexOf(child)

    if (index !== -1) {
      this.children.splice(index, 1)
    }

    child.parentElement = null
  }

  getAttribute(name: string): string | null {
    if (name === 'data-html-element-key') {
      return this.dataset.htmlElementKey ?? null
    }

    return this.attributeValues.get(name) ?? null
  }

  setAttribute(name: string, value: string): void {
    if (name === 'aria-label') {
      this.attributeValues.set(name, value)
      this.syncAttribute(name, value)
      return
    }

    this.attributeValues.set(name, value)
    this.syncAttribute(name, value)
  }

  removeAttribute(name: string): void {
    this.attributeValues.delete(name)

    const index = this.attributes.findIndex((attribute) => {
      return attribute.name === name
    })

    if (index !== -1) {
      this.attributes.splice(index, 1)
    }
  }

  querySelector(selector: string): TestElement | null {
    const match = selector.match(/^\[data-html-element-key="(.+)"\]$/)

    if (match === null) {
      throw new Error(`unsupported selector ${selector}`)
    }

    return this.findByHtmlElementKey(match[1])
  }

  getContext(type: '2d'): TestCanvasContext | null {
    if (type !== '2d') {
      return null
    }

    this.context ??= new TestCanvasContext()
    return this.context
  }

  addEventListener(type: string): void {
    this.listenerCounts.set(type, (this.listenerCounts.get(type) ?? 0) + 1)
  }

  removeEventListener(type: string): void {
    const currentCount = this.listenerCounts.get(type) ?? 0

    if (currentCount <= 1) {
      this.listenerCounts.delete(type)
      return
    }

    this.listenerCounts.set(type, currentCount - 1)
  }

  private findByHtmlElementKey(key: string): TestElement | null {
    for (const child of this.children) {
      if (child.dataset.htmlElementKey === key) {
        return child
      }

      const descendant = child.findByHtmlElementKey(key)

      if (descendant !== null) {
        return descendant
      }
    }

    return null
  }

  private syncAttribute(name: string, value: string): void {
    const existing = this.attributes.find((attribute) => {
      return attribute.name === name
    })

    if (existing !== undefined) {
      existing.value = value
      return
    }

    this.attributes.push({ name, value })
  }
}

class TestCanvasContext {
  fillStyle = ''
  readonly fills: string[] = []
  clearCount = 0
  transformCount = 0

  setTransform(): void {
    this.transformCount += 1
  }

  clearRect(): void {
    this.clearCount += 1
  }

  fillRect(): void {
    this.fills.push(this.fillStyle)
  }
}

const tests: TestCase[] = [
  {
    name: 'event orchestrator',
    run: runEventOrchestratorSpecs,
  },
  {
    name: 'build-placement footprint',
    run: runFootprintSpecs,
  },
  {
    name: 'build-placement actions',
    run: runBuildPlacementActionSpecs,
  },
  {
    name: 'build-placement lifecycle',
    run: runBuildPlacementLifecycleSpecs,
  },
  {
    name: 'build-placement validation',
    run: runPlacementValidationSpecs,
  },
  {
    name: 'buildings commands',
    run: runBuildingsCommandSpecs,
  },
  {
    name: 'camera bounds',
    run: runCameraBoundsSpecs,
  },
  {
    name: 'world size',
    run: runWorldSizeSpecs,
  },
  {
    name: 'world bootstrap',
    run: runWorldBootstrapSpecs,
  },
  {
    name: 'createBuildPlacementHtmlSlots exposes building buttons',
    run: () => {
      const state = new Signal<BuildPlacementStateSnapshot>({
        selectedDefinitionId: 'tower',
        pointerScreenPosition: null,
      })

      const contribution = createBuildPlacementHtmlSlots(state).get()[0]
      const tower = contribution.viewModel['build-placement:building:tower']

      assertEqual(contribution.slot, 'bottomPanel', 'slot')
      assertEqual(contribution.nodes.length, 4, 'button count')
      assertEqual(Array.isArray(tower), false, 'tower item shape')

      if (Array.isArray(tower) || tower === undefined) {
        throw new Error('expected tower button')
      }

      assertEqual(tower.text, 'Башня', 'tower button text')
      assertEqual(
        tower.className,
        'build-panel__item build-panel__item--selected',
        'selected tower class',
      )
    },
  },
  {
    name: 'createBuildPlacementCanvasLayer previews valid footprint cells',
    run: () => {
      const state = new Signal<BuildPlacementStateSnapshot>({
        selectedDefinitionId: 'wall',
        pointerScreenPosition: { x: 5, y: 5 },
      })
      const camera = new Signal<CameraModel>({
        x: 0,
        y: 0,
        viewportWidth: 100,
        viewportHeight: 100,
        screenPointToWorldPoint: (point) => point,
      })
      const world = new Signal<WorldGenerationModel>({
        ...createWorldModel(),
        getTerrainAtTile: () => 'grass',
      })
      const buildings = new Signal<BuildingsModel>({
        buildings: [],
        occupiedCells: new Set(),
        isOccupied: () => false,
      })

      const layer = createBuildPlacementCanvasLayer(
        state,
        camera,
        world,
        buildings,
      ).get()[0]

      assertEqual(layer.id, 'build-placement-preview', 'preview layer id')
      assertEqual(layer.zIndex, 30, 'preview layer zIndex')
      assertEqual(layer.rectangles.length, 1, 'preview rectangle count')
      assertEqual(layer.rectangles[0].color, '#8f9aa888', 'valid preview color')
    },
  },
  {
    name: 'createAppShellModule wires feature capabilities and teardown',
    run: () => {
      const { windowState } = installDom()

      const root = new TestElement('root')
      const shellModule = createAppShellModule(root as unknown as HTMLElement)
      const shell = root.children[0]
      const canvasSurface = shell?.children[0]
      const htmlSurface = shell?.children[1]

      assertEqual(typeof shellModule.destroy, 'function', 'shell exposes destroy')
      assertEqual(root.children.length, 1, 'shell mounts once')
      assertEqual(root.children[0]?.className, 'app-shell', 'shell class applied')
      assertEqual(canvasSurface?.listenerCounts.get('pointermove') ?? 0, 1, 'canvas pointermove listener')
      assertEqual(canvasSurface?.listenerCounts.get('click') ?? 0, 1, 'canvas click listener')
      assertEqual(canvasSurface?.listenerCounts.get('contextmenu') ?? 0, 1, 'canvas contextmenu listener')
      assertEqual(htmlSurface?.listenerCounts.get('click') ?? 0, 1, 'html click listener')
      assertEqual(windowState.listenerCounts.get('wheel') ?? 0, 1, 'window wheel listener')
      assertEqual(windowState.listenerCounts.get('resize') ?? 0, 1, 'window resize listener')
      assertEqual(windowState.listenerCounts.get('keydown') ?? 0, 1, 'window keydown listener')

      shellModule.destroy()

      assertEqual(root.children.length, 0, 'shell unmounts on destroy')
      assertEqual(canvasSurface?.listenerCounts.get('pointermove') ?? 0, 0, 'canvas pointermove listener removed')
      assertEqual(canvasSurface?.listenerCounts.get('click') ?? 0, 0, 'canvas click listener removed')
      assertEqual(canvasSurface?.listenerCounts.get('contextmenu') ?? 0, 0, 'canvas contextmenu listener removed')
      assertEqual(htmlSurface?.listenerCounts.get('click') ?? 0, 0, 'html click listener removed')
      assertEqual(windowState.listenerCounts.get('wheel') ?? 0, 0, 'window wheel listener removed')
      assertEqual(windowState.listenerCounts.get('resize') ?? 0, 0, 'window resize listener removed')
      assertEqual(windowState.listenerCounts.get('keydown') ?? 0, 0, 'window keydown listener removed')
    },
  },
  {
    name: 'sortCanvasLayers sorts by zIndex without mutating input',
    run: () => {
      const layers: CanvasLayerViewModel[] = [
        { id: 'front', zIndex: 10, rectangles: [] },
        { id: 'back', zIndex: -1, rectangles: [] },
        { id: 'middle', zIndex: 3, rectangles: [] },
      ]

      const sorted = sortCanvasLayers(layers)

      assertEqual(
        sorted.map((layer) => layer.id).join(','),
        'back,middle,front',
        'sorted ids',
      )
      assertEqual(
        layers.map((layer) => layer.id).join(','),
        'front,back,middle',
        'input ids',
      )
    },
  },
  {
    name: 'createHtmlViewModel preserves nested slot contribution children',
    run: () => {
      const contributions = new Signal<HtmlSlotContribution[]>([
        {
          slot: 'leftPanel',
          nodes: [element('panel', [element('button')])],
          viewModel: {
            panel: { key: 'panel', tag: 'section' },
            button: { key: 'button', tag: 'button', text: 'Build' },
          },
        },
      ])

      const surfaceModel = createHtmlViewModel([contributions]).get()
      const shell = assertElementNode(surfaceModel.layout[0], 'appShellHtml')
      const leftPanel = assertElementNode(shell.children[1], 'leftPanelSlot')
      const panel = assertElementNode(leftPanel.children[0], 'panel')

      assertElementNode(panel.children[0], 'button')
      assertEqual(
        surfaceModel.viewModel.button,
        contributions.get()[0].viewModel.button,
        'button view model',
      )
    },
  },
  {
    name: 'reconcile preserves children when parent text is undefined',
    run: () => {
      installDom()

      const root = new TestElement('root')
      const layout = [element('parent', [element('child')])]
      const viewModel = {
        parent: { key: 'parent', tag: 'div' },
        child: { key: 'child', tag: 'button', text: 'Build' },
      } as const
      const eventRegistry = new HtmlEventRegistry()

      reconcile(root as unknown as HTMLElement, layout, viewModel, eventRegistry)

      const parent = root.children[0]
      const child = parent.children[0]

      reconcile(root as unknown as HTMLElement, layout, viewModel, eventRegistry)

      assertEqual(parent.children[0], child, 'stable child element')
    },
  },
  {
    name: 'reconcile removes stale text when text element becomes container',
    run: () => {
      installDom()

      const root = new TestElement('root')
      const eventRegistry = new HtmlEventRegistry()

      reconcile(
        root as unknown as HTMLElement,
        [element('panel')],
        {
          panel: { key: 'panel', tag: 'section', text: 'Ready' },
        },
        eventRegistry,
      )

      const panel = root.children[0]

      reconcile(
        root as unknown as HTMLElement,
        [element('panel', [element('button')])],
        {
          panel: { key: 'panel', tag: 'section' },
          button: { key: 'button', tag: 'button', text: 'Build' },
        },
        eventRegistry,
      )

      assertEqual(panel.textContent, 'Build', 'panel text content')
      assertEqual(panel.children.length, 1, 'panel child count')
      assertEqual(panel.children[0].dataset.htmlElementKey, 'button', 'child key')
    },
  },
  {
    name: 'reconcile removes descendant registry entries when container becomes text',
    run: () => {
      installDom()

      const root = new TestElement('root')
      const eventRegistry = new HtmlEventRegistry()
      const childClick = { type: 'child.clicked', payload: { id: 'child' } }

      reconcile(
        root as unknown as HTMLElement,
        [element('panel', [element('button')])],
        {
          panel: { key: 'panel', tag: 'section' },
          button: {
            key: 'button',
            tag: 'button',
            text: 'Build',
            events: { click: childClick },
          },
        },
        eventRegistry,
      )

      assertEqual(eventRegistry.getEvent('button', 'click'), childClick, 'child event')

      reconcile(
        root as unknown as HTMLElement,
        [element('panel')],
        {
          panel: { key: 'panel', tag: 'section', text: 'Ready' },
        },
        eventRegistry,
      )

      assertEqual(
        eventRegistry.getEvent('button', 'click'),
        undefined,
        'removed child event',
      )
    },
  },
  {
    name: 'createTerrainCanvasLayer excludes off-viewport chunks and tiles',
    run: () => {
      const world = new Signal(createWorldModel())
      const camera = new Signal<CameraModel>({
        x: 10,
        y: 10,
        viewportWidth: 10,
        viewportHeight: 10,
        screenPointToWorldPoint: (point) => point,
      })

      const layer = createTerrainCanvasLayer(world, camera).get()[0]

      assertEqual(layer.rectangles.length, 1, 'visible rectangle count')
      assertEqual(layer.rectangles[0].x, 0, 'visible rectangle x')
      assertEqual(layer.rectangles[0].color, '#00f', 'visible terrain color')
    },
  },
  {
    name: 'createCanvasViewModel flattens layer signals',
    run: () => {
      const camera = new Signal<CameraModel>({
        x: 0,
        y: 0,
        viewportWidth: 320,
        viewportHeight: 200,
        screenPointToWorldPoint: (point) => point,
      })
      const lower = new Signal<CanvasLayerViewModel[]>([
        { id: 'lower', zIndex: 0, rectangles: [] },
      ])
      const upper = new Signal<CanvasLayerViewModel[]>([
        { id: 'upper', zIndex: 1, rectangles: [] },
      ])

      const canvasViewModel = createCanvasViewModel(camera, [lower, upper])
      const viewModel = canvasViewModel.get()

      assertEqual(viewModel.width, 320, 'canvas width')
      assertEqual(viewModel.height, 200, 'canvas height')
      assertEqual(viewModel.layers.length, 2, 'layer count')
      assertEqual(viewModel.layers[1].id, 'upper', 'flattened layer')

      camera.set({
        x: 0,
        y: 0,
        viewportWidth: 640,
        viewportHeight: 480,
        screenPointToWorldPoint: (point) => point,
      })
      upper.set([{ id: 'overlay', zIndex: 2, rectangles: [] }])

      const updatedViewModel = canvasViewModel.get()

      assertEqual(updatedViewModel.width, 640, 'updated canvas width')
      assertEqual(updatedViewModel.height, 480, 'updated canvas height')
      assertEqual(updatedViewModel.layers[1].id, 'overlay', 'updated layer')
    },
  },
  {
    name: 'CanvasSurface applies zero-size canvas dimensions without drawing',
    run: () => {
      const { context } = installDom()
      const viewModel = new Signal({
        width: 0,
        height: 0,
        layers: [
          {
            id: 'terrain',
            zIndex: 0,
            rectangles: [{ x: 0, y: 0, width: 1, height: 1, color: '#000' }],
          },
        ],
      })

      const surface = new CanvasSurface(viewModel)

      assertEqual(surface.element.width, 0, 'canvas backing width')
      assertEqual(surface.element.height, 0, 'canvas backing height')
      assertEqual(surface.element.style.width, '0px', 'canvas style width')
      assertEqual(surface.element.style.height, '0px', 'canvas style height')
      assertEqual(context.clearCount, 0, 'clear count')
      assertEqual(context.fills.length, 0, 'fill count')
    },
  },
  {
    name: 'CanvasSurface layer-only updates do not resize backing store',
    run: () => {
      const { context } = installDom()
      const viewModel = new Signal({
        width: 100,
        height: 50,
        layers: [
          {
            id: 'terrain',
            zIndex: 0,
            rectangles: [{ x: 0, y: 0, width: 1, height: 1, color: '#000' }],
          },
        ],
      })

      const surface = new CanvasSurface(viewModel)

      assertEqual(surface.element.width, 200, 'initial backing width')
      assertEqual(surface.element.height, 100, 'initial backing height')
      assertEqual(context.transformCount, 1, 'initial transform count')

      viewModel.set({
        width: 100,
        height: 50,
        layers: [
          {
            id: 'overlay',
            zIndex: 1,
            rectangles: [{ x: 1, y: 1, width: 2, height: 2, color: '#fff' }],
          },
        ],
      })

      assertEqual(surface.element.width, 200, 'unchanged backing width')
      assertEqual(surface.element.height, 100, 'unchanged backing height')
      assertEqual(context.transformCount, 1, 'unchanged transform count')
      assertEqual(context.clearCount, 2, 'clear count after redraw')
      assertEqual(context.fills.length, 2, 'fill count after redraw')
    },
  },
]

for (const test of tests) {
  test.run()
  console.log(`PASS ${test.name}`)
}

function installDom(): {
  context: TestCanvasContext
  windowState: { listenerCounts: Map<string, number> }
} {
  const context = new TestCanvasContext()
  const windowListenerCounts = new Map<string, number>()

  globalThis.document = {
    createElement: (tagName: string) => {
      const element = new TestElement(tagName)

      if (tagName === 'canvas') {
        element.getContext('2d')?.setTransform()
        element.getContext = () => context
      }

      return element
    },
  } as unknown as Document
  globalThis.window = {
    devicePixelRatio: 2,
    innerWidth: 320,
    innerHeight: 200,
    addEventListener: (type: string) => {
      windowListenerCounts.set(type, (windowListenerCounts.get(type) ?? 0) + 1)
    },
    removeEventListener: (type: string) => {
      const currentCount = windowListenerCounts.get(type) ?? 0

      if (currentCount <= 1) {
        windowListenerCounts.delete(type)
        return
      }

      windowListenerCounts.set(type, currentCount - 1)
    },
    requestAnimationFrame: (callback: FrameRequestCallback) => {
      callback(0)
      return 1
    },
    cancelAnimationFrame: () => {},
  } as unknown as Window & typeof globalThis

  return {
    context,
    windowState: {
      listenerCounts: windowListenerCounts,
    },
  }
}

function createWorldModel(): WorldGenerationModel {
  return {
    tileSize: 10,
    chunkSize: 2,
    generationMarginChunks: 0,
    bounds: { widthTiles: 10, heightTiles: 10 },
    renderConfig: {
      terrainColors: {
        water: '#00f',
        river: '#00f',
        bridge: '#964',
        sand: '#dd0',
        path: '#963',
        grass: '#0a0',
        forest: '#070',
        mountain: '#777',
        snow: '#fff',
      },
    },
    terrainConfig: {
      terrainRules: [],
      generationConfig: {
        height: { scale: 1, octaves: 1 },
        heightDetail: { scale: 1, octaves: 1, weight: 0 },
        moisture: { scale: 1, octaves: 1 },
        river: {
          scale: 1,
          octaves: 1,
          width: 0,
          bridgeWidth: 0,
          minHeight: 0,
          maxHeight: 1,
        },
        path: {
          scale: 1,
          octaves: 1,
          width: 0,
          bridgeWidth: 0,
          maxHeight: 1,
          maxMoisture: 1,
          offsetX: 0,
          offsetY: 0,
        },
        waterMaxHeight: 0,
        sandMaxHeight: 0,
        forestMinHeight: 0,
        forestMinMoisture: 0,
        mountainMinHeight: 0,
        snowMinHeight: 0,
      },
    },
    chunks: [
      {
        chunkX: 0,
        chunkY: 0,
        key: '0:0',
        tiles: [
          { x: 0, y: 0, terrain: 'grass', noiseValue: 0 },
          { x: 1, y: 1, terrain: 'water', noiseValue: 0 },
        ],
      },
      {
        chunkX: 5,
        chunkY: 5,
        key: '5:5',
        tiles: [{ x: 10, y: 10, terrain: 'snow', noiseValue: 0 }],
      },
    ],
    getTerrainAtTile: () => null,
  }
}

function assertEqual<T>(actual: T, expected: T, label: string): void {
  if (!Object.is(actual, expected)) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`)
  }
}

function assertElementNode(
  node: ReturnType<typeof element> | undefined,
  key: string,
): Extract<ReturnType<typeof element>, { type: 'element' }> {
  if (node?.type !== 'element' || node.key !== key) {
    throw new Error(`expected element node "${key}"`)
  }

  return node
}
