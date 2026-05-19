import type { HtmlElementViewModel } from '../view-model/view-model'

export class HtmlEventRegistry {
  private readonly elements = new Map<string, HtmlElementViewModel>()

  set(element: HtmlElementViewModel): void {
    this.elements.set(element.key, element)
  }

  delete(key: string): void {
    this.elements.delete(key)
  }

  getEvent(key: string, eventName: 'click') {
    return this.elements.get(key)?.events?.[eventName]
  }
}
