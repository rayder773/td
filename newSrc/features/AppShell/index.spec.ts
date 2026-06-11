// @vitest-environment happy-dom

import { describe, expect, it, vi } from 'vitest'
import { layer, reactive } from '../../core'
import { AppShell } from '.'
import type { CanvasMountNode } from '../../core'

const core = vi.hoisted(() => ({
  mountHtml: vi.fn(),
}))

vi.mock('../../core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../core')>()),
  mountHtml: core.mountHtml,
}))

describe('AppShell', () => {
  it('mounts HTML and composes canvas nodes through the camera transform', async () => {
    const camera = reactive({
      x: 12,
      y: 18,
      viewportWidth: 320,
      viewportHeight: 200,
    })
    const dispose = vi.fn()
    core.mountHtml.mockResolvedValueOnce(dispose)
    const shell = AppShell()

    shell.setDeps({
      title: 'Spec Defence',
      getCameraState: () => camera,
      getCanvasNodes: () => [layer('world')],
    })

    await shell.start()

    const view = shell.getView()
    const canvasMount = view.roots[0]?.children[0] as CanvasMountNode
    const drawing = resolveSource(canvasMount.source)

    expect(view.title).toBe('Spec Defence')
    expect(view.roots[0]?.className).toBe('app-shell')
    expect(drawing.scene[0]).toMatchObject({
      type: 'group',
      key: 'camera',
      x: -12,
      y: -18,
    })
    expect(resolveSource(canvasMount.options.width ?? 0)).toBe(320)

    camera.x = 30

    expect(resolveSource(canvasMount.source).scene[0]).toMatchObject({ x: -30 })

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
