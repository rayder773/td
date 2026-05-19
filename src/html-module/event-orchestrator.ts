import type { HtmlEventDeclaration } from './view-model/view-model'

export type HtmlEventPayloads = {
  'building.selected': HtmlEventDeclaration['payload']
}

export type HtmlEventType = keyof HtmlEventPayloads
export type HtmlEventListener<Type extends HtmlEventType> = (
  payload: HtmlEventPayloads[Type],
) => void

export class EventOrchestrator {
  private readonly listeners = new Map<
    HtmlEventType,
    Set<HtmlEventListener<HtmlEventType>>
  >()

  subscribe<Type extends HtmlEventType>(
    type: Type,
    listener: HtmlEventListener<Type>,
  ): () => void {
    const listeners = this.listeners.get(type) ?? new Set()

    listeners.add(listener as HtmlEventListener<HtmlEventType>)
    this.listeners.set(type, listeners)

    return () => {
      listeners.delete(listener as HtmlEventListener<HtmlEventType>)
    }
  }

  dispatch<Type extends HtmlEventType>(
    type: Type,
    payload: HtmlEventPayloads[Type],
  ): void {
    const listeners = this.listeners.get(type)

    if (listeners === undefined) {
      return
    }

    for (const listener of listeners) {
      listener(payload)
    }
  }
}
