import { BrowserAdapter } from './adapters/browser-adapter'
import { CanvasAdapter } from './adapters/canvas-adapter'
import { ModelEventAdapter } from './adapters/model-event-adapter'
import { EventOrchestrator } from './event-orchestrator'
import type { GameComponentMap } from './internal-data/game-components'
import { createGameComponentStores } from './internal-data/game-components'
import { World } from './internal-data/world'
import type { WorldSnapshot } from './internal-data/world'
import { createGameModel } from './model/model'
import type { GameModel } from './model/model'
import {
  appStartSystem,
  buildingSelectedSystem,
  cameraPanSystem,
  chunkGenerationSystem,
} from './systems/map-generation-system'
import { createGameViewModel } from './view-model/view-model'
import type { GameViewModel } from './view-model/view-model'

declare global {
  interface Window {
    towerDebug?: () => {
      world: WorldSnapshot<GameComponentMap>
      model: GameModel
      viewModel: GameViewModel
    }
  }
}

export type GameModule = {
  canvas: HTMLCanvasElement
  eventOrchestrator: EventOrchestrator
}

export function createGameModule(): GameModule {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-label', 'Generated terrain map')

  const world = new World<GameComponentMap>(createGameComponentStores())
  const model = createGameModel(world)
  const viewModel = createGameViewModel(model)
  const eventOrchestrator = new EventOrchestrator(world, model)

  eventOrchestrator.registerSystem('app.started', appStartSystem)
  eventOrchestrator.registerSystem('building.selected', buildingSelectedSystem)
  eventOrchestrator.registerSystem('camera.panned', cameraPanSystem)
  eventOrchestrator.registerSystem('chunks.requested', chunkGenerationSystem)
  new BrowserAdapter(eventOrchestrator).start()
  new ModelEventAdapter(model, eventOrchestrator).start()
  new CanvasAdapter(canvas, viewModel)
  window.towerDebug = () => ({
    world: world.snapshot(),
    model: model.get(),
    viewModel: viewModel.get(),
  })

  return {
    canvas,
    eventOrchestrator,
  }
}
