import { assertDeepEqual } from '../../type-tests/assert'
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

  feature.events.dispatch('camera.viewportResized', {
    width: 500,
    height: 300,
  })
  feature.events.dispatch('camera.panned', {
    deltaX: 999,
    deltaY: 999,
  })

  assertDeepEqual(
    feature.model.get(),
    {
      x: 400,
      y: 400,
      viewportWidth: 500,
      viewportHeight: 300,
      screenPointToWorldPoint: feature.model.get().screenPointToWorldPoint,
    },
    'camera feature wires clamp-aware event actions',
  )
}
