import type { ReadonlySignal } from '../../core/signal'
import type { HtmlEventRegistry } from '../../core/html-dsl'
import { EventOrchestrator } from '../../core/event-orchestrator'
import type { World } from '../../core/world'
import { type BuildingsModel, type GameComponentMap } from '../buildings'
import type { CameraModel } from '../camera'
import type { WorldGenerationModel } from '../world-generation'
import { placeBuilding } from './actions/place-building'
import { BuildPlacementBrowserAdapter } from './browser-adapter'
import { createBuildPlacementCanvasLayer } from './canvas-view-model'
import type { BuildPlacementEventPayloads } from './events'
import { connectBuildPlacementHtmlEvents } from './html-event-adapter'
import { createBuildPlacementHtmlSlots } from './html-view-model'
import { registerBuildPlacementEventActions } from './register-event-actions'
import { BuildPlacementState } from './state'

export type BuildPlacementFeatureDependencies = {
  cameraModel: ReadonlySignal<CameraModel>
  worldModel: ReadonlySignal<WorldGenerationModel>
  buildingsModel: ReadonlySignal<BuildingsModel>
  world: World<GameComponentMap>
}

export type BuildPlacementMountPayload = {
  canvasElement: HTMLElement
  htmlElement: HTMLElement
  eventRegistry: HtmlEventRegistry
}

export function createBuildPlacementFeature(
  dependencies: BuildPlacementFeatureDependencies,
) {
  const events = new EventOrchestrator<BuildPlacementEventPayloads>()
  const state = new BuildPlacementState()
  const htmlSlots = createBuildPlacementHtmlSlots(state.snapshot)
  const canvasLayers = createBuildPlacementCanvasLayer(
    state.snapshot,
    dependencies.cameraModel,
    dependencies.worldModel,
    dependencies.buildingsModel,
  )
  let browserAdapter: BuildPlacementBrowserAdapter | null = null
  let mounted: BuildPlacementMountPayload | null = null
  let detachHtmlEvents = (): void => {}
  let started = false

  registerBuildPlacementEventActions(events, {
    state,
    placeBuilding: (point) => {
      placeBuilding({
        ...dependencies,
        state,
        screenPoint: point,
      })
    },
  })

  return {
    events,
    htmlSlots,
    canvasLayers,
    mount: (payload: BuildPlacementMountPayload) => {
      mounted = payload
      browserAdapter = new BuildPlacementBrowserAdapter(payload.canvasElement, events)
    },
    start: () => {
      if (started || mounted === null || browserAdapter === null) {
        return
      }

      detachHtmlEvents = connectBuildPlacementHtmlEvents(
        mounted.htmlElement,
        mounted.eventRegistry,
        events,
      )
      browserAdapter.start()
      started = true
    },
    stop: () => {
      if (!started) {
        return
      }

      detachHtmlEvents()
      detachHtmlEvents = (): void => {}
      browserAdapter?.stop()
      started = false
    },
  }
}

export { createBuildPlacementCanvasLayer } from './canvas-view-model'
export { createBuildPlacementHtmlSlots } from './html-view-model'
export type { BuildPlacementEventPayloads } from './events'
export type { BuildPlacementStateSnapshot } from './state'
