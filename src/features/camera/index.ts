import { EventOrchestrator } from '../../core/event-orchestrator'
import { CameraBrowserAdapter } from './browser-adapter'
import type { CameraEventPayloads } from './events'
import { createCameraModel } from './model'
import type { CameraModel } from './model'
import { registerCameraEventActions } from './register-event-actions'
import { CameraState } from './state'

export type { CameraModel }

export type CameraFeature = {
  events: EventOrchestrator<CameraEventPayloads>
  model: ReturnType<typeof createCameraModel>
  start: () => void
  stop: () => void
}

export function createCameraFeature(dependencies?: {
  getWorldSize: () => { width: number; height: number }
}): CameraFeature {
  const events = new EventOrchestrator<CameraEventPayloads>()
  const state = new CameraState()
  const model = createCameraModel(state.snapshot)
  const browserAdapter = new CameraBrowserAdapter(events)
  const unregister = registerCameraEventActions(events, {
    state,
    getWorldSize:
      dependencies?.getWorldSize ??
      (() => ({
        width: Number.POSITIVE_INFINITY,
        height: Number.POSITIVE_INFINITY,
      })),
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
