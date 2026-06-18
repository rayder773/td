// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest'
import { drawView, htmlView } from '../../core/testing'
import { AppShell } from '.'
import type {
  CanvasMountNode,
  DrawCanvasNode,
  DrawGroupNode,
  DrawLayerNode,
  DrawRectNode,
  ReactiveSource,
} from '../../core'
import type { HtmlNode, WindowEventDescriptor } from '../../core/dom'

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

    expect(shell.simulation.getState()).toMatchObject({ isRunning: true })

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

    const initialCameraPosition = {
      x: shell.camera.getState().x,
      y: shell.camera.getState().y,
    }
    dispatchWindowEvent(view.windowEvents, 'wheel', createWheelEvent(30, 20))
    frame?.(0)

    const worldSize = shell.world.getWorldSize()
    expect(resolveSource(canvasMount.source).scene[0]).toMatchObject({
      x: -Math.min(initialCameraPosition.x + 30, worldSize.width - 320),
      y: -Math.min(initialCameraPosition.y + 20, worldSize.height - 200),
    })

    shell.stop()

    expect(shell.simulation.getState()).toMatchObject({ isRunning: false })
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
    expect(shell.waves.getState()).toMatchObject({ spawnedCount: 1, status: 'running' })
    expect(shell.monsters.getState().monsters).toHaveLength(1)
    expect(shell.camera.getState()).toMatchObject({
      viewportWidth: 100,
      viewportHeight: 80,
    })

    const freeTile = findFreeTile(shell)
    expect(
      shell.navigationMap.findPath({
        start: freeTile,
        goal: freeTile,
      }),
    ).toEqual({
      ok: true,
      path: [freeTile],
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

  it('composes the BuildMode canvas layer and bottom build panel', async () => {
    setViewportSize(100, 80)
    core.mountHtml.mockImplementationOnce(async () => vi.fn())
    const shell = AppShell() as ReturnType<typeof AppShell> & {
      buildMode: {
        getView(): {
          drawPreview: DrawLayerNode
          htmlBuildPanel: HtmlNode['roots'][number]
        }
      }
    }

    await shell.start()

    const view = shell.getView()
    const drawing = getDrawing(view)
    const cameraGroup = drawing.scene[0] as DrawGroupNode
    const buildMode = shell.buildMode.getView()
    const htmlSurface = view.roots[0]?.children[1]

    expect(cameraGroup.children).toContain(shell.structures.getView())
    expect(cameraGroup.children).toContain(shell.monsters.getView())
    expect(cameraGroup.children).toContain(buildMode.drawPreview)
    expect(htmlSurface).toMatchObject({ type: 'block', className: 'html-surface' })

    if (htmlSurface?.type !== 'block') {
      throw new Error('AppShell HTML surface was not found')
    }

    expect(htmlSurface.children).toContain(buildMode.htmlBuildPanel)

    shell.stop()
  })

  it('при старте направляет камеру на Stronghold', async () => {
    setViewportSize(100, 80)
    core.mountHtml.mockImplementationOnce(async () => vi.fn())
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    const shell = AppShell()
    shell.world.setDeps({
      gap: 200,
      tileSize: 10,
      chunkSize: 4,
      seed: 'stronghold-focus-spec',
    })

    await shell.start()

    const strongholdRect = shell.stronghold.getWorldRect()

    expect(strongholdRect).not.toBeNull()

    if (strongholdRect === null) {
      throw new Error('Stronghold was not placed')
    }

    expect(shell.camera.getState()).toMatchObject({
      x: strongholdRect.x + strongholdRect.width / 2 - 50,
      y: strongholdRect.y + strongholdRect.height / 2 - 40,
    })

    shell.stop()
  })

  it('routes tile clicks to World only while no building is selected', async () => {
    setViewportSize(100, 80)
    core.mountHtml.mockImplementationOnce(async () => vi.fn())
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const shell = AppShell() as ReturnType<typeof AppShell> & {
      buildMode: {
        getView(): {
          drawPreview: DrawLayerNode & {
            events: Array<{
              event: string
              handler: (context: { point: { x: number; y: number } }) => void
            }>
          }
          htmlBuildPanel: HtmlNode['roots'][number]
        }
      }
    }

    await shell.start()

    const worldLayer = shell.world.getView() as DrawLayerNode
    const firstChunk = worldLayer.children[0] as DrawGroupNode
    const firstTile = firstChunk.children[0] as DrawRectNode
    firstTile.events[0]?.handler()

    expect(log).toHaveBeenCalledWith('World tile clicked', expect.anything())

    const buildableTile = worldLayer.children
      .flatMap((chunk) => (chunk as DrawGroupNode).children)
      .find((tile) => {
        const data = (tile as DrawRectNode<{ x: number; y: number; terrain: string }>).data

        return (
          data !== undefined &&
          ['grass', 'forest', 'sand', 'path'].includes(data.terrain) &&
          !shell.structures.isOccupied(data)
        )
      }) as DrawRectNode<{ x: number; y: number }> | undefined

    expect(buildableTile).toBeDefined()

    const buildMode = shell.buildMode.getView()
    const cameraState = shell.camera.getState()
    htmlView(buildMode.htmlBuildPanel).getByRole('button', { name: 'Стена' }).click()
    drawView(shell.buildMode.getView().drawPreview).pointerMove({
      x: (buildableTile?.data?.x ?? 0) * shell.world.getWorldConfig().tileSize - cameraState.x,
      y: (buildableTile?.data?.y ?? 0) * shell.world.getWorldConfig().tileSize - cameraState.y,
    })

    expect(shell.buildMode.getView().drawPreview.children).toHaveLength(1)

    const placementClick = shell.buildMode
      .getView()
      .drawPreview.events.find((event) => event.event === 'click')
    const tileSize = shell.world.getWorldConfig().tileSize

    placementClick?.handler({
      point: {
        x: (buildableTile?.data?.x ?? 0) * tileSize - cameraState.x,
        y: (buildableTile?.data?.y ?? 0) * tileSize - cameraState.y,
      },
    })

    expect(shell.structures.getState().structures).toContainEqual(
      expect.objectContaining({
        definitionId: 'wall',
        footprintTiles: [
          {
            x: buildableTile?.data?.x,
            y: buildableTile?.data?.y,
          },
        ],
      }),
    )
    expect(shell.structures.isOccupied(buildableTile?.data ?? { x: -1, y: -1 })).toBe(true)

    shell.stop()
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

function findFreeTile(shell: ReturnType<typeof AppShell>): { x: number; y: number } {
  const { bounds } = shell.world.getWorldConfig()

  for (let y = 0; y < bounds.heightTiles; y += 1) {
    for (let x = 0; x < bounds.widthTiles; x += 1) {
      const tile = { x, y }

      if (shell.world.getTerrainAtTile(x, y) !== null && !shell.structures.isOccupied(tile)) {
        return tile
      }
    }
  }

  throw new Error('Expected at least one free tile')
}
