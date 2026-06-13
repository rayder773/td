import { Application, Container, Graphics, Text } from 'pixi.js'
import { effect } from '../reactivity'
import type { FederatedPointerEvent, TextStyleOptions } from 'pixi.js'
import type { CanvasMountNode, ReactiveSource } from '../dom'
import type {
  DrawCircleNode,
  DrawEventContext,
  DrawGroupNode,
  DrawLayerNode,
  DrawLineNode,
  DrawNode,
  DrawPaintStyle,
  DrawRectNode,
  DrawStroke,
  DrawTextNode,
} from '../draw-dsl'

export type DisposeCanvas = () => void

export type MountedCanvas = {
  update(node: CanvasMountNode): void
  dispose: DisposeCanvas
}

type MountedDrawNode = {
  readonly type: DrawNode['type']
  readonly key: string
  readonly display: Container
  update(node: DrawNode): void
  dispose(): void
}

const DEFAULT_CANVAS_WIDTH = 300
const DEFAULT_CANVAS_HEIGHT = 150

export async function mountCanvasAdapter(
  element: HTMLCanvasElement,
  node: CanvasMountNode,
): Promise<MountedCanvas> {
  const app = new Application()
  let currentNode = node
  let mountedScene: MountedDrawNode[] = []
  let disposeSurfaceEvents: DisposeCanvas = () => undefined
  let stopRenderEffect: DisposeCanvas = () => undefined
  let isDisposed = false
  let renderPending = false

  try {
    await app.init({
      canvas: element,
      width: resolveCanvasSize(resolveSource(node.options.width ?? DEFAULT_CANVAS_WIDTH), 'width'),
      height: resolveCanvasSize(
        resolveSource(node.options.height ?? DEFAULT_CANVAS_HEIGHT),
        'height',
      ),
      autoDensity: true,
      autoStart: false,
      backgroundAlpha: 0,
      resolution: window.devicePixelRatio || 1,
    })
  } catch (error) {
    app.destroy()
    throw error
  }

  app.stage.sortableChildren = true

  const scheduleRender = (run: () => void): void => {
    if (renderPending || isDisposed) {
      return
    }

    renderPending = true
    queueMicrotask(() => {
      renderPending = false

      if (!isDisposed) {
        run()
      }
    })
  }

  const bindNode = (): void => {
    stopRenderEffect()
    stopRenderEffect = effect(
      () => {
        const canvas = resolveSource(currentNode.source)
        const width = resolveCanvasSize(
          resolveSource(currentNode.options.width ?? DEFAULT_CANVAS_WIDTH),
          'width',
        )
        const height = resolveCanvasSize(
          resolveSource(currentNode.options.height ?? DEFAULT_CANVAS_HEIGHT),
          'height',
        )

        assertValidScene(canvas.scene)
        app.renderer.resize(width, height, window.devicePixelRatio || 1)
        mountedScene = reconcileDrawChildren(app.stage, mountedScene, canvas.scene)
        disposeSurfaceEvents()
        disposeSurfaceEvents = bindLayerSurfaceEvents(element, canvas.scene)
        app.render()
      },
      { scheduler: scheduleRender },
    )
  }

  const mounted: MountedCanvas = {
    update(nextNode) {
      if (isDisposed || nextNode === currentNode) {
        return
      }

      currentNode = nextNode
      bindNode()
    },
    dispose() {
      if (isDisposed) {
        return
      }

      isDisposed = true
      stopRenderEffect()
      disposeSurfaceEvents()

      for (const child of mountedScene) {
        child.dispose()
      }

      mountedScene = []
      app.destroy(false, { children: false })
    },
  }

  try {
    bindNode()
  } catch (error) {
    mounted.dispose()
    throw error
  }

  return mounted
}

