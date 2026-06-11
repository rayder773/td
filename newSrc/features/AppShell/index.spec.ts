// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppShell } from '.'
import type {
  CanvasMountNode,
  DrawCanvasNode,
  DrawGroupNode,
  DrawLayerNode,
  DrawRectNode,
  ReactiveSource,
} from '../../core'
import type { HtmlNode } from '../../core/dom'
import type { WindowEventDescriptor } from '../../core/dom'

const core = vi.hoisted(() => ({
  mountHtml: vi.fn(),
}))

vi.mock('../../core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../core')>()),
  mountHtml: core.mountHtml,
}))

describe('AppShell', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('mounts HTML and composes the world through the camera transform', async () => {
    setViewportSize(320, 200)
    let frame: FrameRequestCallback | undefined
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frame = callback
      return 1
    })
    const dispose = vi.fn()
    let mountedView: ReactiveSource<HtmlNode> | undefined
    core.mountHtml.mockImplementationOnce(async (source) => {
      mountedView = source
      return dispose
    })
    const shell = AppShell({
      title: 'Spec Defence',
    })
    shell.world.setDeps({
      gap: 20,
      tileSize: 10,
      chunkSize: 4,
      seed: 'app-shell-spec',
    })

    await shell.start()

    const view = resolveSource(mountedView ?? shell.getView())
    const canvasMount = view.roots[0]?.children[0] as CanvasMountNode
    const drawing = resolveSource(canvasMount.source)

    expect(resolveSource(view.title ?? '')).toBe('Spec Defence')
    expect(view.roots[0]?.className).toBe('app-shell')
    expect(drawing.scene[0]).toMatchObject({
      type: 'group',
      key: 'camera',
    })
    expect(resolveSource(canvasMount.options.width ?? 0)).toBe(320)

    shell.setDeps({ title: 'Updated Defence' })

    expect(resolveSource(resolveSource(mountedView ?? view).title ?? '')).toBe('Updated Defence')

    dispatchWindowEvent(view.windowEvents, 'wheel', createWheelEvent(30, 20))
    frame?.(0)

    expect(resolveSource(canvasMount.source).scene[0]).toMatchObject({
      x: -30,
      y: -20,
    })

    shell.stop()

    expect(dispose).toHaveBeenCalledOnce()
  })

  it('wires world, camera, resize, wheel, and tile clicks', async () => {
    setViewportSize(100, 80)
    let frame: FrameRequestCallback | undefined
    let mountedView: ReactiveSource<HtmlNode> | undefined
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frame = callback
      return 1
    })
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const dispose = vi.fn()
    core.mountHtml.mockImplementationOnce(async (view) => {
      mountedView = view
      return dispose
    })
    const shell = AppShell()
    shell.world.setDeps({
      gap: 20,
      tileSize: 10,
      chunkSize: 4,
      seed: 'integration-spec',
    })

    await shell.start()

    expect(shell.world.getWorldSize()).toEqual({ width: 140, height: 120 })
    expect(shell.camera.getState()).toMatchObject({
      viewportWidth: 100,
      viewportHeight: 80,
    })

    dispatchWindowEvent(
      resolveSource(mountedView)?.windowEvents ?? [],
      'wheel',
      createWheelEvent(999, 999),
    )
    frame?.(0)

    expect(shell.camera.getState()).toMatchObject({ x: 40, y: 40 })
    expect(getDrawing(resolveSource(mountedView)).scene[0]).toMatchObject({ x: -40, y: -40 })

    const worldLayer = shell.world.getView() as DrawLayerNode
    const firstChunk = worldLayer.children[0] as DrawGroupNode
    const firstTile = firstChunk.children[0] as DrawRectNode
    firstTile.events[0]?.handler()

    expect(log).toHaveBeenCalledWith(
      'World tile clicked',
      expect.objectContaining({
        tileX: 0,
        tileY: 0,
      }),
    )

    setViewportSize(160, 100)
    dispatchWindowEvent(
      resolveSource(mountedView)?.windowEvents ?? [],
      'resize',
      new UIEvent('resize'),
    )

    expect(shell.world.getWorldSize()).toEqual({ width: 200, height: 140 })
    expect(shell.camera.getState()).toMatchObject({
      x: 40,
      y: 40,
      viewportWidth: 160,
      viewportHeight: 100,
    })

    shell.stop()

    expect(dispose).toHaveBeenCalledOnce()
  })

  it('rolls back lifecycle state when mounting fails', async () => {
    core.mountHtml.mockRejectedValueOnce(new Error('mount failed'))
    const shell = AppShell()

    await expect(shell.start()).rejects.toThrow('mount failed')
  })
})

function resolveSource<T>(source: T | Readonly<{ value: T }> | (() => T)): T {
  if (typeof source === 'function') {
    return (source as () => T)()
  }

  if (typeof source === 'object' && source !== null && 'value' in source) {
    return source.value
  }

  return source
}

function getDrawing(view: HtmlNode | undefined): DrawCanvasNode {
  const canvasMount = view?.roots[0]?.children[0] as CanvasMountNode

  return resolveSource(canvasMount.source)
}

function setViewportSize(width: number, height: number): void {
  Object.defineProperties(window, {
    innerWidth: { configurable: true, value: width },
    innerHeight: { configurable: true, value: height },
  })
}

function createWheelEvent(deltaX: number, deltaY: number): WheelEvent {
  return {
    deltaX,
    deltaY,
    preventDefault: vi.fn(),
  } as unknown as WheelEvent
}

function dispatchWindowEvent<K extends keyof WindowEventMap>(
  descriptors: readonly WindowEventDescriptor[],
  eventName: K,
  event: WindowEventMap[K],
): void {
  for (const descriptor of descriptors) {
    if (descriptor.event === eventName) {
      descriptor.handler(event)
    }
  }
}
