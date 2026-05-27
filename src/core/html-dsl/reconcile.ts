import type { HtmlElementViewModel, HtmlViewModel } from './dsl'
import type { HtmlEventRegistry } from './event-registry'
import type { HtmlDslNode } from './dsl'

export function reconcile(
  root: HTMLElement,
  layout: HtmlDslNode[],
  viewModel: HtmlViewModel,
  eventRegistry: HtmlEventRegistry,
): void {
  reconcileChildren(root, layout, viewModel, eventRegistry)
}

function reconcileChildren(
  parent: HTMLElement,
  nodes: HtmlDslNode[],
  viewModel: HtmlViewModel,
  eventRegistry: HtmlEventRegistry,
): void {
  const expectedElements = nodes.flatMap((node) =>
    resolveNodeElements(node, viewModel),
  )
  const expectedKeys = new Set(expectedElements.map((element) => element.key))

  for (const child of [...parent.children]) {
    const key = child.getAttribute('data-html-element-key')

    if (key !== null && !expectedKeys.has(key)) {
      deleteEvents(child, eventRegistry)
      eventRegistry.delete(key)
      child.remove()
    }
  }

  for (const node of nodes) {
    if (node.type === 'element') {
      const elementViewModel = resolveElement(node.key, viewModel)
      const element = reconcileElement(parent, elementViewModel, eventRegistry)

      reconcileChildren(element, node.children, viewModel, eventRegistry)
      continue
    }

    const listValue = viewModel[node.key]

    if (!Array.isArray(listValue)) {
      throw new Error(`DSL list "${node.key}" must point to an array`)
    }

    for (const item of listValue) {
      reconcileElement(parent, item, eventRegistry)
    }
  }
}

function resolveNodeElements(
  node: HtmlDslNode,
  viewModel: HtmlViewModel,
): HtmlElementViewModel[] {
  if (node.type === 'element') {
    return [resolveElement(node.key, viewModel)]
  }

  const listValue = viewModel[node.key]

  if (!Array.isArray(listValue)) {
    throw new Error(`DSL list "${node.key}" must point to an array`)
  }

  return listValue
}

function resolveElement(
  key: string,
  viewModel: HtmlViewModel,
): HtmlElementViewModel {
  const value = viewModel[key]

  if (value === undefined || Array.isArray(value)) {
    throw new Error(`DSL element "${key}" must point to an element`)
  }

  return value
}

function reconcileElement(
  parent: HTMLElement,
  viewModel: HtmlElementViewModel,
  eventRegistry: HtmlEventRegistry,
): HTMLElement {
  const selector = `[data-html-element-key="${viewModel.key}"]`
  const existingElement = parent.querySelector<HTMLElement>(selector)
  const element =
    existingElement?.parentElement === parent
      ? existingElement
      : document.createElement(viewModel.tag)

  updateElement(element, viewModel, eventRegistry)
  parent.append(element)

  return element
}

function deleteEvents(
  element: Element,
  eventRegistry: HtmlEventRegistry,
): void {
  const key = element.getAttribute('data-html-element-key')

  if (key !== null) {
    eventRegistry.delete(key)
  }

  for (const child of [...element.children]) {
    deleteEvents(child, eventRegistry)
  }
}

function updateElement(
  element: HTMLElement,
  viewModel: HtmlElementViewModel,
  eventRegistry: HtmlEventRegistry,
): void {
  element.dataset.htmlElementKey = viewModel.key

  if (viewModel.text !== undefined) {
    deleteChildEvents(element, eventRegistry)
    element.textContent = viewModel.text
  } else {
    removeDirectTextNodes(element)
  }

  element.className = viewModel.className ?? ''

  for (const attribute of [...element.attributes]) {
    if (
      attribute.name === 'class' ||
      attribute.name === 'data-html-element-key' ||
      attribute.name.startsWith('data-event-')
    ) {
      continue
    }

    if (viewModel.attributes?.[attribute.name] === undefined) {
      element.removeAttribute(attribute.name)
    }
  }

  for (const [name, value] of Object.entries(viewModel.attributes ?? {})) {
    element.setAttribute(name, value)
  }

  if (viewModel.events?.click !== undefined) {
    element.dataset.eventClick = viewModel.events.click.type
  } else {
    delete element.dataset.eventClick
  }

  eventRegistry.set(viewModel)
}

function deleteChildEvents(
  element: HTMLElement,
  eventRegistry: HtmlEventRegistry,
): void {
  for (const child of [...element.children]) {
    deleteEvents(child, eventRegistry)
  }
}

function removeDirectTextNodes(element: HTMLElement): void {
  for (const node of [...element.childNodes]) {
    if (node.nodeType === 3) {
      node.remove()
    }
  }
}
