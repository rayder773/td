import type { EventOrchestrator } from '../../core/event-orchestrator'
import type { HtmlEventRegistry } from '../dsl/event-registry'
import type { HtmlEventPayloads } from '../events'

export class BrowserAdapter {
  private readonly root: HTMLElement
  private readonly eventRegistry: HtmlEventRegistry
  private readonly eventOrchestrator: EventOrchestrator<HtmlEventPayloads>

  constructor(
    root: HTMLElement,
    eventRegistry: HtmlEventRegistry,
    eventOrchestrator: EventOrchestrator<HtmlEventPayloads>,
  ) {
    this.root = root
    this.eventRegistry = eventRegistry
    this.eventOrchestrator = eventOrchestrator
  }

  start(): void {
    this.root.addEventListener('click', this.handleClick)
  }

  private readonly handleClick = (event: MouseEvent): void => {
    const target = event.target

    if (!(target instanceof HTMLElement)) {
      return
    }

    const element = target.closest<HTMLElement>('[data-event-click]')
    const elementKey = element?.dataset.htmlElementKey

    if (elementKey === undefined) {
      return
    }

    const eventDeclaration = this.eventRegistry.getEvent(elementKey, 'click')

    if (eventDeclaration === undefined) {
      return
    }

    this.eventOrchestrator.dispatch(
      eventDeclaration.type,
      eventDeclaration.payload,
    )
  }
}
