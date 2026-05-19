import type { ReadonlySignal } from './core/signal'
import type { GameComponentMap } from './internal-data/game-components'
import type { World } from './internal-data/world'
import type { WorldPatch } from './internal-data/world-patch'
import type { GameModel } from './model/model'
import type {
  AppStartedPayload,
  CameraPannedPayload,
  ChunksRequestedPayload,
} from './systems/map-generation-system'

export type GameEventPayloads = {
  'app.started': AppStartedPayload
  'building.selected': {
    id: string
    name: string
  }
  'camera.panned': CameraPannedPayload
  'chunks.requested': ChunksRequestedPayload
}

export type GameEventType = keyof GameEventPayloads

export type GameSystem<Type extends GameEventType> = (
  model: GameModel,
  payload: GameEventPayloads[Type],
) => WorldPatch<GameComponentMap>

export class EventOrchestrator {
  private readonly world: World<GameComponentMap>
  private readonly model: ReadonlySignal<GameModel>
  private readonly systems = new Map<GameEventType, GameSystem<GameEventType>>()

  constructor(
    world: World<GameComponentMap>,
    model: ReadonlySignal<GameModel>,
  ) {
    this.world = world
    this.model = model
  }

  registerSystem<Type extends GameEventType>(
    type: Type,
    system: GameSystem<Type>,
  ): void {
    this.systems.set(type, system as GameSystem<GameEventType>)
  }

  dispatch<Type extends GameEventType>(
    type: Type,
    payload: GameEventPayloads[Type],
  ): void {
    const system = this.systems.get(type)

    if (system === undefined) {
      return
    }

    const patch = system(this.model.get(), payload)
    this.world.applyPatch(patch)
  }
}
