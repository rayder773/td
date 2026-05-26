import { computed, type ReadonlySignal } from '../../core/signal'
import type { World } from '../../core/world'
import type { HtmlViewModel } from '../../core/html-dsl/dsl'
import type { HtmlComponentMap } from '../world/components'

export type {
  HtmlElementViewModel,
  HtmlEventDeclaration,
  HtmlViewModel,
  HtmlViewModelValue,
} from '../../core/html-dsl/dsl'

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
