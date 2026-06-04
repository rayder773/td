import { clamp, computed, reactive, ref } from '../../core'
import { onWindow } from '../../core/dom'

export function Camera() {
  const deps = ref<CameraDeps>({
    getWorldSize: () => ({ width: 0, height: 0 }),
  })

  const state = reactive<CameraState>({
    x: 0,
    y: 0,
    viewportWidth: 0,
    viewportHeight: 0,
  })

  //Utils
  function Utils() {
    return {
      createWheelPanThrottle(onPan: (deltaX: number, deltaY: number) => void) {
        let pendingX = 0
        let pendingY = 0
        let frameId: number | null = null

        return (event: WheelEvent): void => {
          event.preventDefault()

          pendingX += event.deltaX
          pendingY += event.deltaY

          if (frameId !== null) {
            return
          }

          frameId = requestAnimationFrame(() => {
            const deltaX = pendingX
            const deltaY = pendingY

            pendingX = 0
            pendingY = 0
            frameId = null

            onPan(deltaX, deltaY)
          })
        }
      },
    }
  }

  //Utils

  //Actions
  function Actions(state: CameraState, deps: CameraDeps) {
    return {
      panCamera: (deltaX: number, deltaY: number): void => {
        const world = deps.getWorldSize()

        state.x = clamp(state.x + deltaX, 0, Math.max(0, world.width - state.viewportWidth))
        state.y = clamp(state.y + deltaY, 0, Math.max(0, world.height - state.viewportHeight))
      },
      resizeViewport: (width: number, height: number): void => {
        const world = deps.getWorldSize()

        state.viewportWidth = width
        state.viewportHeight = height

        state.x = clamp(state.x, 0, Math.max(0, world.width - state.viewportWidth))
        state.y = clamp(state.y, 0, Math.max(0, world.height - state.viewportHeight))
      },
    }
  }
  //Actions

  //Handlers
  function Handlers(actions: ReturnType<typeof Actions>, utils: ReturnType<typeof Utils>) {
    return {
      onWheel: utils.createWheelPanThrottle((deltaX, deltaY) => {
        actions.panCamera(deltaX, deltaY)
      }),
      onResize: () => actions.resizeViewport(window.innerWidth, window.innerHeight),
    }
  }
  //Handlers

  //Model
  function Model(state: CameraState): CameraModel {
    return {
      screenPointToWorldPoint: (point) => ({
        x: point.x + state.x,
        y: point.y + state.y,
      }),
      getView: () => view,
    }
  }
  //Model

  //view
  const view = computed(() => {
    return [
      onWindow<'wheel'>('wheel', handlers.onWheel),
      onWindow<'resize'>('resize', handlers.onResize),
    ]
  })

  //view
  const utils = Utils()
  const actions = Actions(state, deps.value)
  const handlers = Handlers(actions, utils)

  return Model(state)
}

type Point = {
  x: number
  y: number
}

type CameraModel = {
  screenPointToWorldPoint: (point: Point) => Point
  getView: () => any
}

type CameraDeps = {
  getWorldSize: () => { width: number; height: number }
}

type CameraState = {
  x: number
  y: number
  viewportWidth: number
  viewportHeight: number
}
