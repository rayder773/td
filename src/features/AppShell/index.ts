import { canvas, computed, Feature, group, mountCanvas, mountHtml, ref } from '../../core'
import { block, className, html, title } from '../../core/dom'
import { BuildPlacement } from '../BuildPlacement'
import { Buildings } from '../Buildings'
import { Camera } from '../Camera'
import { World } from '../World'
import './styles.css'
import type { FeatureModel } from '../../core'
import type { HtmlNode } from '../../core/dom'
import type { BuildPlacementModel } from '../BuildPlacement'
import type { BuildingsModel } from '../Buildings'
import type { CameraModel } from '../Camera'
import type { WorldModel } from '../World'

export type AppShellDeps = {
  title: string
}

export type AppShellModel = FeatureModel<AppShellDeps, HtmlNode, Promise<void>> & {
  world: WorldModel
  camera: CameraModel
  buildPlacement: BuildPlacementModel
  buildings: BuildingsModel
}

export function AppShell(initialDeps: Partial<AppShellDeps> = {}): AppShellModel {
  const world = World()
  const camera = Camera()
  const buildings = Buildings()
  const buildPlacement = BuildPlacement()
  const deps = ref<AppShellDeps>({
    title: 'Tower Defence',
    ...initialDeps,
  })

  const view = computed<HtmlNode>(() => {
    const cameraState = camera.getState()
    const buildingsView = buildings.getView()
    const buildPlacementView = buildPlacement.getView()

    return html(
      title(deps.value.title),
      ...camera.getView(),
      block(
        className('app-shell'),
        mountCanvas(
          () =>
            canvas(
              group('camera', [world.getView(), buildingsView, buildPlacementView.drawPlacement], {
                x: -cameraState.x,
                y: -cameraState.y,
              }),
            ),
          {
            width: () => cameraState.viewportWidth,
            height: () => cameraState.viewportHeight,
          },
        ),
        block(className('html-surface'), buildPlacementView.htmlBuildingList),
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
      buildPlacement.setDeps({
        screenPointToWorldPoint: camera.screenPointToWorldPoint,
        getWorldConfig: world.getWorldConfig,
        getTerrainAtTile: world.getTerrainAtTile,
        isOccupied: buildings.isOccupied,
        placeBuilding: buildings.placeBuilding,
      })
      buildings.setDeps({
        getWorldConfig: world.getWorldConfig,
      })

      world.start()
      camera.start()
      buildings.start()
      buildPlacement.start()
    },
    stop: () => {
      buildPlacement.stop()
      buildings.stop()
      camera.stop()
      world.stop()
    },
    mount: () => mountHtml(view),
    model: {
      world,
      camera,
      buildPlacement,
      buildings,
    },
  })
}

function getBrowserViewportSize(): { width: number; height: number } {
  return {
    width: typeof window === 'undefined' ? 0 : window.innerWidth,
    height: typeof window === 'undefined' ? 0 : window.innerHeight,
  }
}
