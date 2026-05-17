import { Signal, type ReadonlySignal } from '../core/signal'
import type {
  ComponentSchema,
  ComponentStore,
  ComponentType,
  EntityId,
  QueryResult,
} from './types'
import type { EntityComponentPatch, WorldPatch } from './world-patch'

export type WorldSnapshot<Components extends ComponentSchema> = {
  version: number
  entities: EntityId[]
  components: {
    [Type in ComponentType<Components>]: {
      entity: EntityId
      value: Components[Type]
    }[]
  }
}

export class World<Components extends ComponentSchema> {
  private nextEntityId = 1
  private batchDepth = 0
  private hasChangesInBatch = false
  private readonly entities = new Set<EntityId>()
  private readonly components: ComponentStore<Components>

  private readonly versionSignal = new Signal(0)
  readonly version: ReadonlySignal<number> = this.versionSignal

  constructor(components: ComponentStore<Components>) {
    this.components = components
  }

  createEntity(): EntityId {
    const entity = this.nextEntityId
    this.nextEntityId += 1
    this.entities.add(entity)
    this.markChanged()
    return entity
  }

  applyPatch(patch: WorldPatch<Components>): void {
    this.batch(() => {
      for (const entity of patch.removeEntities ?? []) {
        this.removeEntity(entity)
      }

      for (const update of patch.updateComponents ?? []) {
        this.applyComponents(update.entity, update.components)
      }

      if (patch.updateSingletonComponents !== undefined) {
        this.applySingletonComponents(patch.updateSingletonComponents)
      }

      for (const components of patch.createEntities ?? []) {
        const entity = this.createEntity()
        this.applyComponents(entity, components)
      }
    })
  }

  removeEntity(entity: EntityId): void {
    if (!this.entities.delete(entity)) {
      return
    }

    for (const store of Object.values(this.components)) {
      store.delete(entity)
    }

    this.markChanged()
  }

  addComponent<Type extends ComponentType<Components>>(
    entity: EntityId,
    type: Type,
    component: Components[Type],
  ): void {
    if (!this.entities.has(entity)) {
      throw new Error(`Cannot add component to unknown entity ${entity}`)
    }

    this.components[type].set(entity, component)
    this.markChanged()
  }

  getComponent<Type extends ComponentType<Components>>(
    entity: EntityId,
    type: Type,
  ): Components[Type] | undefined {
    return this.components[type].get(entity)
  }

  queryComponents<Types extends readonly ComponentType<Components>[]>(
    ...types: Types
  ): QueryResult<Components, Types>[] {
    const [firstType] = types

    if (firstType === undefined) {
      return []
    }

    const matches: QueryResult<Components, Types>[] = []

    for (const entity of this.components[firstType].keys()) {
      const components = types.map((type) => this.components[type].get(entity))

      if (components.every((component) => component !== undefined)) {
        matches.push({
          entity,
          components: components as QueryResult<Components, Types>['components'],
        })
      }
    }

    return matches
  }

  queryOneComponent<Types extends readonly ComponentType<Components>[]>(
    ...types: Types
  ): QueryResult<Components, Types> | undefined {
    const matches = this.queryComponents(...types)

    if (matches.length > 1) {
      throw new Error(
        `Expected one entity with components "${types.join(', ')}", found ${
          matches.length
        }`,
      )
    }

    return matches[0]
  }

  snapshot(): WorldSnapshot<Components> {
    const components = {} as WorldSnapshot<Components>['components']

    for (const type of Object.keys(this.components) as ComponentType<Components>[]) {
      components[type] = [...this.components[type]].map(([entity, value]) => ({
        entity,
        value,
      })) as WorldSnapshot<Components>['components'][typeof type]
    }

    return {
      version: this.versionSignal.get(),
      entities: [...this.entities],
      components,
    }
  }

  private batch(runUpdates: () => void): void {
    this.batchDepth += 1

    try {
      runUpdates()
    } finally {
      this.batchDepth -= 1

      if (this.batchDepth === 0 && this.hasChangesInBatch) {
        this.hasChangesInBatch = false
        this.versionSignal.update((version) => version + 1)
      }
    }
  }

  private markChanged(): void {
    if (this.batchDepth > 0) {
      this.hasChangesInBatch = true
      return
    }

    this.versionSignal.update((version) => version + 1)
  }

  private applyComponents(
    entity: EntityId,
    components: EntityComponentPatch<Components>,
  ): void {
    for (const type of Object.keys(components) as ComponentType<Components>[]) {
      const component = components[type]

      if (component !== undefined) {
        this.addComponent(entity, type, component)
      }
    }
  }

  private applySingletonComponents(
    components: EntityComponentPatch<Components>,
  ): void {
    for (const type of Object.keys(components) as ComponentType<Components>[]) {
      const component = components[type]

      if (component === undefined) {
        continue
      }

      const entity = this.queryOneComponent(type)?.entity

      if (entity === undefined) {
        throw new Error(`Cannot update missing singleton component "${type}"`)
      }

      this.addComponent(entity, type, component)
    }
  }
}
