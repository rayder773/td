import type { EventOrchestrator } from '../../core/event-orchestrator'
import type { BuildPlacementEventPayloads } from './events'

export class BuildPlacementBrowserAdapter {
  private readonly target: HTMLElement
  private readonly events: EventOrchestrator<BuildPlacementEventPayloads>

  constructor(
    target: HTMLElement,
    events: EventOrchestrator<BuildPlacementEventPayloads>,
  ) {
    this.target = target
    this.events = events
  }

  start(): void {
    this.target.addEventListener('pointermove', this.handlePointerMove)
    this.target.addEventListener('click', this.handleClick)
    this.target.addEventListener('contextmenu', this.handleContextMenu)
    window.addEventListener('keydown', this.handleKeyDown)
  }

  stop(): void {
    this.target.removeEventListener('pointermove', this.handlePointerMove)
    this.target.removeEventListener('click', this.handleClick)
    this.target.removeEventListener('contextmenu', this.handleContextMenu)
    window.removeEventListener('keydown', this.handleKeyDown)
  }

  private readonly handlePointerMove = (event: PointerEvent): void => {
    this.events.dispatch('buildPlacement.pointerMoved', {
      x: event.clientX,
      y: event.clientY,
    })
  }

  private readonly handleClick = (event: MouseEvent): void => {
    this.events.dispatch('buildPlacement.placeRequested', {
      x: event.clientX,
      y: event.clientY,
    })
  }

  private readonly handleContextMenu = (event: MouseEvent): void => {
    event.preventDefault()
    this.events.dispatch('buildPlacement.cancelRequested', {
      reason: 'right-click',
    })
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      this.events.dispatch('buildPlacement.cancelRequested', {
        reason: 'escape',
      })
    }
  }
}
