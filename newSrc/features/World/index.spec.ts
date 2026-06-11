// @vitest-environment happy-dom

import { describe, expect, it, vi } from 'vitest'
import { World } from '.'
import type { DrawGroupNode, DrawLayerNode, DrawRectNode } from '../../core'

describe('World', () => {
  it('exposes its default configuration through the model', () => {
    const world = World()

    expect(world.getDefaultConfig()).toMatchObject({
      gap: 640,
      seed: '',
      tileSize: 32,
      chunkSize: 16,
    })
  })

  it('generates viewport plus gap, exposes pixel size, and emits tile clicks', () => {
    const onClick = vi.fn()
    const world = World()

    world.setDeps({
      viewport: { width: 20, height: 10 },
      gap: 10,
      tileSize: 10,
      chunkSize: 2,
      seed: 'world-spec',
      onGeneratedWorldObjectClick: onClick,
    })

    expect(world.start()).toBe('world-spec')
    expect(world.getWorldSize()).toEqual({ width: 40, height: 30 })

    const view = world.getView() as DrawLayerNode
    const tiles = view.children.flatMap((chunk) => (chunk as DrawGroupNode).children)

    expect(tiles).toHaveLength(12)

    const firstTile = tiles[0] as DrawRectNode
    firstTile.events[0]?.handler()

    expect(onClick).toHaveBeenCalledWith({
      object: firstTile.data,
      tileX: firstTile.data && (firstTile.data as { x: number }).x,
      tileY: firstTile.data && (firstTile.data as { y: number }).y,
      terrain: firstTile.data && (firstTile.data as { terrain: string }).terrain,
    })
  })

  it('adds missing chunks when the viewport grows and keeps the seed stable', () => {
    const world = World()

    world.setDeps({
      viewport: { width: 16, height: 16 },
      gap: 0,
      tileSize: 8,
      chunkSize: 2,
      seed: 'resize-spec',
    })
    world.start()

    expect(world.getState().chunks).toHaveLength(1)

    world.resize({ width: 40, height: 24 })

    expect(world.getState().seed).toBe('resize-spec')
    expect(world.getState().chunks).toHaveLength(6)
    expect(world.getWorldSize()).toEqual({ width: 40, height: 24 })
  })
})
