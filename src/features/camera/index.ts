import { EventOrchestrator } from '../../core/event-orchestrator'
import { CameraBrowserAdapter } from './browser-adapter'
import type { CameraEventPayloads } from './events'
import { createCameraModel } from './model'
import type { CameraModel, CameraWorldSize } from './model'
import { registerCameraEventActions } from './register-event-actions'
import { CameraState } from './state'

export type { CameraModel, CameraWorldSize }

export type CameraFeature = {
  events: EventOrchestrator<CameraEventPayloads>
  model: ReturnType<typeof createCameraModel>
  start: () => void
  stop: () => void
}

export function createCameraFeature(dependencies: {
  getWorldSize: () => CameraWorldSize
}): CameraFeature {
  const events = new EventOrchestrator<CameraEventPayloads>()
  const state = new CameraState()
  const model = createCameraModel(state.snapshot)
  const browserAdapter = new CameraBrowserAdapter(events)
  const unregister = registerCameraEventActions(events, {
    state,
    getWorldSize: dependencies.getWorldSize,
  })

  return {
    events,
    model,
    start: () => {
      browserAdapter.start()
    },
    stop: () => {
      unregister()
      browserAdapter.stop()
    },
  }
}
