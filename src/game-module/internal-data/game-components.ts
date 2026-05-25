import type { ComponentStore } from '../../core/world'

export type GameComponentMap = Record<never, never>

export function createGameComponentStores(): ComponentStore<GameComponentMap> {
  return {}
}
