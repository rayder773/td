import { Signal, type ReadonlySignal } from '../core/signal'
import type { ComponentMap, ComponentType, EntityId } from './types'

type ComponentStore = {
  [Type in ComponentType]: Map<EntityId, ComponentMap[Type]>
}

type QueryResult<Types extends readonly ComponentType[]> = {
  entity: EntityId
  components: {
    [Index in keyof Types]: Types[Index] extends ComponentType
      ? ComponentMap[Types[Index]]
      : never
  }
}

export class World {
  private nextEntityId = 1
  private batchDepth = 0
  private hasChangesInBatch = false
  private readonly entities = new Set<EntityId>()
  private readonly components: ComponentStore = {
    mapConfig: new Map(),
    position: new Map(),
    tile: new Map(),
  }

  private readonly versionSignal = new Signal(0)
  readonly version: ReadonlySignal<number> = this.versionSignal

  createEntity(): EntityId {
    const entity = this.nextEntityId
    this.nextEntityId += 1
    this.entities.add(entity)
    this.markChanged()
    return entity
  }

  batch(runUpdates: () => void): void {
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

  removeEntity(entity: EntityId): void {
    if (!this.entities.delete(entity)) {
      return
    }

    for (const store of Object.values(this.components)) {
      store.delete(entity)
    }

    this.markChanged()
  }

  addComponent<Type extends ComponentType>(
    entity: EntityId,
    type: Type,
    component: ComponentMap[Type],
  ): void {
    if (!this.entities.has(entity)) {
      throw new Error(`Cannot add component to unknown entity ${entity}`)
    }

    this.components[type].set(entity, component)
    this.markChanged()
  }

  getComponent<Type extends ComponentType>(
    entity: EntityId,
    type: Type,
  ): ComponentMap[Type] | undefined {
    return this.components[type].get(entity)
  }

  queryComponents<Types extends readonly ComponentType[]>(
    ...types: Types
  ): QueryResult<Types>[] {
    const [firstType] = types

    if (firstType === undefined) {
      return []
    }

    const matches: QueryResult<Types>[] = []

    for (const entity of this.components[firstType].keys()) {
      const components = types.map((type) => this.components[type].get(entity))

      if (components.every((component) => component !== undefined)) {
        matches.push({
          entity,
          components: components as QueryResult<Types>['components'],
        })
      }
    }

    return matches
  }

  private markChanged(): void {
    if (this.batchDepth > 0) {
      this.hasChangesInBatch = true
      return
    }

    this.versionSignal.update((version) => version + 1)
  }
}
