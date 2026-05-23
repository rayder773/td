import type { ComponentStore } from '../../core/world'

export type BuildingComponent = {
  id: string
  name: string
}

export type HtmlComponentMap = {
  building: BuildingComponent
}

export const buildingComponents: BuildingComponent[] = [
  { id: 'tower', name: 'Башня' },
  { id: 'wall', name: 'Стена' },
  { id: 'barracks', name: 'Казарма' },
  { id: 'farm', name: 'Ферма' },
]

export function createHtmlComponentStores(): ComponentStore<HtmlComponentMap> {
  return {
    building: new Map(),
  }
}
