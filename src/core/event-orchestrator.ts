export type EventType<EventPayloads extends object> =
  keyof EventPayloads & string

export type EventListener<
  EventPayloads extends object,
  Type extends EventType<EventPayloads>,
> = (payload: EventPayloads[Type]) => void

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
  ): () => void {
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
