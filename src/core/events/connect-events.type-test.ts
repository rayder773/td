import { connectEvents } from './connect-events'
import type { EventOrchestrator } from '../event-orchestrator'

type SourceEvents = {
  sourceNumber: { value: number }
  sourceText: { value: string }
}

type TargetEvents = {
  targetNumber: { nextValue: number }
  targetText: { nextValue: string }
}

declare const sourceEvents: EventOrchestrator<SourceEvents>
declare const targetEvents: EventOrchestrator<TargetEvents>

function checkEventBridgePayloadTypes(): void {
  connectEvents(sourceEvents, targetEvents, [
    {
      source: 'sourceNumber',
      target: 'targetNumber',
      map: (payload) => ({ nextValue: payload.value }),
    },
    {
      source: 'sourceText',
      target: 'targetText',
      map: (payload) => ({ nextValue: payload.value }),
    },
  ])

  connectEvents(sourceEvents, targetEvents, [
    // @ts-expect-error targetText requires a string payload.
    {
      source: 'sourceNumber',
      target: 'targetText',
      map: (payload) => ({ nextValue: payload.value }),
    },
  ])
}

void checkEventBridgePayloadTypes
