import { clamp, computed, createAnimationFrameThrottle, Feature, reactive, ref } from '../../core'
import { onWindow } from '../../core/dom'
import type { FeatureModel } from '../../core'
import type { WindowEventDescriptor, WindowEventMap } from '../../core/dom'

export function Camera(): CameraModel {
  const deps = ref<CameraDeps>(createDefaultDeps())
  const state = reactive<CameraState>(createDefaultState())

  const utils = Utils(state, deps)
  const actions = Actions(state, deps, utils)
  const handlers = Handlers(deps, actions)
  const view = computed<WindowEventDescriptor[]>(() => [
    onWindow('wheel', handlers.onWheel, { passive: false }),
    onWindow('resize', handlers.onResize),
  ])

  return Model(deps, state, utils, actions, view)
}

function Utils(state: CameraState, deps: { value: CameraDeps }) {
  return {
    getCameraBounds(): Point {
      const world = deps.value.getWorldSize()

      return {
        x: Math.max(0, world.width - state.viewportWidth),
        y: Math.max(0, world.height - state.viewportHeight),
      }
    },
    clampPosition(point: Point): Point {
      const bounds = this.getCameraBounds()

      return {
        x: clamp(point.x, 0, bounds.x),
        y: clamp(point.y, 0, bounds.y),
      }
    },
    screenPointToWorldPoint(point: Point): Point {
      return {
        x: point.x + state.x,
        y: point.y + state.y,
      }
    },
  }
}

function Actions(state: CameraState, deps: { value: CameraDeps }, utils: ReturnType<typeof Utils>) {
  function pan(deltaX: number, deltaY: number): void {
    const position = utils.clampPosition({
      x: state.x + deltaX,
      y: state.y + deltaY,
    })

    state.x = position.x
    state.y = position.y
  }

  function resize(width: number, height: number): void {
    deps.value.onViewportResize?.({ width, height })

    state.viewportWidth = width
    state.viewportHeight = height
    const position = utils.clampPosition(state)
    state.x = position.x
    state.y = position.y
  }

  function centerOnRect(rect: WorldRect): void {
    const position = utils.clampPosition({
      x: rect.x + rect.width / 2 - state.viewportWidth / 2,
      y: rect.y + rect.height / 2 - state.viewportHeight / 2,
    })

    state.x = position.x
    state.y = position.y
  }

  const schedulePan = createAnimationFrameThrottle(pan)

  return {
    pan,
    centerOnRect,
    resize,
    start(): void {
      const viewport = deps.value.getViewportSize()

      resize(viewport.width, viewport.height)
    },
    stop(): void {
      schedulePan.cancel()
    },
    queuePan(deltaX: number, deltaY: number): void {
      schedulePan(deltaX, deltaY)
    },
  }
}

function Handlers(deps: { value: CameraDeps }, actions: ReturnType<typeof Actions>) {
  return {
    onWheel(event: WindowEventMap['wheel']): void {
      event.preventDefault()
      actions.queuePan(event.deltaX, event.deltaY)
    },
    onResize(): void {
      const viewport = deps.value.getViewportSize()

      actions.resize(viewport.width, viewport.height)
    },
  }
}

function Model(
  deps: { value: CameraDeps },
  state: CameraState,
  utils: ReturnType<typeof Utils>,
  actions: ReturnType<typeof Actions>,
  view: { value: WindowEventDescriptor[] },
): CameraModel {
  return Feature({
    deps,
    state,
    view,
    start: actions.start,
    stop: actions.stop,
    model: {
      centerOnRect: actions.centerOnRect,
      screenPointToWorldPoint: utils.screenPointToWorldPoint,
    },
  })
}

function createDefaultState(): CameraState {
  return {
    x: 0,
    y: 0,
    viewportWidth: 0,
    viewportHeight: 0,
  }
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

export type Point = {
  x: number
  y: number
}

export type WorldRect = Point & {
  width: number
  height: number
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

export type CameraModel = FeatureModel<
  CameraDeps,
  readonly WindowEventDescriptor[],
  void,
  CameraState
> & {
  centerOnRect: (rect: WorldRect) => void
  screenPointToWorldPoint: (point: Point) => Point
}
