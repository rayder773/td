import { EventOrchestrator } from '../../core/event-orchestrator'
import { CameraBrowserAdapter } from './browser-adapter'
import type { CameraEventPayloads } from './events'
import { createCameraModel } from './model'
import type { CameraModel } from './model'
import { CameraState } from './state'

export type { CameraModel }

export type CameraFeature = {
  events: EventOrchestrator<CameraEventPayloads>
  model: ReturnType<typeof createCameraModel>
  start: () => void
  stop: () => void
}

export function createCameraFeature(): CameraFeature {
  const events = new EventOrchestrator<CameraEventPayloads>()
  const state = new CameraState()
  const model = createCameraModel(state.snapshot)
  const browserAdapter = new CameraBrowserAdapter(events)

  events.register('camera.viewportResized', ({ width, height }) => {
    state.setViewport(width, height)
  })
  events.register('camera.panned', ({ deltaX, deltaY }) => {
    state.pan(deltaX, deltaY)
  })

  return {
    events,
    model,
    start: () => {
      browserAdapter.start()
    },
    stop: () => {
      browserAdapter.stop()
    },
  }
}
