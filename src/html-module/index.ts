import { BrowserAdapter } from './adapters/browser-adapter'
import { HtmlAdapter } from './adapters/html-adapter'
import { EventOrchestrator } from '../core/event-orchestrator'
import { World } from '../core/world'
import type { HtmlEventPayloads } from './events'
import { createHtmlViewModel } from './view-model/view-model'
import {
  buildingComponents,
  createHtmlComponentStores,
  type HtmlComponentMap,
} from './world/components'
import './styles.css'

export type HtmlModule = {
  element: HTMLElement
  eventOrchestrator: EventOrchestrator<HtmlEventPayloads>
}

export function createHtmlModule(): HtmlModule {
  const element = document.createElement('div')
  element.className = 'html-module'

  const world = createHtmlWorld()
  const viewModel = createHtmlViewModel(world)
  const eventOrchestrator = new EventOrchestrator<HtmlEventPayloads>()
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

function createHtmlWorld(): World<HtmlComponentMap> {
  const world = new World<HtmlComponentMap>(createHtmlComponentStores())

  world.applyPatch({
    createEntities: buildingComponents.map((building) => ({ building })),
  })

  return world
}
