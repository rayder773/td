// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest'
import { Camera } from '.'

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

    const wheel = camera.getView().find((entry) => entry.event === 'wheel')
    const firstEvent = createWheelEvent(120, 70)
    const secondEvent = createWheelEvent(120, 70)

    wheel?.handler(firstEvent)
    wheel?.handler(secondEvent)

    expect(firstEvent.preventDefault).toHaveBeenCalledOnce()
    expect(wheel?.options).toEqual({ passive: false })
    expect(frames).toHaveLength(1)

    frames[0]?.(0)

    expect(camera.getState()).toMatchObject({ x: 200, y: 120 })
    expect(camera.screenPointToWorldPoint({ x: 5, y: 7 })).toEqual({ x: 205, y: 127 })
  })

  it('resizes dependencies before clamping and cancels a pending frame on stop', () => {
    const cancelAnimationFrame = vi
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation(() => undefined)
    vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(42)
    const onViewportResize = vi.fn()
    const camera = Camera()

    camera.setDeps({
      getWorldSize: () => ({ width: 200, height: 160 }),
      getViewportSize: () => ({ width: 100, height: 80 }),
      onViewportResize,
    })
    camera.start()
    camera.pan(100, 80)

    camera
      .getView()
      .find((entry) => entry.event === 'wheel')
      ?.handler(createWheelEvent(1, 2))
    camera.resize(180, 140)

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
})

function createWheelEvent(deltaX: number, deltaY: number): WheelEvent {
  return {
    deltaX,
    deltaY,
    preventDefault: vi.fn(),
  } as unknown as WheelEvent
}
