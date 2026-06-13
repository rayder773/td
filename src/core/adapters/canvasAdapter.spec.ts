// @vitest-environment happy-dom

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountCanvas } from '../dom'
import { canvas, circle, group, layer, line, on, rect, text } from '../draw-dsl'
import { reactive, ref } from '../reactivity'
import { mountCanvasAdapter } from './canvasAdapter'

const pixi = vi.hoisted(() => {
  class MockPoint {
    x = 0
    y = 0

    set(x: number, y = x): void {
      this.x = x
      this.y = y
    }
  }

  class Container {
    children: Container[] = []
    parent: Container | null = null
    position = new MockPoint()
    scale = new MockPoint()
    alpha = 1
    visible = true
    rotation = 0
    zIndex = 0
    sortableChildren = false
    eventMode = 'none'
    destroyed = false
    listeners = new Map<string, Set<(event: unknown) => void>>()

    addChild<T extends Container>(child: T): T {
      child.removeFromParent()
      child.parent = this
      this.children.push(child)
      return child
    }

    setChildIndex(child: Container, index: number): void {
      const currentIndex = this.children.indexOf(child)

      if (currentIndex >= 0) {
        this.children.splice(currentIndex, 1)
      }

      this.children.splice(index, 0, child)
    }

    removeFromParent(): void {
      if (this.parent === null) {
        return
      }

      const index = this.parent.children.indexOf(this)

      if (index >= 0) {
        this.parent.children.splice(index, 1)
      }

      this.parent = null
    }

    on(event: string, listener: (event: unknown) => void): void {
      const listeners = this.listeners.get(event) ?? new Set()
      listeners.add(listener)
      this.listeners.set(event, listeners)
    }

    off(event: string, listener: (event: unknown) => void): void {
      this.listeners.get(event)?.delete(listener)
    }

    emit(event: string, payload: unknown): void {
      for (const listener of this.listeners.get(event) ?? []) {
        listener(payload)
      }
    }

    destroy(): void {
      this.destroyed = true
      this.listeners.clear()
    }
  }

  class Graphics extends Container {
    commands: Array<{ name: string; args: unknown[] }> = []

    clear(): this {
      this.commands = []
      return this
    }

    rect(...args: unknown[]): this {
      this.commands.push({ name: 'rect', args })
      return this
    }

    roundRect(...args: unknown[]): this {
      this.commands.push({ name: 'roundRect', args })
      return this
    }

    circle(...args: unknown[]): this {
      this.commands.push({ name: 'circle', args })
      return this
    }

    moveTo(...args: unknown[]): this {
      this.commands.push({ name: 'moveTo', args })
      return this
    }

    lineTo(...args: unknown[]): this {
      this.commands.push({ name: 'lineTo', args })
      return this
    }

    fill(...args: unknown[]): this {
      this.commands.push({ name: 'fill', args })
      return this
    }

    stroke(...args: unknown[]): this {
      this.commands.push({ name: 'stroke', args })
      return this
    }
  }

  class Text extends Container {
    text = ''
    style: unknown = {}
    anchor = new MockPoint()
  }

  class Application {
    static instances: Application[] = []
    stage = new Container()
    renderer = {
      resize: vi.fn(),
    }
    init = vi.fn(async () => undefined)
    render = vi.fn()
    destroy = vi.fn()

    constructor() {
      Application.instances.push(this)
    }
  }

  return { Application, Container, Graphics, Text }
})

vi.mock('pixi.js', () => ({
  Application: pixi.Application,
  Container: pixi.Container,
  Graphics: pixi.Graphics,
  Text: pixi.Text,
}))

