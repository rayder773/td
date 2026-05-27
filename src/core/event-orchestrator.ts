export type EventType<EventPayloads extends object> =
  keyof EventPayloads & string

export type EventListener<
  EventPayloads extends object,
  Type extends EventType<EventPayloads>,
> = (payload: EventPayloads[Type]) => void

export type EventListenerMap<EventPayloads extends object> = Partial<{
  [Type in EventType<EventPayloads>]: EventListener<EventPayloads, Type>
}>

export class EventOrchestrator<EventPayloads extends object> {
  private readonly listeners = new Map<
    EventType<EventPayloads>,
    Set<EventListener<EventPayloads, EventType<EventPayloads>>>
  >()

  subscribe<Type extends EventType<EventPayloads>>(
    type: Type,
    listener: EventListener<EventPayloads, Type>,
  ): () => void {
    return this.register(type, listener)
  }

  register<Type extends EventType<EventPayloads>>(
    type: Type,
    listener: EventListener<EventPayloads, Type>,
  ): () => void

  register(listeners: EventListenerMap<EventPayloads>): () => void

  register<Type extends EventType<EventPayloads>>(
    typeOrListeners: Type | EventListenerMap<EventPayloads>,
    listener?: EventListener<EventPayloads, Type>,
  ): () => void {
    if (typeof typeOrListeners !== 'string') {
      const unregisterAll = Object.entries(typeOrListeners).map(
        ([type, entry]) => {
          if (entry === undefined) {
            return () => {}
          }

          return this.register(
            type as Type,
            entry as EventListener<EventPayloads, Type>,
          )
        },
      )

      return () => {
        for (const unregister of unregisterAll) {
          unregister()
        }
      }
    }

    const type = typeOrListeners
    const listeners = this.listeners.get(type) ?? new Set()

    listeners.add(listener as EventListener<EventPayloads, EventType<EventPayloads>>)
    this.listeners.set(type, listeners)

    return () => {
      listeners.delete(
        listener as EventListener<EventPayloads, EventType<EventPayloads>>,
      )
    }
  }

  dispatch<Type extends EventType<EventPayloads>>(
    type: Type,
    payload: EventPayloads[Type],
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
