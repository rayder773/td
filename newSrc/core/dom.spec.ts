import { describe, expect, it } from 'vitest'
import { block, button, html, on, onWindow, repeat, text, title } from './dom'
import { canvas, layer, rect } from './draw-dsl'

describe('DOM DSL', () => {
  it('creates an html document descriptor with one or more body roots', () => {
    const first = block(text('First'))
    const second = block(text('Second'))

    expect(html(first)).toEqual({
      type: 'html',
      target: 'body',
      roots: [first],
    })
    expect(html(first, title('Tower Defence'), second)).toEqual({
      type: 'html',
      target: 'body',
      title: 'Tower Defence',
      roots: [first, second],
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
    })
    expect(action).toEqual({
      type: 'button',
      label: 'Build',
      events: [click],
    })
    expect(click.handler).toBe(handler)
  })

  it('creates typed window events', () => {
    const handler = (_event: UIEvent) => undefined
    const event = onWindow('resize', handler)

    expect(event).toEqual({
      type: 'windowEvent',
      event: 'resize',
      handler,
    })
  })

  it('creates keyed repeat snapshots for future reconciliation', () => {
    const items = [
      { id: 10, name: 'Archer' },
      { id: 20, name: 'Mage' },
    ]
    const nodes = items.map((item) => block(text(item.name)))
    const snapshot = repeat(
      items,
      (item) => item.id,
      (_item, index) => nodes[index] as (typeof nodes)[number],
    )

    expect(snapshot).toEqual({
      type: 'repeat',
      items,
      entries: [
        { key: 10, item: items[0], node: nodes[0] },
        { key: 20, item: items[1], node: nodes[1] },
      ],
    })
    expect(snapshot.items).toBe(items)
    expect(snapshot.entries[0]?.item).toBe(items[0])
    expect(snapshot.entries[0]?.node).toBe(nodes[0])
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

    expect(block(drawing)).toEqual({
      type: 'block',
      children: [drawing],
      events: [],
    })
  })
})
