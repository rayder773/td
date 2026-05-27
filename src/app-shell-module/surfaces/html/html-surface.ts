import { computed, type ReadonlySignal } from '../../../core/signal'
import {
  element,
  HtmlEventRegistry,
  list,
  reconcile,
  type HtmlDslNode,
} from '../../../core/html-dsl'
import type {
  HtmlElementViewModel,
  HtmlSlotContribution,
  HtmlViewModel,
} from './types'

const appShellHtml = element('appShellHtml', [
  element('hudSlot', [list('hud')]),
  element('leftPanelSlot', [list('leftPanel')]),
  element('rightPanelSlot', [list('rightPanel')]),
  element('bottomPanelSlot', [list('bottomPanel')]),
])

const layout = [appShellHtml]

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
  hud: [],
  leftPanel: [],
  rightPanel: [],
  bottomPanel: [],
}

export class HtmlSurface {
  readonly element: HTMLDivElement
  readonly eventRegistry = new HtmlEventRegistry()

  constructor(viewModel: ReadonlySignal<HtmlViewModel>) {
    this.element = document.createElement('div')
    this.element.className = 'html-surface'

    viewModel.subscribe((value) => {
      reconcile(this.element, layout, value, this.eventRegistry)
    })
  }
}

export function createHtmlViewModel(
  contributionSignals: ReadonlySignal<HtmlSlotContribution[]>[],
): ReadonlySignal<HtmlViewModel> {
  return computed(contributionSignals, () => {
    const viewModel: HtmlViewModel = {
      ...shellViewModel,
      hud: [],
      leftPanel: [],
      rightPanel: [],
      bottomPanel: [],
    }

    for (const contribution of contributionSignals.flatMap((signal) =>
      signal.get(),
    )) {
      Object.assign(viewModel, contribution.viewModel)

      const slotElements = viewModel[contribution.slot]

      if (!Array.isArray(slotElements)) {
        throw new Error(`HTML slot "${contribution.slot}" must be a list`)
      }

      slotElements.push(
        ...resolveSlotElements(contribution.nodes, contribution.viewModel),
      )
    }

    return viewModel
  })
}

function resolveSlotElements(
  nodes: HtmlDslNode[],
  viewModel: HtmlViewModel,
): HtmlElementViewModel[] {
  return nodes.flatMap((node) => {
    const value = viewModel[node.key]

    if (value === undefined) {
      throw new Error(`HTML contribution node "${node.key}" is missing`)
    }

    if (node.type === 'list') {
      if (!Array.isArray(value)) {
        throw new Error(`HTML contribution list "${node.key}" must be a list`)
      }

      return value
    }

    if (Array.isArray(value)) {
      throw new Error(`HTML contribution element "${node.key}" must be an element`)
    }

    return [value]
  })
}
