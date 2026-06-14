import { describe, expect, it, vi } from 'vitest'
import { CameraDirector } from '.'
import type { CameraDirectorDeps } from '.'

describe('CameraDirector', () => {
  it('при старте направляет камеру на начальную цель', () => {
    const centerOnRect = vi.fn()
    const target = { x: 100, y: 60, width: 40, height: 40 }
    const feature = createFeature({
      getInitialTarget: () => target,
      centerOnRect,
    })

    feature.start()

    expect(centerOnRect).toHaveBeenCalledOnce()
    expect(centerOnRect).toHaveBeenCalledWith(target)
  })

  it('ничего не делает, если начальная цель отсутствует', () => {
    const centerOnRect = vi.fn()
    const feature = createFeature({
      getInitialTarget: () => null,
      centerOnRect,
    })

    feature.start()

    expect(centerOnRect).not.toHaveBeenCalled()
  })
})

function createFeature(deps: Partial<CameraDirectorDeps> = {}) {
  return CameraDirector({
    getInitialTarget: deps.getInitialTarget ?? (() => null),
    centerOnRect: deps.centerOnRect ?? (() => undefined),
  })
}
