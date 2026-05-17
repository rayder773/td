import { BrowserAdapter } from './adapters/browser-adapter'
import { CanvasAdapter } from './adapters/canvas-adapter'
import { EventOrchestrator } from './event-orchestrator'
import type { GameComponentMap } from './internal-data/game-components'
import { gameComponentStores } from './internal-data/game-components'
import { World } from './internal-data/world'
import type { WorldSnapshot } from './internal-data/world'
import { createGameModel } from './model/model'
import type { GameModel } from './model/model'
import { mapGenerationSystem } from './systems/map-generation-system'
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

export function createGameModule(root: HTMLElement): void {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-label', 'Generated terrain map')
  root.replaceChildren(canvas)

  const world = new World<GameComponentMap>(gameComponentStores)
  const model = createGameModel(world)
  const viewModel = createGameViewModel(model)
  const eventOrchestrator = new EventOrchestrator(world, model)

  eventOrchestrator.registerSystem('app.started', mapGenerationSystem)
  new BrowserAdapter(eventOrchestrator).start()
  new CanvasAdapter(canvas, viewModel)
  window.towerDebug = () => ({
    world: world.snapshot(),
    model: model.get(),
    viewModel: viewModel.get(),
  })
}
