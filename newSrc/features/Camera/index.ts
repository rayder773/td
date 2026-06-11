import { clamp, computed, Feature, reactive, readOnly, ref } from '../../core'
import { onWindow } from '../../core/dom'
import type { FeatureModel } from '../../core'
import type { WindowEventDescriptor } from '../../core/dom'

export type Point = {
  x: number
  y: number
}

export type CameraState = {
  x: number
  y: number
  viewportWidth: number
  viewportHeight: number
}

export type CameraDeps = {
  getWorldSize: () => { width: number; height: number }
  getViewportSize: () => { width: number; height: number }
  onViewportResize?: (viewport: { width: number; height: number }) => void
}

export type CameraModel = FeatureModel<CameraDeps, readonly WindowEventDescriptor[], void> & {
  pan: (deltaX: number, deltaY: number) => void
  resize: (width: number, height: number) => void
  screenPointToWorldPoint: (point: Point) => Point
  getState: () => Readonly<CameraState>
}

export function Camera(): CameraModel {
  const deps = ref<CameraDeps>(createDefaultDeps())
  const state = reactive<CameraState>({
    x: 0,
    y: 0,
    viewportWidth: 0,
    viewportHeight: 0,
  })
  let pendingX = 0
  let pendingY = 0
  let frameId: number | null = null

  const actions = {
    pan(deltaX: number, deltaY: number): void {
      const world = deps.value.getWorldSize()

      state.x = clamp(state.x + deltaX, 0, Math.max(0, world.width - state.viewportWidth))
      state.y = clamp(state.y + deltaY, 0, Math.max(0, world.height - state.viewportHeight))
    },
    resize(width: number, height: number): void {
      deps.value.onViewportResize?.({ width, height })

      const world = deps.value.getWorldSize()
      state.viewportWidth = width
      state.viewportHeight = height
      state.x = clamp(state.x, 0, Math.max(0, world.width - width))
      state.y = clamp(state.y, 0, Math.max(0, world.height - height))
    },
    start(): void {
      const viewport = deps.value.getViewportSize()
      actions.resize(viewport.width, viewport.height)
    },
    stop(): void {
      pendingX = 0
      pendingY = 0

      if (frameId !== null) {
        window.cancelAnimationFrame(frameId)
        frameId = null
      }
    },
  }

  const handlers = {
    onWheel(event: WheelEvent): void {
      event.preventDefault()

      pendingX += event.deltaX
      pendingY += event.deltaY

      if (frameId !== null) {
        return
      }

      frameId = window.requestAnimationFrame(() => {
        const deltaX = pendingX
        const deltaY = pendingY

        pendingX = 0
        pendingY = 0
        frameId = null
        actions.pan(deltaX, deltaY)
      })
    },
    onResize(): void {
      const viewport = deps.value.getViewportSize()
      actions.resize(viewport.width, viewport.height)
    },
  }

  const view = computed<WindowEventDescriptor[]>(() => [
    onWindow('wheel', handlers.onWheel, { passive: false }),
    onWindow('resize', handlers.onResize),
  ])

  return Feature({
    deps,
    view,
    start: actions.start,
    stop: actions.stop,
    model: {
      pan: actions.pan,
      resize: actions.resize,
      screenPointToWorldPoint: (point: Point) => ({
        x: point.x + state.x,
        y: point.y + state.y,
      }),
      getState: () => readOnly(state),
    },
  })
}

function createDefaultDeps(): CameraDeps {
  return {
    getWorldSize: () => ({ width: 0, height: 0 }),
    getViewportSize: () => ({
      width: typeof window === 'undefined' ? 0 : window.innerWidth,
      height: typeof window === 'undefined' ? 0 : window.innerHeight,
    }),
  }
}
