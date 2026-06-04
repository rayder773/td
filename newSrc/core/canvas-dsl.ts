export type CanvasEventHandlers = {
  click?: () => void
}

export type CanvasDslNode<TData = unknown> =
  | {
      type: 'canvasLayer'
      key: string
      children: CanvasDslNode[]
    }
  | {
      type: 'canvasGroup'
      key: string
      data: TData
      children: CanvasDslNode[]
    }
  | {
      type: 'canvasObject'
      key: string
      data: TData
      events?: CanvasEventHandlers
    }

export function canvasLayer(key: string, children: CanvasDslNode[] = []): CanvasDslNode {
  return {
    type: 'canvasLayer',
    key,
    children,
  }
}

export function canvasGroup<TData>(
  key: string,
  data: TData,
  children: CanvasDslNode[] = [],
): CanvasDslNode<TData> {
  return {
    type: 'canvasGroup',
    key,
    data,
    children,
  }
}

export function canvasObject<TData>(
  key: string,
  data: TData,
  events?: CanvasEventHandlers,
): CanvasDslNode<TData> {
  return {
    type: 'canvasObject',
    key,
    data,
    events,
  }
}

export function canvasList<TItem, TNode>(
  items: TItem[],
  renderItem: (item: TItem) => TNode,
): TNode[] {
  return items.map(renderItem)
}
