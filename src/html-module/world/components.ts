import type { ComponentStore } from '../../core/world'
import { buildings } from '../../Definitions'

export type BuildingComponent = {
  id: string
  name: string
}

export type HtmlComponentMap = {
  building: BuildingComponent
}

export const buildingComponents: BuildingComponent[] = Object.values(
  buildings,
).map((building) => ({
  id: building.key,
  name: building.name,
}))

export function createHtmlComponentStores(): ComponentStore<HtmlComponentMap> {
  return {
    building: new Map(),
  }
}
