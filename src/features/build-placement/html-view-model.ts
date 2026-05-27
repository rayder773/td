import type {
  HtmlElementViewModel,
  HtmlSlotContribution,
  HtmlViewModel,
} from '../../app-shell-module/surfaces/html/types'
import { buildings } from '../../Definitions'
import { element } from '../../core/html-dsl'
import { computed, type ReadonlySignal } from '../../core/signal'
import type { BuildPlacementStateSnapshot } from './state'

export function createBuildPlacementHtmlSlots(
  state: ReadonlySignal<BuildPlacementStateSnapshot>,
): ReadonlySignal<HtmlSlotContribution[]> {
  return computed([state], () => {
    const snapshot = state.get()
    const items: HtmlElementViewModel[] = Object.values(buildings).map(
      (building) => ({
        key: `build-placement:building:${building.key}`,
        tag: 'button',
        text: building.name,
        className:
          snapshot.selectedDefinitionId === building.key
            ? 'build-panel__item build-panel__item--selected'
            : 'build-panel__item',
        attributes: {
          type: 'button',
        },
        events: {
          click: {
            type: 'buildPlacement.buildingToggled',
            payload: { definitionId: building.key },
          },
        },
      }),
    )
    const viewModel: HtmlViewModel = Object.fromEntries(
      items.map((item) => [item.key, item]),
    )

    return [
      {
        slot: 'bottomPanel',
        nodes: items.map((item) => element(item.key)),
        viewModel,
      },
    ]
  })
}
