import type { DrawCanvasNode } from './draw-dsl'

export type ReactiveValue<T> = Readonly<{ value: T }>
export type DomValue<T> = T | ReactiveValue<T>
export type DomPrimitive = string | number | boolean
export type ReactiveSource<T> = T | ReactiveValue<T> | (() => T)

export type PreventableEvent = {
  preventDefault(): void
}

export type DomEventMap = {
  click: PreventableEvent
}

export type WindowEventMap = {
  keydown: PreventableEvent & { key: string }
  resize: PreventableEvent
  wheel: PreventableEvent & { deltaX: number; deltaY: number }
}

export type DomEvent = {
  type: 'event'
  event: keyof DomEventMap
  handler: (event: DomEventMap[keyof DomEventMap]) => void
}

export type WindowEventDescriptor = {
  type: 'windowEvent'
  event: keyof WindowEventMap
  handler: (event: WindowEventMap[keyof WindowEventMap]) => void
  options?: AddEventListenerOptions
}

export type TextNode = {
  type: 'text'
  content: DomValue<DomPrimitive>
  windowEvents: WindowEventDescriptor[]
}

export type ButtonNode = {
  type: 'button'
  label: DomValue<DomPrimitive>
  selected?: DomValue<boolean>
  events: DomEvent[]
  windowEvents: WindowEventDescriptor[]
}

export type RepeatKey = string | number

export type RepeatNode<TItem = unknown> = {
  type: 'repeat'
  items: DomValue<readonly TItem[]>
  keySelector(item: TItem, index: number): RepeatKey
  renderItem(item: TItem, index: number): BlockNode
  windowEvents: WindowEventDescriptor[]
}

export type CanvasMountOptions = {
  width?: ReactiveSource<number>
  height?: ReactiveSource<number>
}

export type CanvasMountNode = {
  type: 'canvasMount'
  source: ReactiveSource<DrawCanvasNode>
  options: CanvasMountOptions
}

export type BlockChild = TextNode | ButtonNode | BlockNode | RepeatNode | CanvasMountNode

export type BlockNode = {
  type: 'block'
  className?: DomValue<string>
  children: BlockChild[]
  events: DomEvent[]
  windowEvents: WindowEventDescriptor[]
}

export type ClassNameDirective = {
  type: 'className'
  value: DomValue<string>
}

export type SelectedDirective = {
  type: 'selected'
  value: DomValue<boolean>
}

export type TitleDirective = {
  type: 'title'
  content: DomValue<DomPrimitive>
}

export type HtmlNode = {
  type: 'html'
  target: 'body'
  title?: DomValue<DomPrimitive>
  roots: BlockNode[]
  windowEvents: WindowEventDescriptor[]
}

type NodeEvent = DomEvent | WindowEventDescriptor
type BlockEntry = BlockChild | NodeEvent | ClassNameDirective
type ButtonEntry = NodeEvent | SelectedDirective

export function html(
  ...entries: Array<TitleDirective | BlockNode | WindowEventDescriptor>
): HtmlNode {
  const titleDirective = entries.find((entry): entry is TitleDirective => entry.type === 'title')

  return {
    type: 'html',
    target: 'body',
    ...(titleDirective === undefined ? {} : { title: titleDirective.content }),
    roots: entries.filter((entry): entry is BlockNode => entry.type === 'block'),
    windowEvents: entries.filter(
      (entry): entry is WindowEventDescriptor => entry.type === 'windowEvent',
    ),
  }
}

export function title(content: DomValue<DomPrimitive>): TitleDirective {
  return {
    type: 'title',
    content,
  }
}

export function block(...entries: BlockEntry[]): BlockNode {
  const classNameDirective = entries.find(
    (entry): entry is ClassNameDirective => entry.type === 'className',
  )

  return {
    type: 'block',
    ...(classNameDirective === undefined ? {} : { className: classNameDirective.value }),
    children: entries.filter(
      (entry): entry is BlockChild => !isNodeEvent(entry) && entry.type !== 'className',
    ),
    events: entries.filter((entry): entry is DomEvent => entry.type === 'event'),
    windowEvents: entries.filter(
      (entry): entry is WindowEventDescriptor => entry.type === 'windowEvent',
    ),
  }
}

