import { assertDeepEqual, assertEqual } from '../../type-tests/assert'
import { panCamera } from './actions/pan-camera'
import { resizeViewport } from './actions/resize-viewport'
import { createCameraFeature } from './index'
import { CameraState } from './state'

export function runCameraBoundsSpecs(): void {
  const state = new CameraState()

  resizeViewport(state, {
    width: 500,
    height: 300,
    worldWidth: 900,
    worldHeight: 700,
  })
  panCamera(state, {
    deltaX: 999,
    deltaY: 999,
    worldWidth: 900,
    worldHeight: 700,
  })

  assertDeepEqual(
    state.snapshot.get(),
    {
      x: 400,
      y: 400,
      viewportWidth: 500,
      viewportHeight: 300,
    },
    'camera clamps to max world offset',
  )

  const feature = createCameraFeature({
    getWorldSize: () => ({
      width: 900,
      height: 700,
    }),
  })

  assertEqual(typeof feature.mount, 'function', 'camera feature exposes mount capability')
  assertEqual(typeof feature.start, 'function', 'camera feature exposes start capability')
  assertEqual(typeof feature.stop, 'function', 'camera feature exposes stop capability')

  feature.events.dispatch('camera.viewportResized', {
    width: 500,
    height: 300,
  })
  feature.events.dispatch('camera.panned', {
    deltaX: 999,
    deltaY: 999,
  })

  assertDeepEqual(
    {
      x: feature.model.get().x,
      y: feature.model.get().y,
      viewportWidth: feature.model.get().viewportWidth,
      viewportHeight: feature.model.get().viewportHeight,
    },
    {
      x: 400,
      y: 400,
      viewportWidth: 500,
      viewportHeight: 300,
    },
    'camera feature wires clamp-aware event actions',
  )
  assertDeepEqual(
    feature.model.get().screenPointToWorldPoint({ x: 10, y: 20 }),
    {
      x: 410,
      y: 420,
    },
    'camera model transforms screen point using current camera position',
  )

  const restartedFeature = createCameraFeature({
    getWorldSize: () => ({
      width: 900,
      height: 700,
    }),
  })
  const windowState = installCameraTestWindow()

  try {
    restartedFeature.start()
    restartedFeature.stop()
    restartedFeature.start()

    restartedFeature.events.dispatch('camera.viewportResized', {
      width: 200,
      height: 100,
    })
    restartedFeature.events.dispatch('camera.panned', {
      deltaX: 50,
      deltaY: 60,
    })

    assertDeepEqual(
      {
        x: restartedFeature.model.get().x,
        y: restartedFeature.model.get().y,
        viewportWidth: restartedFeature.model.get().viewportWidth,
        viewportHeight: restartedFeature.model.get().viewportHeight,
      },
      {
        x: 50,
        y: 60,
        viewportWidth: 200,
        viewportHeight: 100,
      },
      'camera feature preserves event handling after restart',
    )
  } finally {
    windowState.restore()
  }
}

function installCameraTestWindow(): {
  restore: () => void
} {
  const previousWindow = globalThis.window

  globalThis.window = {
    innerWidth: 320,
    innerHeight: 200,
    addEventListener: () => {},
    removeEventListener: () => {},
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
  } as unknown as Window & typeof globalThis

  return {
    restore: () => {
      globalThis.window = previousWindow
    },
  }
}
