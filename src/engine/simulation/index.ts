export type GameLoopTick = {
  deltaMs: number
  scaledDeltaMs: number
  elapsedMs: number
  frame: number
  timestamp: number
}

export type GameLoopSystem = (tick: GameLoopTick) => void

export type GameLoopDeps = {
  requestFrame: (callback: FrameRequestCallback) => number
  cancelFrame: (frameId: number) => void
  now: () => number
}

export type GameLoopState = {
  isRunning: boolean
  isPaused: boolean
  frame: number
  elapsedMs: number
  speed: number
  maxDeltaMs: number
}

export type GameLoopModel = {
  setDeps: (deps: Partial<GameLoopDeps>) => void
  start: () => void
  stop: () => void
  pause: () => void
  resume: () => void
  setSpeed: (speed: number) => void
  setMaxDeltaMs: (maxDeltaMs: number) => void
  register: (system: GameLoopSystem) => () => void
  getState: () => Readonly<GameLoopState>
}

export function GameLoop(initialDeps: Partial<GameLoopDeps> = {}): GameLoopModel {
  let deps: GameLoopDeps = {
    ...createDefaultDeps(),
    ...initialDeps,
  }
  const state: GameLoopState = {
    isRunning: false,
    isPaused: false,
    frame: 0,
    elapsedMs: 0,
    speed: 1,
    maxDeltaMs: 100,
  }
  const systems = new Set<GameLoopSystem>()
  let frameId: number | null = null
  let lastTimestamp: number | null = null

  function scheduleFrame(): void {
    if (!state.isRunning || state.isPaused || frameId !== null) {
      return
    }

    frameId = deps.requestFrame(runFrame)
  }

  function cancelScheduledFrame(): void {
    if (frameId === null) {
      return
    }

    deps.cancelFrame(frameId)
    frameId = null
  }

  function runFrame(timestamp: number): void {
    frameId = null

    if (!state.isRunning || state.isPaused) {
      return
    }

    const previousTimestamp = lastTimestamp ?? timestamp
    const deltaMs = Math.min(Math.max(0, timestamp - previousTimestamp), state.maxDeltaMs)
    const scaledDeltaMs = deltaMs * state.speed

    lastTimestamp = timestamp
    state.frame += 1
    state.elapsedMs += scaledDeltaMs

    const tick: GameLoopTick = {
      deltaMs,
      scaledDeltaMs,
      elapsedMs: state.elapsedMs,
      frame: state.frame,
      timestamp,
    }

    try {
      for (const system of [...systems]) {
        system(tick)
      }
    } catch (error) {
      state.isRunning = false
      state.isPaused = false
      lastTimestamp = null
      cancelScheduledFrame()
      throw error
    }

    scheduleFrame()
  }

  return {
    setDeps(nextDeps): void {
      deps = {
        ...deps,
        ...nextDeps,
      }
    },
    start(): void {
      if (state.isRunning) {
        return
      }

      state.isRunning = true
      state.isPaused = false
      state.frame = 0
      state.elapsedMs = 0
      lastTimestamp = deps.now()
      scheduleFrame()
    },
    stop(): void {
      if (!state.isRunning && frameId === null) {
        return
      }

      cancelScheduledFrame()
      state.isRunning = false
      state.isPaused = false
      lastTimestamp = null
    },
    pause(): void {
      if (!state.isRunning || state.isPaused) {
        return
      }

      cancelScheduledFrame()
      state.isPaused = true
      lastTimestamp = null
    },
    resume(): void {
      if (!state.isRunning || !state.isPaused) {
        return
      }

      state.isPaused = false
      lastTimestamp = deps.now()
      scheduleFrame()
    },
    setSpeed(speed): void {
      assertFiniteNumber(speed, 'speed')

      if (speed < 0) {
        throw new Error('GameLoop speed must be greater than or equal to 0')
      }

      state.speed = speed
    },
    setMaxDeltaMs(maxDeltaMs): void {
      assertFiniteNumber(maxDeltaMs, 'maxDeltaMs')

      if (maxDeltaMs <= 0) {
        throw new Error('GameLoop maxDeltaMs must be greater than 0')
      }

      state.maxDeltaMs = maxDeltaMs
    },
    register(system): () => void {
      systems.add(system)

      return () => {
        systems.delete(system)
      }
    },
    getState(): Readonly<GameLoopState> {
      return state
    },
  }
}

function assertFiniteNumber(value: number, name: string): void {
  if (!Number.isFinite(value)) {
    throw new Error(`GameLoop ${name} must be a finite number`)
  }
}

function createDefaultDeps(): GameLoopDeps {
  return {
    requestFrame: (callback) => {
      if (typeof window !== 'undefined' && window.requestAnimationFrame !== undefined) {
        return window.requestAnimationFrame(callback)
      }

      return setTimeout(() => callback(performance.now()), 16) as unknown as number
    },
    cancelFrame: (frameId) => {
      if (typeof window !== 'undefined' && window.cancelAnimationFrame !== undefined) {
        window.cancelAnimationFrame(frameId)
        return
      }

      clearTimeout(frameId as unknown as ReturnType<typeof setTimeout>)
    },
    now: () => performance.now(),
  }
}
