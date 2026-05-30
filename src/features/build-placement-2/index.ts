import { createBuildPlacementCanvasLayer } from './render/canvas-view-model'
import { createBuildPlacementHtmlSlots } from './render/html-view-model'
import { BuildPlacementState } from './state'
import type { BuildingsModel } from '../buildings'
import type { CameraModel } from '../camera'
import type { WorldGenerationModel } from '../world-generation'

export type Dependencies = {
  camera: CameraModel
  buildings: BuildingsModel
  world: WorldGenerationModel
}

export function createBuildPlacementFeature() {
  const state = new BuildPlacementState()

  function start(dependencies: Dependencies) {
    const htmlSlots = createBuildPlacementHtmlSlots(state.snapshot)
    const canvasLayers = createBuildPlacementCanvasLayer({
      state: state.snapshot.get(),
      camera: dependencies.camera,
      buildings: dependencies.buildings,
      world: dependencies.world,
    })

    function stop() {}

    return {
      htmlSlots,
      canvasLayers,

      stop,
    }
  }

  return {
    state,
    start,
  }
}
