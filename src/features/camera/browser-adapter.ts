import type { EventOrchestrator } from '../../core/event-orchestrator'
import type { CameraEventPayloads } from './events'

export class CameraBrowserAdapter {
  private readonly events: EventOrchestrator<CameraEventPayloads>
  private pendingDeltaX = 0
  private pendingDeltaY = 0
  private animationFrameId: number | null = null

  constructor(events: EventOrchestrator<CameraEventPayloads>) {
    this.events = events
  }

  start(): void {
    this.events.dispatch('camera.viewportResized', {
      width: window.innerWidth,
      height: window.innerHeight,
    })

    window.addEventListener('wheel', this.handleWheel, { passive: false })
    window.addEventListener('resize', this.handleResize)
  }

  stop(): void {
    window.removeEventListener('wheel', this.handleWheel)
    window.removeEventListener('resize', this.handleResize)

    if (this.animationFrameId !== null) {
      window.cancelAnimationFrame(this.animationFrameId)
      this.animationFrameId = null
    }

    this.pendingDeltaX = 0
    this.pendingDeltaY = 0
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

      this.events.dispatch('camera.panned', {
        deltaX,
        deltaY,
      })
    })
  }

  private readonly handleResize = (): void => {
    this.events.dispatch('camera.viewportResized', {
      width: window.innerWidth,
      height: window.innerHeight,
    })
  }
}
