import { canvas, computed, Feature, group, mountCanvas, mountHtml, ref } from '../../core'
import { block, className, html, title } from '../../core/dom'
import { BuildMode } from '../BuildMode'
import { Camera } from '../Camera'
import { CameraDirector } from '../CameraDirector'
import { NavigationMap } from '../NavigationMap'
import { Stronghold } from '../Stronghold'
import { Structures } from '../Structures'
import { World } from '../World'
import { GameLoop } from '../../engine/simulation'
import './styles.css'
import type { FeatureModel } from '../../core'
import type { GameLoopModel } from '../../engine/simulation'
import type { HtmlNode } from '../../core/dom'
import type { BuildModeModel } from '../BuildMode'
import type { CameraModel } from '../Camera'
import type { CameraDirectorModel } from '../CameraDirector'
import type { NavigationMapModel } from '../NavigationMap'
import type { StrongholdModel } from '../Stronghold'
import type { StructuresModel } from '../Structures'
import type { WorldModel } from '../World'

export type AppShellDeps = {
  title: string
}

export type AppShellModel = FeatureModel<AppShellDeps, HtmlNode, Promise<void>> & {
  world: WorldModel
  camera: CameraModel
  cameraDirector: CameraDirectorModel
  buildMode: BuildModeModel
  stronghold: StrongholdModel
  structures: StructuresModel
  simulation: GameLoopModel
  navigationMap: NavigationMapModel
}

export function AppShell(initialDeps: Partial<AppShellDeps> = {}): AppShellModel {
  const world = World()
  const camera = Camera()
  const cameraDirector = CameraDirector()
  const structures = Structures()
  const stronghold = Stronghold()
  const buildMode = BuildMode()
  const navigationMap = NavigationMap()
  const simulation = GameLoop()
  const deps = ref<AppShellDeps>({
    title: 'Tower Defence',
    ...initialDeps,
  })

  const view = computed<HtmlNode>(() => {
    const cameraState = camera.getState()
    const structuresView = structures.getView()
    const strongholdView = stronghold.getView()
    const buildModeView = buildMode.getView()

    return html(
      title(deps.value.title),
      ...camera.getView(),
      block(
        className('app-shell'),
        mountCanvas(
          () =>
            canvas(
              group(
                'camera',
                [world.getView(), structuresView, strongholdView, buildModeView.drawPreview],
                {
                  x: -cameraState.x,
                  y: -cameraState.y,
                },
              ),
            ),
          {
            width: () => cameraState.viewportWidth,
            height: () => cameraState.viewportHeight,
          },
        ),
        block(className('html-surface'), buildModeView.htmlBuildPanel),
      ),
    )
  })

  return Feature({
    deps,
    view,
    start: () => {
      world.setDeps({
        viewport: getBrowserViewportSize(),
        onGeneratedWorldObjectClick: (payload) => {
          console.log('World tile clicked', payload)
        },
      })
      camera.setDeps({
        getWorldSize: world.getWorldSize,
        getViewportSize: getBrowserViewportSize,
        onViewportResize: world.resize,
      })
      structures.setDeps({
        getWorldConfig: world.getWorldConfig,
        getTerrainAtTile: world.getTerrainAtTile,
      })
      buildMode.setDeps({
        screenPointToWorldPoint: camera.screenPointToWorldPoint,
        getWorldConfig: world.getWorldConfig,
        getPlacement: structures.getPlacement,
        placeStructure: structures.placeStructure,
      })
      stronghold.setDeps({
        getWorldConfig: world.getWorldConfig,
        getPlacement: structures.getPlacement,
        placeStructure: structures.placeStructure,
      })
      navigationMap.setDeps({
        getWorldConfig: world.getWorldConfig,
        getTerrainAtTile: world.getTerrainAtTile,
        isOccupied: structures.isOccupied,
      })
      cameraDirector.setDeps({
        getInitialTarget: stronghold.getWorldRect,
        centerOnRect: camera.centerOnRect,
      })

      world.start()
      camera.start()
      structures.start()
      stronghold.start()
      navigationMap.start()
      cameraDirector.start()
      buildMode.start()
      simulation.start()
    },
    stop: () => {
      simulation.stop()
      buildMode.stop()
      cameraDirector.stop()
      navigationMap.stop()
      stronghold.stop()
      structures.stop()
      camera.stop()
      world.stop()
    },
    mount: () => mountHtml(view),
    model: {
      world,
      camera,
      cameraDirector,
      buildMode,
      stronghold,
      structures,
      simulation,
      navigationMap,
    },
  })
}

function getBrowserViewportSize(): { width: number; height: number } {
  return {
    width: typeof window === 'undefined' ? 0 : window.innerWidth,
    height: typeof window === 'undefined' ? 0 : window.innerHeight,
  }
}
