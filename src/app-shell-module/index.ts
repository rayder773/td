import { CanvasSurface, createCanvasViewModel } from './surfaces/canvas/canvas-surface'
import { HtmlSurface, createHtmlViewModel } from './surfaces/html/html-surface'
import type { HtmlEventDeclaration } from './surfaces/html/types'
import type { EventType } from '../core/event-orchestrator'
import { World } from '../core/world'
import { defaultWorldConfig } from '../Definitions'
import {
  BuildPlacementBrowserAdapter,
  createBuildPlacementFeature,
  type BuildPlacementEventPayloads,
} from '../features/build-placement'
import {
  createBuildingsCanvasLayer,
  createBuildingsModel,
  createGameComponentStores,
} from '../features/buildings'
import { createCameraFeature } from '../features/camera'
import {
  createTerrainCanvasLayer,
  createWorldGenerationModel,
  GeneratedWorldStore,
  WorldGenerator,
} from '../features/world-generation'
import './styles.css'

export function createAppShellModule(root: HTMLElement): void {
  const shell = document.createElement('div')
  shell.className = 'app-shell'
  const world = new World(createGameComponentStores())
  const generatedWorldStore = new GeneratedWorldStore()
  const worldGenerator = new WorldGenerator()
  const worldModel = createWorldGenerationModel(
    generatedWorldStore,
    defaultWorldConfig,
  )
  const camera = createCameraFeature({
    getWorldSize: () => {
      const currentWorld = worldModel.get()

      return {
        width: currentWorld.bounds.widthTiles * currentWorld.tileSize,
        height: currentWorld.bounds.heightTiles * currentWorld.tileSize,
      }
    },
  })
  const buildingsModel = createBuildingsModel(world)
  const terrainLayer = createTerrainCanvasLayer(worldModel, camera.model)
  const buildingsLayer = createBuildingsCanvasLayer(
    buildingsModel,
    worldModel,
    camera.model,
  )
  const buildPlacement = createBuildPlacementFeature({
    cameraModel: camera.model,
    worldModel,
    buildingsModel,
    world,
  })
  const canvasViewModel = createCanvasViewModel(camera.model, [
    terrainLayer,
    buildingsLayer,
    buildPlacement.canvasLayers,
  ])
  const htmlViewModel = createHtmlViewModel([buildPlacement.htmlSlots])
  const canvasSurface = new CanvasSurface(canvasViewModel)
  const htmlSurface = new HtmlSurface(htmlViewModel)
  const buildPlacementBrowserAdapter = new BuildPlacementBrowserAdapter(
    canvasSurface.element,
    buildPlacement.events,
  )

  connectHtmlEvents(htmlSurface, buildPlacement.events)
  shell.append(canvasSurface.element, htmlSurface.element)
  root.append(shell)
  camera.start()
  buildPlacementBrowserAdapter.start()

  const seed = `${Date.now()}-${Math.round(Math.random() * 1_000_000)}`
  const chunks = worldGenerator.generateChunks(seed, [
    { chunkX: 0, chunkY: 0, key: '0:0' },
  ])

  generatedWorldStore.addChunks(chunks)
}

function connectHtmlEvents(
  htmlSurface: HtmlSurface,
  events: ReturnType<typeof createBuildPlacementFeature>['events'],
): void {
  htmlSurface.element.addEventListener('click', (event) => {
    const declaration = getHtmlEventDeclaration(htmlSurface, event, 'click')

    if (declaration === undefined) {
      return
    }

    const type = declaration.type as EventType<BuildPlacementEventPayloads>

    events.dispatch(
      type,
      declaration.payload as BuildPlacementEventPayloads[typeof type],
    )
  })
}

function getHtmlEventDeclaration(
  htmlSurface: HtmlSurface,
  event: MouseEvent,
  eventName: 'click',
): HtmlEventDeclaration | undefined {
  const target = event.target

  if (!(target instanceof HTMLElement)) {
    return undefined
  }

  const element = target.closest<HTMLElement>('[data-event-click]')
  const elementKey = element?.dataset.htmlElementKey

  if (elementKey === undefined) {
    return undefined
  }

  return htmlSurface.eventRegistry.getEvent(elementKey, eventName)
}
