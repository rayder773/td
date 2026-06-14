// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest'
import { Camera } from '.'
import type { WindowEventDescriptor } from '../../core/dom'

describe('Camera', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('batches wheel movement, clamps to world bounds, and transforms points', () => {
    const frames: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frames.push(callback)
      return frames.length
    })
    const camera = Camera()

    camera.setDeps({
      getWorldSize: () => ({ width: 300, height: 200 }),
      getViewportSize: () => ({ width: 100, height: 80 }),
    })
    camera.start()

    const firstEvent = createWheelEvent(120, 70)
    const secondEvent = createWheelEvent(120, 70)

    dispatchWindowEvent(camera.getView(), 'wheel', firstEvent)
    dispatchWindowEvent(camera.getView(), 'wheel', secondEvent)

    expect(firstEvent.preventDefault).toHaveBeenCalledOnce()
    expect(camera.getView().filter((entry) => entry.event === 'wheel')).toEqual([
      expect.objectContaining({ options: { passive: false } }),
    ])
    expect(frames).toHaveLength(1)

    frames[0]?.(0)

    expect(camera.getState()).toMatchObject({ x: 200, y: 120 })
    expect(camera.screenPointToWorldPoint({ x: 5, y: 7 })).toEqual({ x: 205, y: 127 })
  })

  it('resizes dependencies before clamping and cancels a pending frame on stop', () => {
    let viewport = { width: 100, height: 80 }
    let frame: FrameRequestCallback | undefined
    const cancelAnimationFrame = vi
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation(() => undefined)
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frame = callback
      return 42
    })
    const onViewportResize = vi.fn()
    const camera = Camera()

    camera.setDeps({
      getWorldSize: () => ({ width: 200, height: 160 }),
      getViewportSize: () => viewport,
      onViewportResize,
    })
    camera.start()
    dispatchWindowEvent(camera.getView(), 'wheel', createWheelEvent(100, 80))
    frame?.(0)
    dispatchWindowEvent(camera.getView(), 'wheel', createWheelEvent(1, 2))
    viewport = { width: 180, height: 140 }
    dispatchWindowEvent(camera.getView(), 'resize', new UIEvent('resize'))

    expect(onViewportResize).toHaveBeenLastCalledWith({ width: 180, height: 140 })
    expect(camera.getState()).toMatchObject({
      x: 20,
      y: 20,
      viewportWidth: 180,
      viewportHeight: 140,
    })

    camera.stop()

    expect(cancelAnimationFrame).toHaveBeenCalledWith(42)
  })

  it('центрирует viewport на прямоугольнике мира с учетом границ', () => {
    const camera = Camera()

    camera.setDeps({
      getWorldSize: () => ({ width: 500, height: 300 }),
      getViewportSize: () => ({ width: 100, height: 80 }),
    })
    camera.start()

    camera.centerOnRect({ x: 200, y: 120, width: 40, height: 20 })

    expect(camera.getState()).toMatchObject({ x: 170, y: 90 })

    camera.centerOnRect({ x: 480, y: 290, width: 20, height: 10 })

    expect(camera.getState()).toMatchObject({ x: 400, y: 220 })
  })
})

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
