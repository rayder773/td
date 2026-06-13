function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function clamp01(value: number): number {
  return clamp(value, 0, 1)
}

type AnimationFrameThrottle = {
  (deltaX: number, deltaY: number): void
  cancel: () => void
}

function createAnimationFrameThrottle(
  callback: (deltaX: number, deltaY: number) => void,
): AnimationFrameThrottle {
  let pendingX = 0
  let pendingY = 0
  let frameId: number | null = null

  const schedule = (deltaX: number, deltaY: number): void => {
    pendingX += deltaX
    pendingY += deltaY

    if (frameId !== null) {
      return
    }

    frameId = window.requestAnimationFrame(() => {
      const deltaXToFlush = pendingX
      const deltaYToFlush = pendingY

      pendingX = 0
      pendingY = 0
      frameId = null
      callback(deltaXToFlush, deltaYToFlush)
    })
  }

  schedule.cancel = (): void => {
    pendingX = 0
    pendingY = 0

    if (frameId !== null) {
      window.cancelAnimationFrame(frameId)
      frameId = null
    }
  }

  return schedule
}

export { clamp, clamp01, createAnimationFrameThrottle }
export type { AnimationFrameThrottle }
