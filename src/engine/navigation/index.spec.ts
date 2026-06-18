import { describe, expect, it, vi } from 'vitest'
import { Navigation } from '.'
import type {
  NavigationGrid,
  PathfindingAdapter,
  PathfindingRequest,
  PathfindingResult,
} from '.'

type Terrain = 'grass' | 'water' | 'road' | 'mud'

describe('Navigation', () => {
  it('собирает запрос к pathfinding adapter из generic grid и movement profile', () => {
    const adapter = createAdapter({ ok: true, path: [{ x: 0, y: 0 }, { x: 2, y: 1 }] })
    const navigation = Navigation<Terrain>({
      getGrid: () =>
        createGrid([
          ['grass', 'road', 'water'],
          ['mud', 'road', 'grass'],
        ]),
      adapter,
    })

    const result = navigation.findPath({
      start: { x: 0, y: 0 },
      goal: { x: 2, y: 1 },
      movement: {
        blockedTypes: ['water'],
        typeCosts: {
          mud: 3,
          road: 0.5,
        },
        blockedPoints: [{ x: 0, y: 1 }],
        pointCosts: [{ x: 2, y: 1, cost: 2 }],
        allowDiagonal: true,
      },
    })

    expect(result).toEqual({ ok: true, path: [{ x: 0, y: 0 }, { x: 2, y: 1 }] })
    expect(adapter.findPath).toHaveBeenCalledWith({
      width: 3,
      height: 2,
      start: { x: 0, y: 0 },
      goal: { x: 2, y: 1 },
      acceptablePoints: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
        { x: 2, y: 1 },
      ],
      costs: [
        { x: 1, y: 0, cost: 0.5 },
        { x: 1, y: 1, cost: 0.5 },
        { x: 2, y: 1, cost: 2 },
      ],
      allowDiagonal: true,
    })
  })

  it('использует значения по умолчанию для movement profile без ограничений', () => {
    const adapter = createAdapter({ ok: true, path: [{ x: 0, y: 0 }, { x: 1, y: 0 }] })
    const navigation = Navigation<Terrain>({
      getGrid: () => createGrid([['grass', 'mud']]),
      adapter,
    })

    navigation.findPath({
      start: { x: 0, y: 0 },
      goal: { x: 1, y: 0 },
      movement: {},
    })

    expect(adapter.findPath).toHaveBeenCalledWith(
      expect.objectContaining({
        acceptablePoints: [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
        ],
        costs: [],
        allowDiagonal: false,
      }),
    )
  })

  it('отклоняет start и goal вне grid до вызова adapter', () => {
    const adapter = createAdapter({ ok: false, reason: 'no-path' })
    const navigation = Navigation<Terrain>({
      getGrid: () => createGrid([['grass']]),
      adapter,
    })

    expect(
      navigation.findPath({
        start: { x: -1, y: 0 },
        goal: { x: 0, y: 0 },
        movement: {},
      }),
    ).toEqual({ ok: false, reason: 'start-outside-grid' })
    expect(
      navigation.findPath({
        start: { x: 0, y: 0 },
        goal: { x: 1, y: 0 },
        movement: {},
      }),
    ).toEqual({ ok: false, reason: 'goal-outside-grid' })
    expect(adapter.findPath).not.toHaveBeenCalled()
  })

  it('отклоняет start и goal, заблокированные movement constraints', () => {
    const adapter = createAdapter({ ok: false, reason: 'no-path' })
    const navigation = Navigation<Terrain>({
      getGrid: () => createGrid([['water', 'grass']]),
      adapter,
    })

    expect(
      navigation.findPath({
        start: { x: 0, y: 0 },
        goal: { x: 1, y: 0 },
        movement: { blockedTypes: ['water'] },
      }),
    ).toEqual({ ok: false, reason: 'start-blocked' })
    expect(
      navigation.findPath({
        start: { x: 1, y: 0 },
        goal: { x: 0, y: 0 },
        movement: { blockedTypes: ['water'] },
      }),
    ).toEqual({ ok: false, reason: 'goal-blocked' })
    expect(adapter.findPath).not.toHaveBeenCalled()
  })

  it('считает отсутствующие клетки недоступными для навигации', () => {
    const adapter = createAdapter({ ok: false, reason: 'no-path' })
    const navigation = Navigation<Terrain>({
      getGrid: () => ({
        width: 2,
        height: 1,
        getCell: (point) => (point.x === 0 ? { ...point, type: 'grass' } : null),
      }),
      adapter,
    })

    expect(
      navigation.findPath({
        start: { x: 0, y: 0 },
        goal: { x: 1, y: 0 },
        movement: {},
      }),
    ).toEqual({ ok: false, reason: 'goal-outside-grid' })
    expect(adapter.findPath).not.toHaveBeenCalled()
  })

  it('отклоняет невалидные costs для типов клеток и конкретных точек', () => {
    const adapter = createAdapter({ ok: false, reason: 'no-path' })
    const navigation = Navigation<Terrain>({
      getGrid: () => createGrid([['grass', 'mud']]),
      adapter,
    })

    expect(
      navigation.findPath({
        start: { x: 0, y: 0 },
        goal: { x: 1, y: 0 },
        movement: { typeCosts: { mud: 0 } },
      }),
    ).toEqual({ ok: false, reason: 'invalid-cost' })
    expect(
      navigation.findPath({
        start: { x: 0, y: 0 },
        goal: { x: 1, y: 0 },
        movement: { pointCosts: [{ x: 1, y: 0, cost: Number.NaN }] },
      }),
    ).toEqual({ ok: false, reason: 'invalid-cost' })
    expect(adapter.findPath).not.toHaveBeenCalled()
  })

  it('возвращает ошибки adapter без изменений', () => {
    const navigation = Navigation<Terrain>({
      getGrid: () => createGrid([['grass', 'grass']]),
      adapter: createAdapter({ ok: false, reason: 'no-path' }),
    })

    expect(
      navigation.findPath({
        start: { x: 0, y: 0 },
        goal: { x: 1, y: 0 },
        movement: {},
      }),
    ).toEqual({ ok: false, reason: 'no-path' })
  })

  it('позволяет заменять deps для тестов и runtime composition', () => {
    const firstAdapter = createAdapter({ ok: false, reason: 'no-path' })
    const secondAdapter = createAdapter({ ok: true, path: [{ x: 0, y: 0 }] })
    const navigation = Navigation<Terrain>({
      getGrid: () => createGrid([['water']]),
      adapter: firstAdapter,
    })

    navigation.setDeps({
      getGrid: () => createGrid([['grass']]),
      adapter: secondAdapter,
    })

    expect(
      navigation.findPath({
        start: { x: 0, y: 0 },
        goal: { x: 0, y: 0 },
        movement: {},
      }),
    ).toEqual({ ok: true, path: [{ x: 0, y: 0 }] })
    expect(firstAdapter.findPath).not.toHaveBeenCalled()
    expect(secondAdapter.findPath).toHaveBeenCalledOnce()
  })
})

function createGrid(rows: Terrain[][]): NavigationGrid<Terrain> {
  return {
    width: rows[0]?.length ?? 0,
    height: rows.length,
    getCell(point): { x: number; y: number; type: Terrain } | null {
      const type = rows[point.y]?.[point.x]

      return type === undefined ? null : { ...point, type }
    },
  }
}

function createAdapter(result: PathfindingResult): PathfindingAdapter & {
  findPath: ReturnType<typeof vi.fn<(request: PathfindingRequest) => PathfindingResult>>
} {
  return {
    findPath: vi.fn(() => result),
  }
}
