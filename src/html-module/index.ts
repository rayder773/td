import { BrowserAdapter } from './adapters/browser-adapter'
import { HtmlAdapter } from './adapters/html-adapter'
import { EventOrchestrator } from './event-orchestrator'
import { createHtmlModel, createHtmlWorld } from './model/model'
import { createHtmlViewModel } from './view-model/view-model'
import './styles.css'

export type HtmlModule = {
  element: HTMLElement
  eventOrchestrator: EventOrchestrator
}

export function createHtmlModule(): HtmlModule {
  const element = document.createElement('div')
  element.className = 'html-module'

  const world = createHtmlWorld()
  const model = createHtmlModel(world)
  const viewModel = createHtmlViewModel(model)
  const eventOrchestrator = new EventOrchestrator()
  const htmlAdapter = new HtmlAdapter(element, viewModel)

  new BrowserAdapter(
    element,
    htmlAdapter.eventRegistry,
    eventOrchestrator,
  ).start()

  return {
    element,
    eventOrchestrator,
  }
}
