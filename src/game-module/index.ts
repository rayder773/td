import { BrowserAdapter } from './adapters/browser-adapter'
import { CanvasAdapter } from './adapters/canvas-adapter'
import { ModelEventAdapter } from './adapters/model-event-adapter'
import { EventOrchestrator } from '../core/event-orchestrator'
import type { GameEventPayloads } from './events'
import type { GameComponentMap } from './internal-data/game-components'
import type { WorldSnapshot } from '../core/world'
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
import { gameState, type GameStateSnapshot } from './state/game-state'

declare global {
  interface Window {
    towerDebug?: () => {
      gameState: GameStateSnapshot
      world: WorldSnapshot<GameComponentMap>
      model: GameModel
      viewModel: GameViewModel
    }
  }
}

export type GameModule = {
  canvas: HTMLCanvasElement
  eventOrchestrator: EventOrchestrator<GameEventPayloads>
}

export function createGameModule(): GameModule {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-label', 'Generated terrain map')

  const model = createGameModel(gameState)
  const viewModel = createGameViewModel(model)
  const eventOrchestrator = new EventOrchestrator<GameEventPayloads>()

  eventOrchestrator.register('app.started', (payload) => {
    appStartSystem(gameState, payload)
  })
  eventOrchestrator.register('building.selected', (payload) => {
    buildingSelectedSystem(model.get(), payload)
  })
  eventOrchestrator.register('camera.panned', (payload) => {
    cameraPanSystem(gameState, payload)
  })
  eventOrchestrator.register('chunks.requested', (payload) => {
    chunkGenerationSystem(gameState, model.get(), payload)
  })
  new BrowserAdapter(eventOrchestrator).start()
  new ModelEventAdapter(model, eventOrchestrator).start()
  new CanvasAdapter(canvas, viewModel)
  window.towerDebug = () => ({
    gameState: gameState.snapshot(),
    world: gameState.world.snapshot(),
    model: model.get(),
    viewModel: viewModel.get(),
  })

  return {
    canvas,
    eventOrchestrator,
  }
}
