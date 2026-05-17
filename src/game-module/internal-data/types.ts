export type EntityId = number

export type ComponentSchema = Record<string, unknown>

export type ComponentType<Components extends ComponentSchema> =
  keyof Components & string

export type ComponentStore<Components extends ComponentSchema> = {
  [Type in ComponentType<Components>]: Map<EntityId, Components[Type]>
}

export type QueryResult<
  Components extends ComponentSchema,
  Types extends readonly ComponentType<Components>[],
> = {
  entity: EntityId
  components: {
    [Index in keyof Types]: Types[Index] extends ComponentType<Components>
      ? Components[Types[Index]]
      : never
  }
}