function reconcileDrawChildren(
  parent: Container,
  mountedChildren: MountedDrawNode[],
  nextChildren: DrawNode[],
): MountedDrawNode[] {
  const mountedByKey = new Map(mountedChildren.map((mounted) => [mounted.key, mounted]))
  const nextMounted: MountedDrawNode[] = []

  for (const node of nextChildren) {
    const mounted = mountedByKey.get(node.key)

    if (mounted === undefined || mounted.type !== node.type) {
      mounted?.dispose()
      nextMounted.push(mountDrawNode(node, parent))
    } else {
      mounted.update(node)
      nextMounted.push(mounted)
    }

    mountedByKey.delete(node.key)
  }

  for (const mounted of mountedByKey.values()) {
    mounted.dispose()
  }

  for (let index = 0; index < nextMounted.length; index += 1) {
    const mounted = nextMounted[index]

    if (parent.children[index] !== mounted?.display && mounted !== undefined) {
      parent.setChildIndex(mounted.display, index)
    }
  }

  return nextMounted
}

function mountDrawNode(node: DrawNode, parent: Container): MountedDrawNode {
  switch (node.type) {
    case 'layer':
      return mountLayer(node, parent)
    case 'group':
      return mountGroup(node, parent)
    case 'rect':
      return mountRect(node, parent)
    case 'circle':
      return mountCircle(node, parent)
    case 'line':
      return mountLine(node, parent)
    case 'text':
      return mountText(node, parent)
  }
}

function mountLayer(node: DrawLayerNode, parent: Container): MountedDrawNode {
  const display = new Container()
  display.sortableChildren = true
  parent.addChild(display)
  let currentNode = node
  let children = reconcileDrawChildren(display, [], node.children)
  applyLayer(display, node)

  return {
    type: 'layer',
    key: node.key,
    display,
    update(nextNode) {
      if (nextNode.type !== 'layer' || nextNode === currentNode) {
        return
      }

      currentNode = nextNode
      applyLayer(display, nextNode)
      children = reconcileDrawChildren(display, children, nextNode.children)
    },
    dispose() {
      for (const child of children) {
        child.dispose()
      }

      children = []
      display.removeFromParent()
      display.destroy()
    },
  }
}

function mountGroup(node: DrawGroupNode, parent: Container): MountedDrawNode {
  const display = new Container()
  parent.addChild(display)
  let currentNode = node
  let children = reconcileDrawChildren(display, [], node.children)
  applyGroup(display, node)

  return {
    type: 'group',
    key: node.key,
    display,
    update(nextNode) {
      if (nextNode.type !== 'group' || nextNode === currentNode) {
        return
      }

      currentNode = nextNode
      applyGroup(display, nextNode)
      children = reconcileDrawChildren(display, children, nextNode.children)
    },
    dispose() {
      for (const child of children) {
        child.dispose()
      }

      children = []
      display.removeFromParent()
      display.destroy()
    },
  }
}

function mountRect(node: DrawRectNode, parent: Container): MountedDrawNode {
  return mountGraphicsNode(node, parent, (display, nextNode) => {
    if (nextNode.radius === undefined) {
      display.rect(nextNode.x, nextNode.y, nextNode.width, nextNode.height)
    } else {
      display.roundRect(nextNode.x, nextNode.y, nextNode.width, nextNode.height, nextNode.radius)
    }

    applyGraphicsPaint(display, nextNode)
  })
}

function mountCircle(node: DrawCircleNode, parent: Container): MountedDrawNode {
  return mountGraphicsNode(node, parent, (display, nextNode) => {
    display.circle(nextNode.x, nextNode.y, nextNode.radius)
    applyGraphicsPaint(display, nextNode)
  })
}

function mountLine(node: DrawLineNode, parent: Container): MountedDrawNode {
  return mountGraphicsNode(node, parent, (display, nextNode) => {
    display.moveTo(nextNode.x1, nextNode.y1).lineTo(nextNode.x2, nextNode.y2)
    applyGraphicsPaint(display, nextNode)
  })
}

