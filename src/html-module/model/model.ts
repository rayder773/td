import { computed, Signal, type ReadonlySignal } from '../../game-module/core/signal'

export type BuildingComponent = {
  id: string
  name: string
}

export type HtmlComponentMap = {
  building: BuildingComponent
}

export type HtmlModel = {
  buildings: BuildingComponent[]
}

type EntityId = string

type ComponentStore = {
  [Type in keyof HtmlComponentMap]: Map<EntityId, HtmlComponentMap[Type]>
}

export class HtmlWorld {
  readonly version = new Signal(0)
  private readonly components: ComponentStore = {
    building: new Map(),
  }

  createEntity(components: Partial<HtmlComponentMap>): void {
    const entityId = crypto.randomUUID()

    for (const [type, component] of Object.entries(components)) {
      this.components[type as keyof HtmlComponentMap].set(
        entityId,
        component as HtmlComponentMap[keyof HtmlComponentMap],
      )
    }

    this.version.update((value) => value + 1)
  }

  queryComponents<Type extends keyof HtmlComponentMap>(
    type: Type,
  ): HtmlComponentMap[Type][] {
    return [...this.components[type].values()]
  }
}

export function createHtmlWorld(): HtmlWorld {
  const world = new HtmlWorld()

  for (const building of [
    { id: 'tower', name: 'Башня' },
    { id: 'wall', name: 'Стена' },
    { id: 'barracks', name: 'Казарма' },
    { id: 'farm', name: 'Ферма' },
  ]) {
    world.createEntity({ building })
  }

  return world
}

export function createHtmlModel(world: HtmlWorld): ReadonlySignal<HtmlModel> {
  return computed([world.version], () => ({
    buildings: world.queryComponents('building'),
  }))
}
