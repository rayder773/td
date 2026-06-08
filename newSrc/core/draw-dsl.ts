export type DrawEventName =
  | 'click'
  | 'pointerdown'
  | 'pointerup'
  | 'pointermove'
  | 'pointerenter'
  | 'pointerleave'

export type DrawPoint = {
  x: number
  y: number
}

export type DrawSize = {
  width: number
  height: number
}

export type DrawTransform = Partial<DrawPoint> & {
  rotation?: number
  scaleX?: number
  scaleY?: number
}

export type DrawFill = string

export type DrawStroke = {
  color: string
  width: number
  lineCap?: 'butt' | 'round' | 'square'
  lineJoin?: 'bevel' | 'miter' | 'round'
}

export type DrawPaintStyle = {
  fill?: DrawFill
  stroke?: DrawStroke
  alpha?: number
  visible?: boolean
}

export type DrawTextStyle = {
  fontFamily?: string
  fontSize?: number
  fontWeight?: string
  align?: 'left' | 'center' | 'right' | 'start' | 'end'
  baseline?: 'top' | 'hanging' | 'middle' | 'alphabetic' | 'ideographic' | 'bottom'
  maxWidth?: number
}

export type DrawEventContext = {
  key: string
  data?: unknown
  point?: DrawPoint
}

export type DrawEventHandler = (context?: DrawEventContext) => void

export type DrawEvent = {
  type: 'event'
  event: DrawEventName
  handler: DrawEventHandler
}

export type DrawLayerOptions<TData = unknown> = {
  data?: TData
  zIndex?: number
  visible?: boolean
}

export type DrawGroupOptions<TData = unknown> = DrawTransform & {
  data?: TData
  alpha?: number
  visible?: boolean
}

export type DrawRectShape = DrawPoint &
  DrawSize &
  DrawPaintStyle & {
    radius?: number
  }

export type DrawCircleShape = DrawPoint &
  DrawPaintStyle & {
    radius: number
  }

export type DrawLineShape = DrawPaintStyle & {
  x1: number
  y1: number
  x2: number
  y2: number
}

export type DrawTextShape = DrawPoint &
  DrawPaintStyle &
  DrawTextStyle & {
    value: string
  }

export type DrawCanvasNode = {
  type: 'canvas'
  scene: DrawNode[]
}

export interface DrawLayerNode<TData = unknown> extends DrawLayerOptions<TData> {
  type: 'layer'
  key: string
  children: DrawNode[]
}

export interface DrawGroupNode<TData = unknown> extends DrawGroupOptions<TData> {
  type: 'group'
  key: string
  children: DrawNode[]
}

export interface DrawRectNode<TData = unknown> extends Partial<DrawRectShape> {
  type: 'rect'
  key: string
  data?: TData
  events: DrawEvent[]
}

export interface DrawCircleNode<TData = unknown> extends DrawCircleShape {
  type: 'circle'
  key: string
  data?: TData
  events: DrawEvent[]
}

export interface DrawLineNode<TData = unknown> extends DrawLineShape {
  type: 'line'
  key: string
  data?: TData
  events: DrawEvent[]
}

export interface DrawTextNode<TData = unknown> extends DrawTextShape {
  type: 'text'
  key: string
  data?: TData
  events: DrawEvent[]
}

export type DrawNode<TData = unknown> =
  | DrawLayerNode<TData>
  | DrawGroupNode<TData>
  | DrawRectNode<TData>
  | DrawCircleNode<TData>
  | DrawLineNode<TData>
  | DrawTextNode<TData>

export function canvas(...scene: DrawNode[]): DrawCanvasNode {
  return {
    type: 'canvas',
    scene,
  }
}

export function layer(
  key: string,
  children: DrawNode[] = [],
  options: DrawLayerOptions = {},
): DrawLayerNode {
  return {
    type: 'layer',
    key,
    children,
    ...options,
  }
}

export function group(key: string, children?: DrawNode[], options?: DrawGroupOptions): DrawGroupNode
export function group<TData>(
  key: string,
  data: TData,
  children?: DrawNode[],
  options?: Omit<DrawGroupOptions<TData>, 'data'>,
): DrawGroupNode<TData>
export function group<TData>(
  key: string,
  dataOrChildren?: TData | DrawNode[],
  childrenOrOptions?: DrawNode[] | DrawGroupOptions,
  options: Omit<DrawGroupOptions<TData>, 'data'> = {},
): DrawGroupNode<TData> {
  if (Array.isArray(dataOrChildren) || dataOrChildren === undefined) {
    const children = dataOrChildren ?? []
    const groupOptions = childrenOrOptions ?? {}

    return {
      type: 'group',
      key,
      children,
      ...groupOptions,
    } as DrawGroupNode<TData>
  }

  return {
    type: 'group',
    key,
    data: dataOrChildren,
    children: Array.isArray(childrenOrOptions) ? childrenOrOptions : [],
    ...options,
  }
}

export function rect(key: string, shape: DrawRectShape, ...events: DrawEvent[]): DrawRectNode
export function rect<TData>(key: string, data: TData, ...events: DrawEvent[]): DrawRectNode<TData>
export function rect<TData>(
  key: string,
  data: TData,
  shape: DrawRectShape,
  ...events: DrawEvent[]
): DrawRectNode<TData>
export function rect<TData>(
  key: string,
  dataOrShape: TData | DrawRectShape,
  shapeOrEvent?: DrawRectShape | DrawEvent,
  ...events: DrawEvent[]
): DrawRectNode<TData> {
  if (isRectShape(dataOrShape)) {
    return {
      type: 'rect',
      key,
      ...dataOrShape,
      events: collectEvents(shapeOrEvent, events),
    } as DrawRectNode<TData>
  }

  if (isRectShape(shapeOrEvent)) {
    return {
      type: 'rect',
      key,
      data: dataOrShape,
      ...shapeOrEvent,
      events,
    }
  }

  return {
    type: 'rect',
    key,
    data: dataOrShape,
    events: collectEvents(shapeOrEvent, events),
  }
}

export function circle<TData = unknown>(
  key: string,
  shape: DrawCircleShape & { data?: TData },
  ...events: DrawEvent[]
): DrawCircleNode<TData> {
  return {
    type: 'circle',
    key,
    ...shape,
    events,
  }
}

export function line<TData = unknown>(
  key: string,
  shape: DrawLineShape & { data?: TData },
  ...events: DrawEvent[]
): DrawLineNode<TData> {
  return {
    type: 'line',
    key,
    stroke: { color: '#000000', width: 1 },
    ...shape,
    events,
  }
}

export function text<TData = unknown>(
  key: string,
  shape: DrawTextShape & { data?: TData },
  ...events: DrawEvent[]
): DrawTextNode<TData> {
  return {
    type: 'text',
    key,
    ...shape,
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

function isRectShape(value: unknown): value is DrawRectShape {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const shape = value as Partial<DrawRectShape>

  return (
    typeof shape.x === 'number' &&
    typeof shape.y === 'number' &&
    typeof shape.width === 'number' &&
    typeof shape.height === 'number'
  )
}

function isDrawEvent(value: unknown): value is DrawEvent {
  return (
    typeof value === 'object' && value !== null && (value as Partial<DrawEvent>).type === 'event'
  )
}

function collectEvents(
  first: DrawRectShape | DrawEvent | undefined,
  rest: DrawEvent[],
): DrawEvent[] {
  if (isDrawEvent(first)) {
    return [first, ...rest]
  }

  return rest
}
