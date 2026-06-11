import { canvas, computed, Feature, group, mountCanvas, mountHtml, ref } from '../../core'
import { block, className, html, title } from '../../core/dom'
import { Camera } from '../Camera'
import { World } from '../World'
import './styles.css'
import type { FeatureModel } from '../../core'
import type { HtmlNode } from '../../core/dom'
import type { CameraModel } from '../Camera'
import type { WorldModel } from '../World'

export type AppShellDeps = {
  title: string
}

export type AppShellModel = FeatureModel<AppShellDeps, HtmlNode, Promise<void>> & {
  world: WorldModel
  camera: CameraModel
}

export function AppShell(initialDeps: Partial<AppShellDeps> = {}): AppShellModel {
  const world = World()
  const camera = Camera()
  const deps = ref<AppShellDeps>({
    title: 'Tower Defence',
    ...initialDeps,
  })

  const view = computed<HtmlNode>(() => {
    const cameraState = camera.getState()

    return html(
      title(deps.value.title),
      ...camera.getView(),
      block(
        className('app-shell'),
        mountCanvas(
          () =>
            canvas(
              group('camera', [world.getView()], {
                x: -cameraState.x,
                y: -cameraState.y,
              }),
            ),
          {
            width: () => cameraState.viewportWidth,
            height: () => cameraState.viewportHeight,
          },
        ),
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

      world.start()
      camera.start()
    },
    stop: () => {
      camera.stop()
      world.stop()
    },
    mount: () => mountHtml(view),
    model: {
      world,
      camera,
    },
  })
}

function getBrowserViewportSize(): { width: number; height: number } {
  return {
    width: typeof window === 'undefined' ? 0 : window.innerWidth,
    height: typeof window === 'undefined' ? 0 : window.innerHeight,
  }
}