export function className(value: DomValue<string>): ClassNameDirective {
  return {
    type: 'className',
    value,
  }
}

export function selected(value: DomValue<boolean>): SelectedDirective {
  return {
    type: 'selected',
    value,
  }
}

export function text(
  content: DomValue<DomPrimitive>,
  ...windowEvents: WindowEventDescriptor[]
): TextNode {
  return {
    type: 'text',
    content,
    windowEvents,
  }
}

export function button(label: DomValue<DomPrimitive>, ...entries: ButtonEntry[]): ButtonNode {
  const selectedDirective = entries.find(
    (entry): entry is SelectedDirective => entry.type === 'selected',
  )

  return {
    type: 'button',
    label,
    ...(selectedDirective === undefined ? {} : { selected: selectedDirective.value }),
    events: entries.filter((entry): entry is DomEvent => entry.type === 'event'),
    windowEvents: entries.filter(
      (event): event is WindowEventDescriptor => event.type === 'windowEvent',
    ),
  }
}

export function mountCanvas(
  source: ReactiveSource<DrawCanvasNode>,
  options: CanvasMountOptions = {},
): CanvasMountNode {
  return {
    type: 'canvasMount',
    source,
    options,
  }
}

export function on<K extends keyof DomEventMap>(
  event: K,
  handler: (event: DomEventMap[K]) => void,
): DomEvent
export function on<K extends keyof DomEventMap>(
  event: K,
  handler: (event: HTMLElementEventMap[K]) => void,
): DomEvent
export function on<K extends keyof DomEventMap>(
  event: K,
  handler: ((event: DomEventMap[K]) => void) | ((event: HTMLElementEventMap[K]) => void),
): DomEvent {
  return {
    type: 'event',
    event,
    handler: handler as DomEvent['handler'],
  }
}

export function repeat<TItem>(
  items: DomValue<readonly TItem[]>,
  keySelector: (item: TItem, index: number) => RepeatKey,
  renderItem: (item: TItem, index: number) => BlockNode,
  ...windowEvents: WindowEventDescriptor[]
): RepeatNode<TItem> {
  if (Array.isArray(items)) {
    assertUniqueRepeatKeys(items, keySelector)
  }

  return {
    type: 'repeat',
    items,
    keySelector,
    renderItem,
    windowEvents,
  }
}

export function onWindow<K extends keyof WindowEventMap>(
  event: K,
  handler: (event: WindowEventMap[K]) => void,
  options?: AddEventListenerOptions,
): WindowEventDescriptor
export function onWindow<K extends keyof WindowEventMap>(
  event: K,
  handler: (event: globalThis.WindowEventMap[K]) => void,
  options?: AddEventListenerOptions,
): WindowEventDescriptor
export function onWindow<K extends keyof WindowEventMap>(
  event: K,
  handler: ((event: WindowEventMap[K]) => void) | ((event: globalThis.WindowEventMap[K]) => void),
  options?: AddEventListenerOptions,
): WindowEventDescriptor {
  return {
    type: 'windowEvent',
    event,
    handler: handler as WindowEventDescriptor['handler'],
    ...(options === undefined ? {} : { options }),
  }
}

function isNodeEvent(entry: BlockEntry): entry is NodeEvent {
  return entry.type === 'event' || entry.type === 'windowEvent'
}

function assertUniqueRepeatKeys<TItem>(
  items: readonly TItem[],
  keySelector: (item: TItem, index: number) => RepeatKey,
): void {
  const keys = new Set<RepeatKey>()

  items.forEach((item, index) => {
    const key = keySelector(item, index)

    if (keys.has(key)) {
      throw new Error(`repeat() received duplicate key: ${String(key)}`)
    }

    keys.add(key)
  })
}
