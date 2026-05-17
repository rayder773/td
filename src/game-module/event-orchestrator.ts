import type { GameEvent, MapGenerationSystem } from './systems/map-generation-system'

export class EventOrchestrator {
  private readonly systems: MapGenerationSystem[] = []

  registerSystem(system: MapGenerationSystem): void {
    this.systems.push(system)
  }

  dispatch(event: GameEvent): void {
    for (const system of this.systems) {
      system.handle(event)
    }
  }
}
