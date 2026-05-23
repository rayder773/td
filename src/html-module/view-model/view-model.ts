import { computed, type ReadonlySignal } from '../../core/signal'
import type { World } from '../../core/world'
import type { HtmlComponentMap } from '../world/components'

export type HtmlEventDeclaration = {
  type: 'building.selected'
  payload: {
    id: string
    name: string
  }
}

export type HtmlElementViewModel = {
  key: string
  tag: keyof HTMLElementTagNameMap
  text?: string
  className?: string
  attributes?: Record<string, string>
  events?: Partial<Record<'click', HtmlEventDeclaration>>
}

export type HtmlViewModelValue =
  | HtmlElementViewModel
  | HtmlElementViewModel[]

export type HtmlViewModel = Record<string, HtmlViewModelValue>

export function createHtmlViewModel(
  world: World<HtmlComponentMap>,
): ReadonlySignal<HtmlViewModel> {
  return computed([world.version], () => {
    const buildings = world.queryComponents('building').map(({ components }) => {
      const [building] = components

      return building
    })

    return {
      bottomPanel: {
        key: 'bottomPanel',
        tag: 'section',
        className: 'build-panel',
        attributes: {
          'aria-label': 'Панель построек',
        },
      },
      buildingList: buildings.map((building) => ({
        key: `building:${building.id}`,
        tag: 'button',
        text: building.name,
        className: 'build-panel__item',
        attributes: {
          type: 'button',
        },
        events: {
          click: {
            type: 'building.selected',
            payload: {
              id: building.id,
              name: building.name,
            },
          },
        },
      })),
    }
  })
}
