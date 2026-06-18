import { describe, expect, it, vi } from 'vitest'
import { NavigationMap } from '.'
import type { NavigationMapDeps, NavigationMapModel } from '.'
import type { PathfindingAdapter, PathfindingRequest, PathfindingResult } from '../../engine/navigation'
import type { TerrainType } from '../World/definitions'

describe('NavigationMap', () => {
  it('строит путь по terrain grid через pathfinding adapter', () => {
    const adapter = createAdapter({
      ok: true,
      path: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
    })
    const feature = createFeature({
      pathfindingAdapter: adapter,
      getWorldConfig: () => createWorldConfig(2, 1),
      getTerrainAtTile: createTerrainGetter([['grass', 'path']]),
    })

    expect(
      feature.findPath({
        start: { x: 0, y: 0 },
        goal: { x: 1, y: 0 },
      }),
    ).toEqual({
      ok: true,
      path: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
    })
    expect(adapter.findPath).toHaveBeenCalledWith(
      expect.objectContaining({
        width: 2,
        height: 1,
        acceptablePoints: [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
        ],
        costs: [],
      }),
    )
  })

  it('блокирует terrain из movement rules', () => {
    const adapter = createAdapter({ ok: false, reason: 'no-path' })
    const feature = createFeature({
      pathfindingAdapter: adapter,
      getTerrainAtTile: createTerrainGetter([['grass', 'water', 'grass']]),
    })

    feature.findPath({
      start: { x: 0, y: 0 },
      goal: { x: 2, y: 0 },
      blockedTerrain: ['water'],
    })

    expect(adapter.findPath).toHaveBeenCalledWith(
      expect.objectContaining({
        acceptablePoints: [
          { x: 0, y: 0 },
          { x: 2, y: 0 },
        ],
      }),
    )
  })

  it('блокирует клетки, занятые структурами', () => {
    const adapter = createAdapter({ ok: false, reason: 'no-path' })
    const feature = createFeature({
      pathfindingAdapter: adapter,
      getTerrainAtTile: createTerrainGetter([['grass', 'grass', 'grass']]),
      isOccupied: (tile) => tile.x === 1 && tile.y === 0,
    })

    feature.findPath({
      start: { x: 0, y: 0 },
      goal: { x: 2, y: 0 },
    })

    expect(adapter.findPath).toHaveBeenCalledWith(
      expect.objectContaining({
        acceptablePoints: [
          { x: 0, y: 0 },
          { x: 2, y: 0 },
        ],
      }),
    )
  })

  it('учитывает terrainCosts и tileCosts', () => {
    const adapter = createAdapter({ ok: true, path: [{ x: 0, y: 0 }] })
    const feature = createFeature({
      pathfindingAdapter: adapter,
      getTerrainAtTile: createTerrainGetter([['grass', 'forest', 'path']]),
    })

    feature.findPath({
      start: { x: 0, y: 0 },
      goal: { x: 2, y: 0 },
      terrainCosts: {
        forest: 4,
        path: 0.5,
      },
      tileCosts: [{ x: 2, y: 0, cost: 2 }],
    })

    expect(adapter.findPath).toHaveBeenCalledWith(
      expect.objectContaining({
        costs: [
          { x: 1, y: 0, cost: 4 },
          { x: 2, y: 0, cost: 2 },
        ],
      }),
    )
  })

  it('передаёт дополнительные blockedTiles и allowDiagonal', () => {
    const adapter = createAdapter({ ok: false, reason: 'no-path' })
    const feature = createFeature({
      pathfindingAdapter: adapter,
      getWorldConfig: () => createWorldConfig(2, 2),
      getTerrainAtTile: createTerrainGetter([
        ['grass', 'grass'],
        ['grass', 'grass'],
      ]),
    })

    feature.findPath({
      start: { x: 0, y: 0 },
      goal: { x: 1, y: 1 },
      blockedTiles: [{ x: 1, y: 0 }],
      allowDiagonal: true,
    })

    expect(adapter.findPath).toHaveBeenCalledWith(
      expect.objectContaining({
        acceptablePoints: [
          { x: 0, y: 0 },
          { x: 0, y: 1 },
          { x: 1, y: 1 },
        ],
        allowDiagonal: true,
      }),
    )
  })

  it('возвращает ошибку, если start или goal вне мира', () => {
    const adapter = createAdapter({ ok: false, reason: 'no-path' })
    const feature = createFeature({
      pathfindingAdapter: adapter,
      getTerrainAtTile: createTerrainGetter([['grass']]),
    })

    expect(
      feature.findPath({
        start: { x: -1, y: 0 },
        goal: { x: 0, y: 0 },
      }),
    ).toEqual({ ok: false, reason: 'start-outside-grid' })
    expect(
      feature.findPath({
        start: { x: 0, y: 0 },
        goal: { x: 1, y: 0 },
      }),
    ).toEqual({ ok: false, reason: 'goal-outside-grid' })
    expect(adapter.findPath).not.toHaveBeenCalled()
  })

  it('использует обновлённые deps при следующем поиске пути', () => {
    const firstAdapter = createAdapter({ ok: false, reason: 'no-path' })
    const secondAdapter = createAdapter({ ok: true, path: [{ x: 0, y: 0 }] })
    const feature = createFeature({
      pathfindingAdapter: firstAdapter,
      getTerrainAtTile: createTerrainGetter([['water']]),
    })

    feature.setDeps({
      pathfindingAdapter: secondAdapter,
      getTerrainAtTile: createTerrainGetter([['grass']]),
    })

    expect(
      feature.findPath({
        start: { x: 0, y: 0 },
        goal: { x: 0, y: 0 },
      }),
    ).toEqual({ ok: true, path: [{ x: 0, y: 0 }] })
    expect(firstAdapter.findPath).not.toHaveBeenCalled()
    expect(secondAdapter.findPath).toHaveBeenCalledOnce()
  })
})

function createFeature(deps: Partial<NavigationMapDeps> = {}): NavigationMapModel {
  return NavigationMap({
    getWorldConfig:
      deps.getWorldConfig ??
      (() => ({
        tileSize: 10,
        bounds: { widthTiles: 3, heightTiles: 1 },
      })),
    getTerrainAtTile: deps.getTerrainAtTile ?? (() => 'grass'),
    isOccupied: deps.isOccupied ?? (() => false),
    pathfindingAdapter: deps.pathfindingAdapter ?? createAdapter({ ok: false, reason: 'no-path' }),
  })
}

function createTerrainGetter(rows: TerrainType[][]): NavigationMapDeps['getTerrainAtTile'] {
  return (x, y) => rows[y]?.[x] ?? null
}

function createWorldConfig(widthTiles: number, heightTiles: number): ReturnType<NavigationMapDeps['getWorldConfig']> {
  return {
    tileSize: 10,
    bounds: { widthTiles, heightTiles },
  }
}

function createAdapter(result: PathfindingResult): PathfindingAdapter & {
  findPath: ReturnType<typeof vi.fn<(request: PathfindingRequest) => PathfindingResult>>
} {
  return {
    findPath: vi.fn(() => result),
  }
}
