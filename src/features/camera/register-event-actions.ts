import type { EventOrchestrator } from '../../core/event-orchestrator'
import { panCamera } from './actions/pan-camera'
import { resizeViewport } from './actions/resize-viewport'
import type { CameraEventPayloads } from './events'
import type { CameraWorldSize } from './model'
import type { CameraState } from './state'

export function registerCameraEventActions(
  events: EventOrchestrator<CameraEventPayloads>,
  dependencies: {
    state: CameraState
    getWorldSize: () => CameraWorldSize
  },
): () => void {
  return events.register({
    'camera.panned': ({ deltaX, deltaY }) => {
      const world = dependencies.getWorldSize()

      panCamera(dependencies.state, {
        deltaX,
        deltaY,
        worldWidth: world.width,
        worldHeight: world.height,
      })
    },
    'camera.viewportResized': ({ width, height }) => {
      const world = dependencies.getWorldSize()

      resizeViewport(dependencies.state, {
        width,
        height,
        worldWidth: world.width,
        worldHeight: world.height,
      })
    },
  })
}
