import { computed, type ReadonlySignal } from '../../game-module/core/signal'
import type { HtmlModel } from '../model/model'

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
  model: ReadonlySignal<HtmlModel>,
): ReadonlySignal<HtmlViewModel> {
  return computed([model], () => {
    const htmlModel = model.get()

    return {
      bottomPanel: {
        key: 'bottomPanel',
        tag: 'section',
        className: 'build-panel',
        attributes: {
          'aria-label': 'Панель построек',
        },
      },
      buildingList: htmlModel.buildings.map((building) => ({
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
