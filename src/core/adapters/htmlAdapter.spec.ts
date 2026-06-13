// @vitest-environment happy-dom

import { beforeEach, describe, expect, it, vi } from 'vitest'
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
} from '../dom'
import { canvas, rect } from '../draw-dsl'
import { computed, reactive, ref } from '../reactivity'
import { mountCanvasAdapter } from './canvasAdapter'
import { mountHtml } from './htmlAdapter'

vi.mock('./canvasAdapter', () => ({
  mountCanvasAdapter: vi.fn(async () => ({
    update: vi.fn(),
    dispose: vi.fn(),
  })),
}))

describe('HTML adapter', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    document.body.replaceChildren()
    document.title = ''
  })

  it('mounts static DSL nodes and disposes only its own roots', async () => {
    const existing = document.createElement('aside')
    document.body.append(existing)
    const dispose = await mountHtml(
      html(title('Tower Defence'), block(text('Status'), button(7), mountCanvas(canvas()))),
    )

    const root = document.body.querySelector('div')

    expect(document.title).toBe('Tower Defence')
    expect(root?.childNodes[0]?.textContent).toBe('Status')
    expect(root?.querySelector('button')?.textContent).toBe('7')
    expect(root?.querySelector('canvas')).not.toBeNull()
    expect(mountCanvasAdapter).toHaveBeenCalledOnce()
    const canvasHandle = await vi.mocked(mountCanvasAdapter).mock.results[0]?.value

    dispose()

    expect(canvasHandle?.dispose).toHaveBeenCalledOnce()
    expect([...document.body.children]).toEqual([existing])
    expect(document.title).toBe('')
  })

  it('rolls back mounted HTML when Pixi initialization fails', async () => {
    vi.mocked(mountCanvasAdapter).mockRejectedValueOnce(new Error('Pixi init failed'))
    const existing = document.createElement('aside')
    document.body.append(existing)

    await expect(
      mountHtml(html(title('Broken'), block(text('Before'), mountCanvas(canvas())))),
    ).rejects.toThrowError('Pixi init failed')

    expect([...document.body.children]).toEqual([existing])
    expect(document.title).toBe('')
  })

  it('updates text, button labels, and title synchronously', async () => {
    const count = ref(1)
    const enabled = computed(() => count.value > 1)
    const dispose = await mountHtml(
      html(title(computed(() => `Count ${count.value}`)), block(text(count), button(enabled))),
    )

    count.value = 2

    expect(document.title).toBe('Count 2')
    expect(document.body.querySelector('div')?.childNodes[0]?.textContent).toBe('2')
    expect(document.body.querySelector('button')?.textContent).toBe('true')

    dispose()
    count.value = 3

    expect(document.body.textContent).toBe('')
    expect(document.title).toBe('')
  })

  it('reconciles reactive root title, window events, and blocks', async () => {
    const firstResize = vi.fn()
    const secondResize = vi.fn()
    const state = ref({
      title: 'First',
      showStatus: true,
      onResize: firstResize,
    })
    const view = computed(() =>
      html(
        title(state.value.title),
        onWindow('resize', state.value.onResize),
        block(text('Canvas')),
        ...(state.value.showStatus ? [block(text('Ready'))] : []),
      ),
    )
    const dispose = await mountHtml(view)

    expect(document.title).toBe('First')
    expect(
      [...document.body.querySelectorAll(':scope > div')].map((root) => root.textContent),
    ).toEqual(['Canvas', 'Ready'])

    window.dispatchEvent(new Event('resize'))
    state.value = {
      title: 'Second',
      showStatus: false,
      onResize: secondResize,
    }
    await flushStructuralChanges()
    window.dispatchEvent(new Event('resize'))

    expect(document.title).toBe('Second')
    expect(
      [...document.body.querySelectorAll(':scope > div')].map((root) => root.textContent),
    ).toEqual(['Canvas'])
    expect(firstResize).toHaveBeenCalledOnce()
    expect(secondResize).toHaveBeenCalledOnce()

    dispose()
  })

  it('applies reactive block class names', async () => {
    const currentClass = ref('app-shell')
    const dispose = await mountHtml(html(block(className(currentClass))))
    const root = document.body.querySelector('div')

    expect(root?.className).toBe('app-shell')

    currentClass.value = 'app-shell app-shell--paused'

    expect(root?.className).toBe('app-shell app-shell--paused')
    dispose()
  })

  it('binds DOM and window events and removes them during disposal', async () => {
    const onClick = vi.fn()
    const onResize = vi.fn()
    const dispose = await mountHtml(
      html(block(button('Build', on('click', onClick), onWindow('resize', onResize)))),
    )
    const element = document.body.querySelector('button')

    element?.dispatchEvent(new MouseEvent('click'))
    window.dispatchEvent(new Event('resize'))

    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onResize).toHaveBeenCalledTimes(1)

    dispose()
    element?.dispatchEvent(new MouseEvent('click'))
    window.dispatchEvent(new Event('resize'))

    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onResize).toHaveBeenCalledTimes(1)
  })

  it('passes window event listener options to registration and cleanup', async () => {
    const addEventListener = vi.spyOn(window, 'addEventListener')
    const removeEventListener = vi.spyOn(window, 'removeEventListener')
    const onWheel = vi.fn()
    const options = { passive: false }
    const dispose = await mountHtml(html(onWindow('wheel', onWheel, options), block()))
    const listener = addEventListener.mock.calls.find(([event]) => event === 'wheel')?.[1]

    expect(listener).toEqual(expect.any(Function))
    expect(addEventListener).toHaveBeenCalledWith('wheel', listener, options)

    dispose()

    expect(removeEventListener).toHaveBeenCalledWith('wheel', listener, options)
  })

  it('owns window events attached to every DOM DSL node type', async () => {
    const handlers = Array.from({ length: 5 }, () => vi.fn())
    const dispose = await mountHtml(
      html(
        onWindow('resize', handlers[0] as () => void),
        block(
          text('Status', onWindow('resize', handlers[2] as () => void)),
          button('Build', onWindow('resize', handlers[3] as () => void)),
          repeat(
            [],
            (_item: never) => 0,
            () => block(),
            onWindow('resize', handlers[4] as () => void),
          ),
          onWindow('resize', handlers[1] as () => void),
        ),
      ),
    )

    window.dispatchEvent(new Event('resize'))

    expect(handlers.map((handler) => handler.mock.calls.length)).toEqual([1, 1, 1, 1, 1])

    dispose()
    window.dispatchEvent(new Event('resize'))

    expect(handlers.map((handler) => handler.mock.calls.length)).toEqual([1, 1, 1, 1, 1])
  })

  it('reconciles keyed repeat entries and preserves existing DOM identity', async () => {
    const items = ref([
      { id: 1, label: 'Archer' },
      { id: 2, label: 'Mage' },
    ])
    const dispose = await mountHtml(
      html(
        block(
          repeat(
            items,
            (item) => item.id,
            (item) => block(text(item.label)),
          ),
        ),
      ),
    )
    const root = document.body.querySelector('div')
    const initialEntries = root?.querySelectorAll(':scope > div')
    const archer = initialEntries?.[0]
    const mage = initialEntries?.[1]

    items.value = [
      { id: 2, label: 'Wizard' },
      { id: 3, label: 'Knight' },
      { id: 1, label: 'Archer' },
    ]

    await flushStructuralChanges()

    const entries = root?.querySelectorAll(':scope > div')

    expect(entries).toHaveLength(3)
    expect(entries?.[0]).toBe(mage)
    expect(entries?.[0]?.textContent).toBe('Wizard')
    expect(entries?.[1]?.textContent).toBe('Knight')
    expect(entries?.[2]).toBe(archer)

    items.value.splice(0, 2)
    await flushStructuralChanges()

    expect([...(root?.querySelectorAll(':scope > div') ?? [])]).toEqual([archer])
    dispose()
  })

  it('tracks direct reactive array mutations and batches structural reconciliation', async () => {
    const items = reactive([{ id: 1, label: 'One' }])
    let renders = 0
    const dispose = await mountHtml(
      html(
        block(
          repeat(
            items,
            (item) => item.id,
            (item) => {
              renders += 1
              return block(text(item.label))
            },
          ),
        ),
      ),
    )

    items.push({ id: 2, label: 'Two' })
    items.push({ id: 3, label: 'Three' })

    expect(document.body.querySelectorAll('div > div')).toHaveLength(1)
    await flushStructuralChanges()

    expect(document.body.querySelectorAll('div > div')).toHaveLength(3)
    expect(renders).toBe(4)
    dispose()
  })

  it('cleans up removed repeat effects and window events', async () => {
    const label = ref('First')
    const items = ref([{ id: 1 }])
    const onResize = vi.fn()
    const dispose = await mountHtml(
      html(
        block(
          repeat(
            items,
            (item) => item.id,
            () => block(text(label), onWindow('resize', onResize)),
          ),
        ),
      ),
    )

    const removedText = document.body.querySelector('div > div')?.firstChild
    items.value = []
    await flushStructuralChanges()
    label.value = 'Changed'
    window.dispatchEvent(new Event('resize'))

    expect(removedText?.textContent).toBe('First')
    expect(onResize).not.toHaveBeenCalled()
    dispose()
  })

  it('mounts, updates, and disposes canvas adapters inside keyed repeats', async () => {
    const items = ref([{ id: 1, x: 1 }])
    const dispose = await mountHtml(
      html(
        block(
          repeat(
            items,
            (item) => item.id,
            (item) =>
              block(
                mountCanvas(
                  canvas(
                    rect('tile', {
                      x: item.x,
                      y: 0,
                      width: 10,
                      height: 10,
                    }),
                  ),
                ),
              ),
          ),
        ),
      ),
    )
    const canvasHandle = await vi.mocked(mountCanvasAdapter).mock.results[0]?.value

    items.value = [{ id: 1, x: 5 }]
    await flushStructuralChanges()

    expect(canvasHandle?.update).toHaveBeenCalledOnce()
    expect(document.body.querySelectorAll('canvas')).toHaveLength(1)

    items.value = []
    await flushStructuralChanges()

    expect(canvasHandle?.dispose).toHaveBeenCalledOnce()
    expect(document.body.querySelectorAll('canvas')).toHaveLength(0)
    dispose()
  })

  it('rejects duplicate reactive repeat keys before changing the DOM', async () => {
    const items = ref([{ id: 1 }, { id: 1 }])

    await expect(
      mountHtml(
        html(
          block(
            repeat(
              items,
              (item) => item.id,
              () => block(),
            ),
          ),
        ),
      ),
    ).rejects.toThrowError('repeat() received duplicate key: 1')

    expect(document.body.querySelectorAll('div > div')).toHaveLength(0)
    expect(document.body.childNodes).toHaveLength(0)
  })
})

async function flushStructuralChanges(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0))
}
