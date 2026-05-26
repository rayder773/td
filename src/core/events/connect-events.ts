import type {
  EventListener,
  EventOrchestrator,
  EventType,
} from '../event-orchestrator'
import type { Unsubscribe } from '../signal'

export type EventBridge<
  SourceEvents extends object,
  TargetEvents extends object,
  SourceType extends EventType<SourceEvents> = EventType<SourceEvents>,
  TargetType extends EventType<TargetEvents> = EventType<TargetEvents>,
> = SourceType extends EventType<SourceEvents>
  ? TargetType extends EventType<TargetEvents>
    ? {
        source: SourceType
        target: TargetType
        map: (
          payload: SourceEvents[SourceType],
        ) => TargetEvents[TargetType]
      }
    : never
  : never

export function connectEvents<
  SourceEvents extends object,
  TargetEvents extends object,
>(
  sourceEvents: EventOrchestrator<SourceEvents>,
  targetEvents: EventOrchestrator<TargetEvents>,
  bridges: EventBridge<SourceEvents, TargetEvents>[],
): Unsubscribe {
  const unsubscribers = bridges.map((bridge) => {
    const mapPayload = bridge.map as (
      payload: SourceEvents[EventType<SourceEvents>],
    ) => TargetEvents[EventType<TargetEvents>]

    return sourceEvents.register(
      bridge.source,
      ((payload: SourceEvents[typeof bridge.source]) => {
        targetEvents.dispatch(bridge.target, mapPayload(payload))
      }) as EventListener<SourceEvents, typeof bridge.source>,
    )
  })

  return () => {
    for (const unsubscribe of unsubscribers) {
      unsubscribe()
    }
  }
}