function mountGraphicsNode<TNode extends DrawRectNode | DrawCircleNode | DrawLineNode>(
  node: TNode,
  parent: Container,
  draw: (display: Graphics, node: TNode) => void,
): MountedDrawNode {
  const display = new Graphics()
  parent.addChild(display)
  let currentNode = node
  let disposeEvents = bindDrawEvents(display, node)

  const apply = (nextNode: TNode): void => {
    display.clear()
    applyPaintProperties(display, nextNode)
    draw(display, nextNode)
  }

  apply(node)

  return {
    type: node.type,
    key: node.key,
    display,
    update(nextNode) {
      if (nextNode.type !== node.type || nextNode === currentNode) {
        return
      }

      currentNode = nextNode as TNode
      disposeEvents()
      apply(currentNode)
      disposeEvents = bindDrawEvents(display, currentNode)
    },
    dispose() {
      disposeEvents()
      display.removeFromParent()
      display.destroy()
    },
  }
}

function mountText(node: DrawTextNode, parent: Container): MountedDrawNode {
  const display = new Text()
  parent.addChild(display)
  let currentNode = node
  let disposeEvents = bindDrawEvents(display, node)
  applyText(display, node)

  return {
    type: 'text',
    key: node.key,
    display,
    update(nextNode) {
      if (nextNode.type !== 'text' || nextNode === currentNode) {
        return
      }

      currentNode = nextNode
      disposeEvents()
      applyText(display, nextNode)
      disposeEvents = bindDrawEvents(display, nextNode)
    },
    dispose() {
      disposeEvents()
      display.removeFromParent()
      display.destroy()
    },
  }
}

function applyLayer(display: Container, node: DrawLayerNode): void {
  display.zIndex = node.zIndex ?? 0
  display.visible = node.visible ?? true
}

function applyGroup(display: Container, node: DrawGroupNode): void {
  display.position.set(node.x ?? 0, node.y ?? 0)
  display.scale.set(node.scaleX ?? 1, node.scaleY ?? 1)
  display.rotation = node.rotation ?? 0
  display.alpha = node.alpha ?? 1
  display.visible = node.visible ?? true
}

function applyPaintProperties(display: Container, node: DrawPaintStyle): void {
  display.alpha = node.alpha ?? 1
  display.visible = node.visible ?? true
}

function applyGraphicsPaint(display: Graphics, node: DrawPaintStyle): void {
  if (node.fill !== undefined) {
    display.fill({ color: node.fill })
  }

  if (node.stroke !== undefined) {
    display.stroke(toPixiStroke(node.stroke))
  }
}

function toPixiStroke(stroke: DrawStroke): {
  color: string
  width: number
  cap?: DrawStroke['lineCap']
  join?: DrawStroke['lineJoin']
} {
  return {
    color: stroke.color,
    width: stroke.width,
    ...(stroke.lineCap === undefined ? {} : { cap: stroke.lineCap }),
    ...(stroke.lineJoin === undefined ? {} : { join: stroke.lineJoin }),
  }
}

function applyText(display: Text, node: DrawTextNode): void {
  const style: TextStyleOptions = {
    ...(node.fill === undefined ? {} : { fill: node.fill }),
    ...(node.stroke === undefined ? {} : { stroke: toPixiStroke(node.stroke) }),
    ...(node.fontFamily === undefined ? {} : { fontFamily: node.fontFamily }),
    ...(node.fontSize === undefined ? {} : { fontSize: node.fontSize }),
    ...(node.fontWeight === undefined
      ? {}
      : { fontWeight: node.fontWeight as TextStyleOptions['fontWeight'] }),
    ...(node.align === undefined ? {} : { align: normalizeTextAlign(node.align) }),
    ...(node.baseline === undefined
      ? {}
      : { textBaseline: node.baseline as TextStyleOptions['textBaseline'] }),
    ...(node.maxWidth === undefined ? {} : { wordWrap: true, wordWrapWidth: node.maxWidth }),
  }

  display.text = node.value
  display.style = style
  display.position.set(node.x, node.y)
  display.anchor.set(textAnchorX(node.align), textAnchorY(node.baseline))
  display.alpha = node.alpha ?? 1
  display.visible = node.visible ?? true
}

function normalizeTextAlign(align: DrawTextNode['align']): 'left' | 'center' | 'right' | undefined {
  if (align === 'start') {
    return 'left'
  }

  if (align === 'end') {
    return 'right'
  }

  return align
}

