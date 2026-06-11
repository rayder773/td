import { canvas, computed, Feature, group, mountCanvas, mountHtml, ref } from '../../core'
import { block, className, html, title } from '../../core/dom'
import './styles.css'
import type { DrawNode, FeatureModel } from '../../core'
import type { HtmlNode, WindowEventDescriptor } from '../../core/dom'

export type AppShellCamera = {
  x: number
  y: number
  viewportWidth: number
  viewportHeight: number
}

export type AppShellDeps = {
  title: string
  getCameraState: () => AppShellCamera
  getCanvasNodes: () => DrawNode[]
  getWindowEvents: () => readonly WindowEventDescriptor[]
}

export type AppShellModel = FeatureModel<AppShellDeps, HtmlNode, Promise<void>>

export function AppShell(): AppShellModel {
  const deps = ref<AppShellDeps>(createDefaultDeps())

  const drawing = computed(() => {
    const camera = deps.value.getCameraState()

    return canvas(
      group('camera', deps.value.getCanvasNodes(), {
        x: -camera.x,
        y: -camera.y,
      }),
    )
  })
  const view = computed<HtmlNode>(() => {
    const camera = deps.value.getCameraState()

    return html(
      title(deps.value.title),
      ...deps.value.getWindowEvents(),
      block(
        className('app-shell'),
        mountCanvas(drawing, {
          width: () => camera.viewportWidth,
          height: () => camera.viewportHeight,
        }),
      ),
    )
  })

  return Feature({
    deps,
    view,
    mount: () => mountHtml(view.value),
  })
}

function createDefaultDeps(): AppShellDeps {
  return {
    title: 'Tower Defence',
    getCameraState: () => ({
      x: 0,
      y: 0,
      viewportWidth: 0,
      viewportHeight: 0,
    }),
    getCanvasNodes: () => [],
    getWindowEvents: () => [],
  }
}
