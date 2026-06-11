// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAnimationFrameThrottle } from './utils'

describe('createAnimationFrameThrottle', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('accumulates values and flushes once per animation frame', () => {
    let frame: FrameRequestCallback | undefined
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frame = callback
      return 7
    })
    const flush = vi.fn()
    const schedule = createAnimationFrameThrottle(flush)

    schedule(10, 4)
    schedule(5, -1)

    expect(window.requestAnimationFrame).toHaveBeenCalledOnce()
    expect(flush).not.toHaveBeenCalled()

    frame?.(0)

    expect(flush).toHaveBeenCalledWith(15, 3)
  })

  it('cancels a pending frame and discards its accumulated value', () => {
    vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(9)
    const cancelAnimationFrame = vi
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation(() => undefined)
    const schedule = createAnimationFrameThrottle(vi.fn())

    schedule(5, 0)
    schedule.cancel()

    expect(cancelAnimationFrame).toHaveBeenCalledWith(9)
  })
})
