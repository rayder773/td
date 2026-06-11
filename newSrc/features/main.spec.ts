// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTowerDefenceApp } from './main'
import type { DrawCanvasNode, DrawGroupNode, DrawLayerNode, DrawRectNode } from '../core'
import type { CanvasMountNode, HtmlNode } from '../core/dom'

const core = vi.hoisted(() => ({
  mountHtml: vi.fn(),
}))

vi.mock('../core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../core')>()),
  mountHtml: core.mountHtml,
}))

describe('feature composition', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('wires world, camera, AppShell, resize, wheel, and tile clicks', async () => {
    let viewport = { width: 100, height: 80 }
    let frame: FrameRequestCallback | undefined
    let mountedView: HtmlNode | undefined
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
    const app = createTowerDefenceApp(
      {
        gap: 20,
        tileSize: 10,
        chunkSize: 4,
        seed: 'integration-spec',
      },
      {
        getViewportSize: () => viewport,
      },
    )

    await app.start()

    expect(app.world.getWorldSize()).toEqual({ width: 140, height: 120 })
    expect(app.camera.getState()).toMatchObject({
      viewportWidth: 100,
      viewportHeight: 80,
    })

    const wheel = mountedView?.windowEvents.find((event) => event.event === 'wheel')
    wheel?.handler({
      deltaX: 999,
      deltaY: 999,
      preventDefault: vi.fn(),
    } as unknown as WheelEvent)
    frame?.(0)

    expect(app.camera.getState()).toMatchObject({ x: 40, y: 40 })
    expect(getDrawing(mountedView).scene[0]).toMatchObject({ x: -40, y: -40 })

    const worldLayer = app.world.getView() as DrawLayerNode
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

    viewport = { width: 160, height: 100 }
    mountedView?.windowEvents
      .find((event) => event.event === 'resize')
      ?.handler(new Event('resize'))

    expect(app.world.getWorldSize()).toEqual({ width: 200, height: 140 })
    expect(app.camera.getState()).toMatchObject({
      x: 40,
      y: 40,
      viewportWidth: 160,
      viewportHeight: 100,
    })

    app.stop()

    expect(dispose).toHaveBeenCalledOnce()
  })
})

function getDrawing(view: HtmlNode | undefined): DrawCanvasNode {
  const canvasMount = view?.roots[0]?.children[0] as CanvasMountNode
  const source = canvasMount.source

  if (typeof source === 'function') {
    return source()
  }

  if (typeof source === 'object' && source !== null && 'value' in source) {
    return source.value
  }

  return source
}
