import type { EventOrchestrator } from '../event-orchestrator'

export class BrowserAdapter {
  private readonly eventOrchestrator: EventOrchestrator

  constructor(eventOrchestrator: EventOrchestrator) {
    this.eventOrchestrator = eventOrchestrator
  }

  start(): void {
    this.eventOrchestrator.dispatch('app.started', {
      width: window.innerWidth,
      height: window.innerHeight,
      seed: `${Date.now()}-${Math.round(Math.random() * 1_000_000)}`,
    })
  }
}
