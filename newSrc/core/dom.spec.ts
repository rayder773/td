import { describe, expect, it } from 'vitest'
import {
  block,
  button,
  className,
  html,
  mountCanvas,
  on,
  onWindow,
  repeat,
  text,
  title,
} from './dom'
import { canvas, layer, rect } from './draw-dsl'

describe('DOM DSL', () => {
  it('creates an html document descriptor with one or more body roots', () => {
    const first = block(text('First'))
    const second = block(text('Second'))

    expect(html(first)).toEqual({
      type: 'html',
      target: 'body',
      roots: [first],
      windowEvents: [],
    })
    expect(html(first, title('Tower Defence'), second)).toEqual({
      type: 'html',
      target: 'body',
      title: 'Tower Defence',
      roots: [first, second],
      windowEvents: [],
    })
  })

  it('creates blocks with children and events kept separately', () => {
    const handler = (_event: MouseEvent) => undefined
    const click = on('click', handler)
    const label = text('Status')
    const action = button('Build', click)
    const child = block(text('Nested'))
    const node = block(label, action, child, click)

    expect(node).toEqual({
      type: 'block',
      children: [label, action, child],
      events: [click],
      windowEvents: [],
    })
    expect(action).toEqual({
      type: 'button',
      label: 'Build',
      events: [click],
      windowEvents: [],
    })
    expect(click.handler).toBe(handler)
  })

  it('creates blocks with declarative class names', () => {
    expect(block(className('app-shell'), text('Map'))).toEqual({
      type: 'block',
      className: 'app-shell',
      children: [text('Map')],
      events: [],
      windowEvents: [],
    })
  })

  it('creates typed window events', () => {
    const handler = (_event: UIEvent) => undefined
    const event = onWindow('resize', handler)
    const wheel = onWindow('wheel', () => undefined, { passive: false })

    expect(event).toEqual({
      type: 'windowEvent',
      event: 'resize',
      handler,
    })
    expect(wheel.options).toEqual({ passive: false })
  })

  it('creates keyed repeat descriptions for reconciliation', () => {
    const items = [
      { id: 10, name: 'Archer' },
      { id: 20, name: 'Mage' },
    ]
    const keySelector = (item: (typeof items)[number]) => item.id
    const renderItem = (item: (typeof items)[number]) => block(text(item.name))
    const description = repeat(items, keySelector, renderItem)

    expect(description).toEqual({
      type: 'repeat',
      items,
      keySelector,
      renderItem,
      windowEvents: [],
    })
    expect(description.items).toBe(items)
  })

  it('rejects duplicate repeat keys', () => {
    expect(() =>
      repeat(
        [{ id: 'same' }, { id: 'same' }],
        (item) => item.id,
        () => block(),
      ),
    ).toThrowError('repeat() received duplicate key: same')
  })

  it('accepts a draw canvas as a block child', () => {
    const scene = layer('world', [
      rect('tile', {
        x: 0,
        y: 0,
        width: 16,
        height: 16,
      }),
    ])
    const drawing = canvas(scene)

    const mounted = mountCanvas(drawing, { width: 640, height: 480 })

    expect(block(mounted)).toEqual({
      type: 'block',
      children: [mounted],
      events: [],
      windowEvents: [],
    })
    expect(mounted).toEqual({
      type: 'canvasMount',
      source: drawing,
      options: { width: 640, height: 480 },
    })
  })
})
