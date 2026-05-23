import type {
  ComponentSchema,
  ComponentType,
  EntityId,
} from './types'

export type EntityComponentPatch<Components extends ComponentSchema> = Partial<{
  [Type in ComponentType<Components>]: Components[Type]
}>

export type WorldPatch<Components extends ComponentSchema> = {
  createEntities?: EntityComponentPatch<Components>[]
  updateComponents?: {
    entity: EntityId
    components: EntityComponentPatch<Components>
  }[]
  updateSingletonComponents?: EntityComponentPatch<Components>
  removeEntities?: EntityId[]
}
