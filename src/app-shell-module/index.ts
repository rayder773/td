import { CanvasSurface, createCanvasViewModel } from './surfaces/canvas/canvas-surface'
import { HtmlSurface, createHtmlViewModel } from './surfaces/html/html-surface'
import { World } from '../core/world'
import { defaultWorldConfig } from '../Definitions'
import {
  createBuildPlacementFeature,
} from '../features/build-placement'
import {
  createBuildingsCanvasLayer,
  createBuildingsModel,
  createGameComponentStores,
} from '../features/buildings'
import { createCameraFeature } from '../features/camera'
import {
  createTerrainCanvasLayer,
  createWorldGenerationFeature,
} from '../features/world-generation'
import './styles.css'

export type AppShellModule = {
  destroy: () => void
}

export function createAppShellModule(root: HTMLElement): AppShellModule {
  const shell = document.createElement('div')
  shell.className = 'app-shell'
  const world = new World(createGameComponentStores())
  const worldFeature = createWorldGenerationFeature({
    worldConfig: defaultWorldConfig,
    viewport: {
      width: window.innerWidth,
      height: window.innerHeight,
    },
    gap: 64,
  })
  const camera = createCameraFeature({
    getWorldSize: () => {
      const currentWorld = worldFeature.model.get()

      return {
        width: currentWorld.bounds.widthTiles * currentWorld.tileSize,
        height: currentWorld.bounds.heightTiles * currentWorld.tileSize,
      }
    },
  })
  const worldModel = worldFeature.model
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

  worldFeature.mount()
  camera.mount()
  buildPlacement.mount({
    canvasElement: canvasSurface.element,
    htmlElement: htmlSurface.element,
    eventRegistry: htmlSurface.eventRegistry,
  })
  shell.append(canvasSurface.element, htmlSurface.element)
  root.append(shell)
  worldFeature.start()
  camera.start()
  buildPlacement.start()

  let destroyed = false

  return {
    destroy: () => {
      if (destroyed) {
        return
      }

      buildPlacement.stop()
      camera.stop()
      worldFeature.stop()
      shell.remove()
      destroyed = true
    },
  }
}
