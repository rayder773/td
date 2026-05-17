import { BrowserAdapter } from './adapters/browser-adapter'
import { CanvasAdapter } from './adapters/canvas-adapter'
import { EventOrchestrator } from './event-orchestrator'
import { World } from './internal-data/world'
import { createGameModel } from './model/model'
import { MapGenerationSystem } from './systems/map-generation-system'
import { createGameViewModel } from './view-model/view-model'

export function createGameModule(root: HTMLElement): void {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-label', 'Generated terrain map')
  root.replaceChildren(canvas)

  const world = new World()
  const model = createGameModel(world)
  const viewModel = createGameViewModel(model)
  const eventOrchestrator = new EventOrchestrator()
  const mapGenerationSystem = new MapGenerationSystem(world)

  eventOrchestrator.registerSystem(mapGenerationSystem)
  new CanvasAdapter(canvas, viewModel)
  new BrowserAdapter(eventOrchestrator).start()
}