function textAnchorX(align: DrawTextNode['align']): number {
  if (align === 'center') {
    return 0.5
  }

  return align === 'right' || align === 'end' ? 1 : 0
}

function textAnchorY(baseline: DrawTextNode['baseline']): number {
  if (baseline === 'middle') {
    return 0.5
  }

  return baseline === 'bottom' || baseline === 'ideographic' ? 1 : 0
}

function bindDrawEvents(display: Container, node: DrawNode): DisposeCanvas {
  if (node.type === 'layer' || node.type === 'group' || node.events.length === 0) {
    display.eventMode = 'none'
    return () => undefined
  }

  display.eventMode = 'static'
  const listeners = node.events.map((descriptor) => {
    const listener = (event: FederatedPointerEvent): void => {
      descriptor.handler({
        key: node.key,
        ...(node.data === undefined ? {} : { data: node.data }),
        point: {
          x: event.global.x,
          y: event.global.y,
        },
        preventDefault: () => event.preventDefault(),
      })
    }

    display.on(descriptor.event, listener)
    return { descriptor, listener }
  })

  return () => {
    for (const { descriptor, listener } of listeners) {
      display.off(descriptor.event, listener)
    }

    display.eventMode = 'none'
  }
}

function bindLayerSurfaceEvents(
  element: HTMLCanvasElement,
  nodes: readonly DrawNode[],
): DisposeCanvas {
  const layers = collectInteractiveLayers(nodes)
  const listeners = layers.flatMap((node) =>
    node.events.map((descriptor) => {
      const listener = (event: Event): void => {
        descriptor.handler(createSurfaceEventContext(element, node, event))
      }

      element.addEventListener(descriptor.event, listener)
      return { descriptor, listener }
    }),
  )

  return () => {
    for (const { descriptor, listener } of listeners) {
      element.removeEventListener(descriptor.event, listener)
    }
  }
}

function collectInteractiveLayers(nodes: readonly DrawNode[]): DrawLayerNode[] {
  const layers: DrawLayerNode[] = []

  for (const node of nodes) {
    if (node.type === 'layer') {
      if (node.events.length > 0) {
        layers.push(node)
      }

      layers.push(...collectInteractiveLayers(node.children))
      continue
    }

    if (node.type === 'group') {
      layers.push(...collectInteractiveLayers(node.children))
    }
  }

  return layers
}

function createSurfaceEventContext(
  element: HTMLCanvasElement,
  node: DrawLayerNode,
  event: Event,
): DrawEventContext {
  const point = getCanvasPoint(element, event)

  return {
    key: node.key,
    ...(node.data === undefined ? {} : { data: node.data }),
    ...(point === undefined ? {} : { point }),
    preventDefault: () => event.preventDefault(),
  }
}

function getCanvasPoint(
  element: HTMLCanvasElement,
  event: Event,
): DrawEventContext['point'] | undefined {
  if (!('clientX' in event) || !('clientY' in event)) {
    return undefined
  }

  const bounds = element.getBoundingClientRect()

  return {
    x: Number(event.clientX) - bounds.left,
    y: Number(event.clientY) - bounds.top,
  }
}

function assertValidScene(nodes: readonly DrawNode[], parentKey = 'canvas'): void {
  const keys = new Set<string>()

  for (const node of nodes) {
    if (keys.has(node.key)) {
      throw new Error(`canvas scene received duplicate key "${node.key}" in "${parentKey}"`)
    }

    keys.add(node.key)

    if (node.type === 'layer' || node.type === 'group') {
      assertValidScene(node.children, node.key)
    }
  }
}

function resolveSource<T>(source: ReactiveSource<T>): T {
  if (typeof source === 'function') {
    return (source as () => T)()
  }

  if (isReactiveValue(source)) {
    return source.value
  }

  return source
}

function isReactiveValue<T>(value: ReactiveSource<T>): value is Readonly<{ value: T }> {
  return typeof value === 'object' && value !== null && 'value' in value
}

function resolveCanvasSize(value: number, name: 'width' | 'height'): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`mountCanvas() ${name} must be a finite non-negative number`)
  }

  return value
}
