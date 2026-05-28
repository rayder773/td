import type { HtmlEventRegistry } from '../../core/html-dsl'
import type { EventType } from '../../core/event-orchestrator'
import type { EventOrchestrator } from '../../core/event-orchestrator'
import type { BuildPlacementEventPayloads } from './events'

export function connectBuildPlacementHtmlEvents(
  element: HTMLElement,
  eventRegistry: HtmlEventRegistry,
  events: EventOrchestrator<BuildPlacementEventPayloads>,
): () => void {
  const handleClick = (event: MouseEvent): void => {
    const declaration = getHtmlEventDeclaration(eventRegistry, event, 'click')

    if (declaration === undefined) {
      return
    }

    const type = declaration.type as EventType<BuildPlacementEventPayloads>

    events.dispatch(
      type,
      declaration.payload as BuildPlacementEventPayloads[typeof type],
    )
  }

  element.addEventListener('click', handleClick)

  return () => {
    element.removeEventListener('click', handleClick)
  }
}

function getHtmlEventDeclaration(
  eventRegistry: HtmlEventRegistry,
  event: MouseEvent,
  eventName: 'click',
) {
  const target = event.target

  if (!(target instanceof HTMLElement)) {
    return undefined
  }

  const element = target.closest<HTMLElement>('[data-event-click]')
  const elementKey = element?.dataset.htmlElementKey

  if (elementKey === undefined) {
    return undefined
  }

  return eventRegistry.getEvent(elementKey, eventName)
}
