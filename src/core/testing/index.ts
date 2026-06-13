import type {
  BlockChild,
  BlockNode,
  ButtonNode,
  DomPrimitive,
  DomValue,
  RepeatNode,
  WindowEventDescriptor,
  WindowEventMap,
} from '../dom'
import type {
  DrawEventContext,
  DrawEventName,
  DrawLayerNode,
  DrawNode,
  DrawPoint,
} from '../draw-dsl'

type Role = 'button'

type RoleQuery = {
  name?: string
}

type EventOptions = {
  preventDefault?: () => void
}

type PointerEventOptions = EventOptions & DrawPoint

export function htmlView(root: BlockNode) {
  return {
    getByRole(role: Role, query: RoleQuery = {}): ButtonDriver {
      const matches = getButtons(root).filter((button) => {
        return query.name === undefined || toText(resolveValue(button.label)) === query.name
      })

      if (matches.length !== 1) {
        throw new Error(
          `Expected exactly one ${formatRoleQuery(role, query)}, found ${matches.length}`,
        )
      }

      return createButtonDriver(matches[0])
    },
    getAllByRole(role: Role, query: RoleQuery = {}): ButtonDriver[] {
      assertSupportedRole(role)
      return getButtons(root)
        .filter((button) => {
          return query.name === undefined || toText(resolveValue(button.label)) === query.name
        })
        .map(createButtonDriver)
    },
    keyDown(event: Omit<WindowEventMap['keydown'], 'preventDefault'> & EventOptions): void {
      dispatchWindowEvent(root, 'keydown', {
        key: event.key,
        preventDefault: event.preventDefault ?? noop,
      })
    },
  }
}

export function drawView(root: DrawLayerNode) {
  return {
    click(event: PointerEventOptions): void {
      dispatchDrawEvent(root, 'click', event)
    },
    pointerMove(event: PointerEventOptions): void {
      dispatchDrawEvent(root, 'pointermove', event)
    },
    pointerLeave(event: PointerEventOptions): void {
      dispatchDrawEvent(root, 'pointerleave', event)
    },
    contextMenu(event: PointerEventOptions): void {
      dispatchDrawEvent(root, 'contextmenu', event)
    },
    getAllByType<TType extends DrawNode['type']>(
      type: TType,
    ): Array<Extract<DrawNode, { type: TType }>> {
      return getDrawNodes(root.children).filter(
        (node): node is Extract<DrawNode, { type: TType }> => node.type === type,
      )
    },
  }
}

type ButtonDriver = {
  click(): void
  isSelected(): boolean
  name(): string
}

function createButtonDriver(node: ButtonNode): ButtonDriver {
  return {
    click(): void {
      const listeners = node.events.filter((event) => event.event === 'click')
      assertSingleListener(
        listeners.length,
        `click listener for button "${toText(resolveValue(node.label))}"`,
      )
      listeners[0]?.handler({ preventDefault: noop })
    },
    isSelected(): boolean {
      return node.selected === undefined ? false : resolveValue(node.selected)
    },
    name(): string {
      return toText(resolveValue(node.label))
    },
  }
}

function getButtons(root: BlockNode): ButtonNode[] {
  return getBlockChildren(root).filter((child): child is ButtonNode => child.type === 'button')
}

function getBlockChildren(root: BlockNode): BlockChild[] {
  const children: BlockChild[] = []

  for (const child of root.children) {
    children.push(child)

    if (child.type === 'block') {
      children.push(...getBlockChildren(child))
    } else if (child.type === 'repeat') {
      for (const block of renderRepeat(child)) {
        children.push(block, ...getBlockChildren(block))
      }
    }
  }

  return children
}

function renderRepeat(node: RepeatNode): BlockNode[] {
  return Array.from(resolveValue(node.items), (item, index) => node.renderItem(item, index))
}

function dispatchWindowEvent<K extends keyof WindowEventMap>(
  root: BlockNode,
  eventName: K,
  event: WindowEventMap[K],
): void {
  const listeners = getWindowEvents(root).filter((descriptor) => descriptor.event === eventName)
  assertSingleListener(listeners.length, `window ${eventName} listener`)
  listeners[0]?.handler(event)
}

function getWindowEvents(root: BlockNode): WindowEventDescriptor[] {
  const events = [...root.windowEvents]

  for (const child of root.children) {
    if (child.type !== 'canvasMount') {
      events.push(...child.windowEvents)
    }

    if (child.type === 'block') {
      events.push(...getWindowEvents(child))
    } else if (child.type === 'repeat') {
      for (const block of renderRepeat(child)) {
        events.push(...getWindowEvents(block))
      }
    }
  }

  return events
}

function dispatchDrawEvent(
  root: DrawLayerNode,
  eventName: DrawEventName,
  event: PointerEventOptions,
): void {
  const listeners = root.events.filter((descriptor) => descriptor.event === eventName)
  assertSingleListener(listeners.length, `${eventName} listener for draw layer "${root.key}"`)
  const context: DrawEventContext = {
    key: root.key,
    ...(root.data === undefined ? {} : { data: root.data }),
    point: { x: event.x, y: event.y },
    preventDefault: event.preventDefault ?? noop,
  }

  listeners[0]?.handler(context)
}

function getDrawNodes(nodes: readonly DrawNode[]): DrawNode[] {
  return nodes.flatMap((node) => {
    if (node.type === 'layer' || node.type === 'group') {
      return [node, ...getDrawNodes(node.children)]
    }

    return [node]
  })
}

function assertSingleListener(count: number, description: string): void {
  if (count !== 1) {
    throw new Error(`Expected exactly one ${description}, found ${count}`)
  }
}

function resolveValue<T>(value: DomValue<T>): T {
  return isReactiveValue(value) ? value.value : value
}

function isReactiveValue<T>(value: DomValue<T>): value is Readonly<{ value: T }> {
  return typeof value === 'object' && value !== null && 'value' in value
}

function toText(value: DomPrimitive): string {
  return String(value)
}

function formatRoleQuery(role: Role, query: RoleQuery): string {
  return query.name === undefined ? `role "${role}"` : `role "${role}" with name "${query.name}"`
}

function assertSupportedRole(role: Role): void {
  if (role !== 'button') {
    throw new Error(`Unsupported role "${String(role)}"`)
  }
}

function noop(): void {}
