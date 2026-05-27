import { computed, type ReadonlySignal } from '../../../core/signal'
import {
  element,
  HtmlEventRegistry,
  reconcile,
  type HtmlDslNode,
} from '../../../core/html-dsl'
import type {
  HtmlSlotContribution,
  HtmlSlotName,
  HtmlSurfaceViewModel,
  HtmlViewModel,
} from './types'

const slotKeys: Record<HtmlSlotName, string> = {
  hud: 'hudSlot',
  leftPanel: 'leftPanelSlot',
  rightPanel: 'rightPanelSlot',
  bottomPanel: 'bottomPanelSlot',
}

const shellViewModel: HtmlViewModel = {
  appShellHtml: {
    key: 'appShellHtml',
    tag: 'div',
    className: 'app-shell-html',
  },
  hudSlot: {
    key: 'hudSlot',
    tag: 'div',
    className: 'html-slot html-slot--hud',
  },
  leftPanelSlot: {
    key: 'leftPanelSlot',
    tag: 'aside',
    className: 'html-slot html-slot--left-panel',
  },
  rightPanelSlot: {
    key: 'rightPanelSlot',
    tag: 'aside',
    className: 'html-slot html-slot--right-panel',
  },
  bottomPanelSlot: {
    key: 'bottomPanelSlot',
    tag: 'div',
    className: 'html-slot html-slot--bottom-panel',
  },
}

export class HtmlSurface {
  readonly element: HTMLDivElement
  readonly eventRegistry = new HtmlEventRegistry()

  constructor(surfaceModel: ReadonlySignal<HtmlSurfaceViewModel>) {
    this.element = document.createElement('div')
    this.element.className = 'html-surface'

    surfaceModel.subscribe((value) => {
      reconcile(
        this.element,
        value.layout,
        value.viewModel,
        this.eventRegistry,
      )
    })
  }
}

export function createHtmlViewModel(
  contributionSignals: ReadonlySignal<HtmlSlotContribution[]>[],
): ReadonlySignal<HtmlSurfaceViewModel> {
  return computed(contributionSignals, () => {
    const slotNodes: Record<HtmlSlotName, HtmlDslNode[]> = {
      hud: [],
      leftPanel: [],
      rightPanel: [],
      bottomPanel: [],
    }
    const viewModel: HtmlViewModel = { ...shellViewModel }

    for (const contribution of contributionSignals.flatMap((signal) =>
      signal.get(),
    )) {
      Object.assign(viewModel, contribution.viewModel)
      slotNodes[contribution.slot].push(...contribution.nodes)
    }

    return {
      layout: [
        element('appShellHtml', [
          element(slotKeys.hud, slotNodes.hud),
          element(slotKeys.leftPanel, slotNodes.leftPanel),
          element(slotKeys.rightPanel, slotNodes.rightPanel),
          element(slotKeys.bottomPanel, slotNodes.bottomPanel),
        ]),
      ],
      viewModel,
    }
  })
}