describe('Canvas adapter', () => {
  beforeEach(() => {
    pixi.Application.instances = []
    vi.clearAllMocks()
  })

  it('initializes Pixi and interprets every draw node type', async () => {
    const drawing = canvas(
      layer(
        'world',
        [
          group(
            'transformed',
            [
              rect('tile', {
                x: 1,
                y: 2,
                width: 30,
                height: 40,
                radius: 4,
                fill: '#123456',
                stroke: {
                  color: '#ffffff',
                  width: 2,
                  lineCap: 'round',
                  lineJoin: 'bevel',
                },
                alpha: 0.75,
                visible: false,
              }),
              circle('range', {
                x: 10,
                y: 20,
                radius: 8,
                fill: '#00ff00',
              }),
              line('path', {
                x1: 0,
                y1: 1,
                x2: 2,
                y2: 3,
                stroke: { color: '#ff0000', width: 3 },
              }),
              text('label', {
                x: 12,
                y: 18,
                value: 'Tower',
                fill: '#eeeeee',
                stroke: { color: '#111111', width: 1 },
                fontFamily: 'monospace',
                fontSize: 14,
                fontWeight: '700',
                align: 'center',
                baseline: 'middle',
                maxWidth: 120,
                alpha: 0.5,
              }),
            ],
            {
              x: 5,
              y: 6,
              rotation: 0.25,
              scaleX: 2,
              scaleY: 3,
              alpha: 0.8,
              visible: true,
            },
          ),
        ],
        { zIndex: 7, visible: true },
      ),
    )
    const element = document.createElement('canvas')
    const mounted = await mountCanvasAdapter(
      element,
      mountCanvas(drawing, { width: 640, height: 360 }),
    )
    const app = pixi.Application.instances[0]
    const world = app?.stage.children[0]
    const transformed = world?.children[0]
    const [tile, range, path, label] = transformed?.children ?? []

    expect(app?.init).toHaveBeenCalledWith(
      expect.objectContaining({
        canvas: element,
        width: 640,
        height: 360,
        autoDensity: true,
        autoStart: false,
        backgroundAlpha: 0,
      }),
    )
    expect(app?.stage.sortableChildren).toBe(true)
    expect(world).toMatchObject({ zIndex: 7, visible: true })
    expect(transformed).toMatchObject({
      rotation: 0.25,
      alpha: 0.8,
      visible: true,
    })
    expect(transformed?.position).toMatchObject({ x: 5, y: 6 })
    expect(transformed?.scale).toMatchObject({ x: 2, y: 3 })
    expect((tile as InstanceType<typeof pixi.Graphics>).commands).toEqual([
      { name: 'roundRect', args: [1, 2, 30, 40, 4] },
      { name: 'fill', args: [{ color: '#123456' }] },
      {
        name: 'stroke',
        args: [
          {
            color: '#ffffff',
            width: 2,
            cap: 'round',
            join: 'bevel',
          },
        ],
      },
    ])
    expect(tile).toMatchObject({ alpha: 0.75, visible: false })
    expect((range as InstanceType<typeof pixi.Graphics>).commands[0]).toEqual({
      name: 'circle',
      args: [10, 20, 8],
    })
    expect((path as InstanceType<typeof pixi.Graphics>).commands).toEqual([
      { name: 'moveTo', args: [0, 1] },
      { name: 'lineTo', args: [2, 3] },
      { name: 'stroke', args: [{ color: '#ff0000', width: 3 }] },
    ])
    expect(label).toMatchObject({
      text: 'Tower',
      alpha: 0.5,
      visible: true,
      style: {
        fill: '#eeeeee',
        stroke: { color: '#111111', width: 1 },
        fontFamily: 'monospace',
        fontSize: 14,
        fontWeight: '700',
        align: 'center',
        textBaseline: 'middle',
        wordWrap: true,
        wordWrapWidth: 120,
      },
    })
    expect((label as InstanceType<typeof pixi.Text>).anchor).toMatchObject({ x: 0.5, y: 0.5 })
    expect(app?.renderer.resize).toHaveBeenCalledWith(640, 360, 1)
    expect(app?.render).toHaveBeenCalledOnce()

    mounted.dispose()
    expect(app?.destroy).toHaveBeenCalledWith(false, { children: false })
  })

  it('tracks reactive scene factories and reconciles keyed objects in one microtask', async () => {
    const state = reactive({
      items: [
        { id: 'a', x: 1 },
        { id: 'b', x: 2 },
      ],
    })
    const mounted = await mountCanvasAdapter(
      document.createElement('canvas'),
      mountCanvas(() =>
        canvas(
          ...state.items.map((item) =>
            rect(item.id, {
              x: item.x,
              y: 0,
              width: 10,
              height: 10,
              fill: '#000000',
            }),
          ),
        ),
      ),
    )
    const app = pixi.Application.instances[0]
    const firstA = app?.stage.children[0]
    const firstB = app?.stage.children[1]

    state.items[0] = { id: 'b', x: 20 }
    state.items[1] = { id: 'c', x: 30 }
    await flushCanvasChanges()

    expect(app?.stage.children[0]).toBe(firstB)
    expect(app?.stage.children[1]).not.toBe(firstA)
    expect(firstA?.destroyed).toBe(true)
    expect((firstB as InstanceType<typeof pixi.Graphics>).commands[0]).toEqual({
      name: 'rect',
      args: [20, 0, 10, 10],
    })
    expect(app?.render).toHaveBeenCalledTimes(2)

    mounted.dispose()
  })

  it('replaces a display object when a stable key changes node type', async () => {
    const source = ref(
      canvas(rect('shape', { x: 0, y: 0, width: 10, height: 10, fill: '#000000' })),
    )
    const mounted = await mountCanvasAdapter(document.createElement('canvas'), mountCanvas(source))
    const app = pixi.Application.instances[0]
    const previous = app?.stage.children[0]

    source.value = canvas(circle('shape', { x: 5, y: 5, radius: 3, fill: '#ffffff' }))
    await flushCanvasChanges()

    expect(previous?.destroyed).toBe(true)
    expect(app?.stage.children[0]).not.toBe(previous)
    expect((app?.stage.children[0] as InstanceType<typeof pixi.Graphics>).commands[0]).toEqual({
      name: 'circle',
      args: [5, 5, 3],
    })
    mounted.dispose()
  })

  it('passes canvas-local event context and replaces handlers on update', async () => {
    const firstHandler = vi.fn()
    const secondHandler = vi.fn()
    const source = ref(
      canvas(
        rect(
          'button',
          { id: 42 },
          { x: 0, y: 0, width: 20, height: 20, fill: '#ffffff' },
          on('click', firstHandler),
        ),
      ),
    )
    const mounted = await mountCanvasAdapter(document.createElement('canvas'), mountCanvas(source))
    const app = pixi.Application.instances[0]
    const display = app?.stage.children[0]

    display?.emit('click', { global: { x: 12, y: 34 } })
    expect(firstHandler).toHaveBeenCalledWith({
      key: 'button',
      data: { id: 42 },
      point: { x: 12, y: 34 },
      preventDefault: expect.any(Function),
    })

    source.value = canvas(
      rect(
        'button',
        { id: 43 },
        { x: 0, y: 0, width: 20, height: 20, fill: '#ffffff' },
        on('click', secondHandler),
      ),
    )
    await flushCanvasChanges()
    display?.emit('click', { global: { x: 1, y: 2 } })

    expect(firstHandler).toHaveBeenCalledOnce()
    expect(secondHandler).toHaveBeenCalledWith({
      key: 'button',
      data: { id: 43 },
      point: { x: 1, y: 2 },
      preventDefault: expect.any(Function),
    })

    mounted.dispose()
    display?.emit('click', { global: { x: 3, y: 4 } })
    expect(secondHandler).toHaveBeenCalledOnce()
  })

  it('forwards contextmenu events so handlers can prevent the browser menu', async () => {
    type ContextMenuContext = {
      key: string
      point: { x: number; y: number }
      preventDefault(): void
    }
    const handler = vi.fn((context?: ContextMenuContext) => {
      context?.preventDefault()
    })
    const onContextMenu = on as unknown as (
      event: 'contextmenu',
      handler: (context?: ContextMenuContext) => void,
    ) => ReturnType<typeof on>
    const mounted = await mountCanvasAdapter(
      document.createElement('canvas'),
      mountCanvas(
        canvas(
          rect(
            'placement-area',
            { x: 0, y: 0, width: 100, height: 100 },
            onContextMenu('contextmenu', handler),
          ),
        ),
      ),
    )
    const display = pixi.Application.instances[0]?.stage.children[0]
    const preventDefault = vi.fn()

    display?.emit('contextmenu', {
      global: { x: 12, y: 34 },
      preventDefault,
    })

    expect(handler).toHaveBeenCalledWith({
      key: 'placement-area',
      point: { x: 12, y: 34 },
      preventDefault: expect.any(Function),
    })
    expect(preventDefault).toHaveBeenCalledOnce()

    mounted.dispose()
  })

  it('updates reactive dimensions and stops all effects after disposal', async () => {
    const width = ref(100)
    const height = ref(50)
    const x = ref(1)
    const mounted = await mountCanvasAdapter(
      document.createElement('canvas'),
      mountCanvas(
        () =>
          canvas(
            rect('tile', {
              x: x.value,
              y: 0,
              width: 10,
              height: 10,
              fill: '#000000',
            }),
          ),
        { width, height },
      ),
    )
    const app = pixi.Application.instances[0]

    width.value = 200
    height.value = 80
    x.value = 9
    await flushCanvasChanges()

    expect(app?.renderer.resize).toHaveBeenLastCalledWith(200, 80, 1)
    expect(app?.render).toHaveBeenCalledTimes(2)

    mounted.dispose()
    width.value = 300
    x.value = 12
    await flushCanvasChanges()

    expect(app?.renderer.resize).toHaveBeenCalledTimes(2)
    expect(app?.render).toHaveBeenCalledTimes(2)
  })

  it('rejects invalid sizes and duplicate sibling keys before rendering', async () => {
    await expect(
      mountCanvasAdapter(document.createElement('canvas'), mountCanvas(canvas(), { width: -1 })),
    ).rejects.toThrowError('mountCanvas() width must be a finite non-negative number')

    await expect(
      mountCanvasAdapter(
        document.createElement('canvas'),
        mountCanvas(
          canvas(
            rect('same', { x: 0, y: 0, width: 1, height: 1 }),
            circle('same', { x: 0, y: 0, radius: 1 }),
          ),
        ),
      ),
    ).rejects.toThrowError('canvas scene received duplicate key "same" in "canvas"')

    expect(pixi.Application.instances[1]?.render).not.toHaveBeenCalled()
    expect(pixi.Application.instances[1]?.destroy).toHaveBeenCalled()
  })
})

async function flushCanvasChanges(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
}
