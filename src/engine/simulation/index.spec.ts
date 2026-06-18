import { describe, expect, it, vi } from 'vitest'
import { GameLoop } from '.'
import type { GameLoopDeps } from '.'

describe('GameLoop', () => {
  it('starts from a clean run state, ticks systems, and schedules the next frame', () => {
    const harness = createHarness(10)
    const loop = GameLoop(harness.deps)
    const system = vi.fn()

    loop.register(system)
    loop.start()

    expect(loop.getState()).toMatchObject({
      isRunning: true,
      isPaused: false,
      frame: 0,
      elapsedMs: 0,
    })
    expect(harness.scheduledFrames()).toBe(1)

    harness.flushFrame(26)

    expect(system).toHaveBeenCalledWith({
      deltaMs: 16,
      scaledDeltaMs: 16,
      elapsedMs: 16,
      frame: 1,
      timestamp: 26,
    })
    expect(loop.getState()).toMatchObject({
      frame: 1,
      elapsedMs: 16,
    })
    expect(harness.scheduledFrames()).toBe(1)
  })

  it('is idempotent across start, stop, pause, and resume calls', () => {
    const harness = createHarness(0)
    const loop = GameLoop(harness.deps)
    const system = vi.fn()

    loop.register(system)
    loop.start()
    loop.start()

    expect(harness.scheduledFrames()).toBe(1)

    loop.pause()
    loop.pause()

    expect(loop.getState()).toMatchObject({ isRunning: true, isPaused: true })
    expect(harness.cancelFrame).toHaveBeenCalledOnce()
    expect(harness.scheduledFrames()).toBe(0)

    harness.setNow(100)
    loop.resume()
    loop.resume()

    expect(loop.getState()).toMatchObject({ isRunning: true, isPaused: false })
    expect(harness.scheduledFrames()).toBe(1)

    harness.flushFrame(116)

    expect(system).toHaveBeenLastCalledWith(expect.objectContaining({ deltaMs: 16 }))

    loop.stop()
    loop.stop()

    expect(loop.getState()).toMatchObject({ isRunning: false, isPaused: false })
    expect(harness.cancelFrame).toHaveBeenCalledTimes(2)
  })

  it('does not tick while paused and resets the timestamp on resume', () => {
    const harness = createHarness(0)
    const loop = GameLoop(harness.deps)
    const system = vi.fn()

    loop.register(system)
    loop.start()
    loop.pause()
    harness.setNow(1_000)
    loop.resume()
    harness.flushFrame(1_020)

    expect(system).toHaveBeenCalledWith(expect.objectContaining({ deltaMs: 20 }))
    expect(loop.getState()).toMatchObject({ frame: 1, elapsedMs: 20 })
  })

  it('clamps large frame gaps and applies simulation speed to elapsed time', () => {
    const harness = createHarness(0)
    const loop = GameLoop(harness.deps)
    const system = vi.fn()

    loop.setMaxDeltaMs(50)
    loop.setSpeed(0.5)
    loop.register(system)
    loop.start()
    harness.flushFrame(1_000)

    expect(system).toHaveBeenCalledWith(
      expect.objectContaining({
        deltaMs: 50,
        scaledDeltaMs: 25,
        elapsedMs: 25,
      }),
    )
    expect(loop.getState()).toMatchObject({
      elapsedMs: 25,
      speed: 0.5,
      maxDeltaMs: 50,
    })
  })

  it('preserves raw frame delta when speed is 0 but freezes scaled time', () => {
    const harness = createHarness(0)
    const loop = GameLoop(harness.deps)
    const system = vi.fn()

    loop.setSpeed(0)
    loop.register(system)
    loop.start()
    harness.flushFrame(30)

    expect(system).toHaveBeenCalledWith(
      expect.objectContaining({
        deltaMs: 30,
        scaledDeltaMs: 0,
        elapsedMs: 0,
      }),
    )
  })

  it('calls registered systems in order and snapshots the list for the current frame', () => {
    const harness = createHarness(0)
    const loop = GameLoop(harness.deps)
    const calls: string[] = []
    const lateSystem = vi.fn(() => calls.push('late'))

    loop.register(() => {
      calls.push('first')
      loop.register(lateSystem)
    })
    loop.register(() => calls.push('second'))
    loop.start()
    harness.flushFrame(16)

    expect(calls).toEqual(['first', 'second'])
    expect(lateSystem).not.toHaveBeenCalled()

    harness.flushFrame(32)

    expect(calls).toEqual(['first', 'second', 'first', 'second', 'late'])
  })

  it('unregisters systems with an idempotent disposer', () => {
    const harness = createHarness(0)
    const loop = GameLoop(harness.deps)
    const system = vi.fn()
    const unregister = loop.register(system)

    loop.start()
    unregister()
    unregister()
    harness.flushFrame(16)

    expect(system).not.toHaveBeenCalled()
  })

  it('keeps registered systems across stop and resets run counters on restart', () => {
    const harness = createHarness(0)
    const loop = GameLoop(harness.deps)
    const system = vi.fn()

    loop.register(system)
    loop.start()
    harness.flushFrame(16)
    loop.stop()
    harness.setNow(100)
    loop.start()
    harness.flushFrame(120)

    expect(system).toHaveBeenNthCalledWith(1, expect.objectContaining({ frame: 1, elapsedMs: 16 }))
    expect(system).toHaveBeenNthCalledWith(2, expect.objectContaining({ frame: 1, elapsedMs: 20 }))
    expect(loop.getState()).toMatchObject({ frame: 1, elapsedMs: 20 })
  })

  it('stops and rethrows when a system fails', () => {
    const harness = createHarness(0)
    const loop = GameLoop(harness.deps)
    const error = new Error('tick failed')

    loop.register(() => {
      throw error
    })
    loop.start()

    expect(() => harness.flushFrame(16)).toThrow(error)
    expect(loop.getState()).toMatchObject({ isRunning: false, isPaused: false })
    expect(harness.scheduledFrames()).toBe(0)
  })

  it('rejects invalid speed and max delta values', () => {
    const loop = GameLoop(createHarness().deps)

    expect(() => loop.setSpeed(-1)).toThrow('speed')
    expect(() => loop.setSpeed(Number.NaN)).toThrow('finite number')
    expect(() => loop.setMaxDeltaMs(0)).toThrow('maxDeltaMs')
    expect(() => loop.setMaxDeltaMs(Number.POSITIVE_INFINITY)).toThrow('finite number')
  })
})

function createHarness(initialNow = 0): {
  deps: GameLoopDeps
  cancelFrame: ReturnType<typeof vi.fn>
  setNow: (value: number) => void
  flushFrame: (timestamp: number) => void
  scheduledFrames: () => number
} {
  let now = initialNow
  let nextFrameId = 1
  const frames = new Map<number, FrameRequestCallback>()
  const requestFrame = vi.fn((callback: FrameRequestCallback) => {
    const frameId = nextFrameId

    nextFrameId += 1
    frames.set(frameId, callback)

    return frameId
  })
  const cancelFrame = vi.fn((frameId: number) => {
    frames.delete(frameId)
  })

  return {
    deps: {
      requestFrame,
      cancelFrame,
      now: () => now,
    },
    cancelFrame,
    setNow(value): void {
      now = value
    },
    flushFrame(timestamp): void {
      const [frameId, callback] = [...frames.entries()][0] ?? []

      if (frameId === undefined || callback === undefined) {
        throw new Error('No frame is scheduled')
      }

      frames.delete(frameId)
      callback(timestamp)
    },
    scheduledFrames(): number {
      return frames.size
    },
  }
}
