import type { ReadonlySignal } from '../../game-module/core/signal'
import { element, list } from '../dsl/dsl'
import { HtmlEventRegistry } from '../dsl/event-registry'
import { reconcile } from '../dsl/reconcile'
import type { HtmlViewModel } from '../view-model/view-model'

const layout = [element('bottomPanel', [list('buildingList')])]

export class HtmlAdapter {
  readonly eventRegistry = new HtmlEventRegistry()
  private readonly root: HTMLElement

  constructor(
    root: HTMLElement,
    viewModel: ReadonlySignal<HtmlViewModel>,
  ) {
    this.root = root

    viewModel.subscribe((value) => {
      reconcile(this.root, layout, value, this.eventRegistry)
    })
  }
}
