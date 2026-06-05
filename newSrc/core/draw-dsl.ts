export type DrawEventName = 'click'

export type DrawEventHandler = () => void

export type DrawEvent = {
  type: 'event'
  event: DrawEventName
  handler: DrawEventHandler
}

export type DrawNode<TData = unknown> =
  | {
      type: 'layer'
      key: string
      children: DrawNode[]
    }
  | {
      type: 'group'
      key: string
      data: TData
      children: DrawNode[]
    }
  | {
      type: 'rect'
      key: string
      data: TData
      events: DrawEvent[]
    }

export function layer(key: string, children: DrawNode[] = []): DrawNode {
  return {
    type: 'layer',
    key,
    children,
  }
}

export function group<TData>(key: string, data: TData, children: DrawNode[] = []): DrawNode<TData> {
  return {
    type: 'group',
    key,
    data,
    children,
  }
}

export function rect<TData>(key: string, data: TData, ...events: DrawEvent[]): DrawNode<TData> {
  return {
    type: 'rect',
    key,
    data,
    events,
  }
}

export function on(event: DrawEventName, handler: DrawEventHandler): DrawEvent {
  return {
    type: 'event',
    event,
    handler,
  }
}

export function list<TItem, TNode>(items: TItem[], renderItem: (item: TItem) => TNode): TNode[] {
  return items.map(renderItem)
}
