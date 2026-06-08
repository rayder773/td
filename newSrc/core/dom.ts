import type { DrawCanvasNode } from './draw-dsl'

export type DomEvent = {
  type: 'event'
  event: keyof HTMLElementEventMap
  handler: (event: HTMLElementEventMap[keyof HTMLElementEventMap]) => void
}

export type WindowEventDescriptor = {
  type: 'windowEvent'
  event: keyof WindowEventMap
  handler: (event: WindowEventMap[keyof WindowEventMap]) => void
}

export type TextNode = {
  type: 'text'
  content: string
}

export type ButtonNode = {
  type: 'button'
  label: string
  events: DomEvent[]
}

export type RepeatKey = string | number

export type RepeatEntry<TItem> = {
  key: RepeatKey
  node: BlockNode
  item: TItem
}

export type RepeatNode<TItem = unknown> = {
  type: 'repeat'
  items: TItem[]
  entries: RepeatEntry<TItem>[]
}

export type BlockChild = TextNode | ButtonNode | BlockNode | RepeatNode | DrawCanvasNode

export type BlockNode = {
  type: 'block'
  children: BlockChild[]
  events: DomEvent[]
}

export type TitleDirective = {
  type: 'title'
  content: string
}

export type HtmlNode = {
  type: 'html'
  target: 'body'
  title?: string
  roots: BlockNode[]
}

export function html(...entries: Array<TitleDirective | BlockNode>): HtmlNode {
  const titleDirective = entries.find((entry): entry is TitleDirective => entry.type === 'title')

  return {
    type: 'html',
    target: 'body',
    ...(titleDirective === undefined ? {} : { title: titleDirective.content }),
    roots: entries.filter((entry): entry is BlockNode => entry.type === 'block'),
  }
}

export function title(content: string): TitleDirective {
  return {
    type: 'title',
    content,
  }
}

export function block(...entries: Array<BlockChild | DomEvent>): BlockNode {
  return {
    type: 'block',
    children: entries.filter((entry): entry is BlockChild => entry.type !== 'event'),
    events: entries.filter((entry): entry is DomEvent => entry.type === 'event'),
  }
}

export function text(content: string): TextNode {
  return {
    type: 'text',
    content,
  }
}

export function button(label: string, ...events: DomEvent[]): ButtonNode {
  return {
    type: 'button',
    label,
    events,
  }
}

export function on<K extends keyof HTMLElementEventMap>(
  event: K,
  handler: (event: HTMLElementEventMap[K]) => void,
): DomEvent {
  return {
    type: 'event',
    event,
    handler: handler as DomEvent['handler'],
  }
}

export function repeat<TItem>(
  items: TItem[],
  keySelector: (item: TItem, index: number) => RepeatKey,
  renderItem: (item: TItem, index: number) => BlockNode,
): RepeatNode<TItem> {
  const keys = new Set<RepeatKey>()
  const entries = items.map((item, index): RepeatEntry<TItem> => {
    const key = keySelector(item, index)

    if (keys.has(key)) {
      throw new Error(`repeat() received duplicate key: ${String(key)}`)
    }

    keys.add(key)

    return {
      key,
      node: renderItem(item, index),
      item,
    }
  })

  return {
    type: 'repeat',
    items,
    entries,
  }
}

export function onWindow<K extends keyof WindowEventMap>(
  event: K,
  handler: (event: WindowEventMap[K]) => void,
): WindowEventDescriptor {
  return {
    type: 'windowEvent',
    event,
    handler: handler as WindowEventDescriptor['handler'],
  }
}
