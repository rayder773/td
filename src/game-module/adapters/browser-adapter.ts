import type { EventOrchestrator } from '../../core/event-orchestrator'
import type { GameEventPayloads } from '../events'

export class BrowserAdapter {
  private readonly eventOrchestrator: EventOrchestrator<GameEventPayloads>
  private pendingDeltaX = 0
  private pendingDeltaY = 0
  private animationFrameId: number | null = null

  constructor(eventOrchestrator: EventOrchestrator<GameEventPayloads>) {
    this.eventOrchestrator = eventOrchestrator
  }

  start(): void {
    this.eventOrchestrator.dispatch('app.started', {
      width: window.innerWidth,
      height: window.innerHeight,
      seed: `${Date.now()}-${Math.round(Math.random() * 1_000_000)}`,
    })

    window.addEventListener('wheel', this.handleWheel, { passive: false })
  }

  private readonly handleWheel = (event: WheelEvent): void => {
    event.preventDefault()

    this.pendingDeltaX += event.deltaX
    this.pendingDeltaY += event.deltaY

    if (this.animationFrameId !== null) {
      return
    }

    this.animationFrameId = window.requestAnimationFrame(() => {
      const deltaX = this.pendingDeltaX
      const deltaY = this.pendingDeltaY

      this.pendingDeltaX = 0
      this.pendingDeltaY = 0
      this.animationFrameId = null

      if (deltaX === 0 && deltaY === 0) {
        return
      }

      this.eventOrchestrator.dispatch('camera.panned', {
        deltaX,
        deltaY,
      })
    })
  }
}
