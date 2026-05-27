import { assertDeepEqual } from '../../type-tests/assert'
import { panCamera } from './actions/pan-camera'
import { resizeViewport } from './actions/resize-viewport'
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
}
