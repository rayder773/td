import { describe, expect, it } from 'vitest'
import { canvas, circle, group, layer, line, list, on, rect, text } from './draw-dsl'
import type { DrawNode } from './draw-dsl'

describe('draw DSL', () => {
  it('creates canvas scene roots', () => {
    const first = layer('world')
    const second = layer('overlay')

    expect(canvas()).toEqual({ type: 'canvas', scene: [] })
    expect(canvas(first, second)).toEqual({
      type: 'canvas',
      scene: [first, second],
    })
  })

  it('creates events', () => {
    const handler = () => undefined
    const event = on('pointerdown', handler)
    const contextMenu = (
      on as unknown as (
        event: 'contextmenu',
        handler: () => void,
      ) => ReturnType<typeof on>
    )('contextmenu', handler)

    expect(event).toEqual({ type: 'event', event: 'pointerdown', handler })
    expect(contextMenu).toEqual({ type: 'event', event: 'contextmenu', handler })
  })

  it('creates layers with children and options', () => {
    const data = { purpose: 'world' }
    const child = rect('background', {
      x: 0,
      y: 0,
      width: 320,
      height: 240,
      fill: '#101820',
    })
    const node = layer('root', [child], { data, zIndex: 10, visible: false })

    expect(node).toEqual({
      type: 'layer',
      key: 'root',
      children: [child],
      data,
      zIndex: 10,
      visible: false,
    })
    expect(node.children[0]).toBe(child)
    expect(node.data).toBe(data)
  })

  it('creates data groups and plain groups', () => {
    const data = { chunkX: 1, chunkY: 2 }
    const child = rect(
      'tile',
      { terrain: 'grass' },
      {
        x: 0,
        y: 0,
        width: 16,
        height: 16,
      },
      on('click', () => undefined),
    )
    const dataGroup = group('chunk', data, [child], { x: 12, y: 24, alpha: 0.5 })
    const plainGroup = group('overlay', [child], { rotation: 0.25, visible: true })

    expect(dataGroup).toEqual({
      type: 'group',
      key: 'chunk',
      data,
      children: [child],
      x: 12,
      y: 24,
      alpha: 0.5,
    })
    expect(dataGroup.data).toBe(data)
    expect(dataGroup.children[0]).toBe(child)
    expect(plainGroup).toEqual({
      type: 'group',
      key: 'overlay',
      children: [child],
      rotation: 0.25,
      visible: true,
    })
  })

  it('creates rectangles with explicit shape and data plus shape', () => {
    const data = { terrain: 'water' }
    const click = on('click', () => undefined)
    const move = on('pointermove', () => undefined)
    const shape = {
      x: 4,
      y: 8,
      width: 16,
      height: 24,
      fill: '#3366ff',
      stroke: { color: '#001144', width: 2 },
      radius: 3,
    }
    const explicit = rect('explicit-rect', shape, click, move)
    const dataWithShape = rect('data-shape-rect', data, shape, move)

    expect(explicit).toEqual({
      type: 'rect',
      key: 'explicit-rect',
      ...shape,
      events: [click, move],
    })
    expect(explicit.events[0]?.handler).toBe(click.handler)
    expect(dataWithShape).toEqual({
      type: 'rect',
      key: 'data-shape-rect',
      data,
      ...shape,
      events: [move],
    })
  })

  it('rejects rectangles without shape geometry at runtime', () => {
    expect(() =>
      (rect as unknown as (key: string, data: unknown) => DrawNode)('missing-shape', {
        terrain: 'water',
      }),
    ).toThrowError('rect() requires shape geometry for key: missing-shape')
  })

  it('creates circles, lines, and text nodes', () => {
    const data = { id: 'label-target' }
    const click = on('click', () => undefined)
    const circleNode = circle('range', { x: 20, y: 30, radius: 10, fill: '#99cc00', data }, click)
    const defaultLine = line('path', { x1: 0, y1: 1, x2: 2, y2: 3 })
    const styledLine = line('laser', {
      x1: 4,
      y1: 5,
      x2: 6,
      y2: 7,
      stroke: { color: '#ff3300', width: 4, lineCap: 'round' },
    })
    const textNode = text(
      'score',
      {
        x: 12,
        y: 18,
        value: 'Score 10',
        fill: '#ffffff',
        fontFamily: 'monospace',
        fontSize: 14,
        align: 'center',
        baseline: 'middle',
        data,
      },
      click,
    )

    expect(circleNode).toEqual({
      type: 'circle',
      key: 'range',
      x: 20,
      y: 30,
      radius: 10,
      fill: '#99cc00',
      data,
      events: [click],
    })
    expect(circleNode.data).toBe(data)
    expect(defaultLine).toEqual({
      type: 'line',
      key: 'path',
      stroke: { color: '#000000', width: 1 },
      x1: 0,
      y1: 1,
      x2: 2,
      y2: 3,
      events: [],
    })
    expect(styledLine.stroke).toEqual({ color: '#ff3300', width: 4, lineCap: 'round' })
    expect(textNode).toEqual({
      type: 'text',
      key: 'score',
      x: 12,
      y: 18,
      value: 'Score 10',
      fill: '#ffffff',
      fontFamily: 'monospace',
      fontSize: 14,
      align: 'center',
      baseline: 'middle',
      data,
      events: [click],
    })
  })

  it('maps lists into draw nodes', () => {
    const nodes = list([1, 2, 3], (item): DrawNode => {
      return rect(`tile:${item}`, {
        x: item,
        y: item + 1,
        width: 10,
        height: 10,
      })
    })

    expect(nodes).toHaveLength(3)
    expect(nodes.map((node) => node.key)).toEqual(['tile:1', 'tile:2', 'tile:3'])
    expect(nodes.every((node) => node.type === 'rect')).toBe(true)
  })
})
