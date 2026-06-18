import { describe, expect, it } from 'vitest'
import { createEasyStarPathfindingAdapter } from './easyStarAdapter'
import type { GridPoint, PathfindingRequest } from '..'

describe('createEasyStarPathfindingAdapter', () => {
  it('строит простой путь по разрешённым клеткам', () => {
    const adapter = createEasyStarPathfindingAdapter()

    expect(
      adapter.findPath(
        createRequest({
          width: 3,
          height: 1,
          start: { x: 0, y: 0 },
          goal: { x: 2, y: 0 },
          acceptablePoints: [
            { x: 0, y: 0 },
            { x: 1, y: 0 },
            { x: 2, y: 0 },
          ],
        }),
      ),
    ).toEqual({
      ok: true,
      path: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 2, y: 0 },
      ],
    })
  })

  it('возвращает no-path, если разрешённые клетки не соединены', () => {
    const adapter = createEasyStarPathfindingAdapter()

    expect(
      adapter.findPath(
        createRequest({
          width: 3,
          height: 1,
          start: { x: 0, y: 0 },
          goal: { x: 2, y: 0 },
          acceptablePoints: [
            { x: 0, y: 0 },
            { x: 2, y: 0 },
          ],
        }),
      ),
    ).toEqual({ ok: false, reason: 'no-path' })
  })

  it('использует диагональный шаг только когда allowDiagonal включён', () => {
    const adapter = createEasyStarPathfindingAdapter()
    const request = createRequest({
      width: 2,
      height: 2,
      start: { x: 0, y: 0 },
      goal: { x: 1, y: 1 },
      acceptablePoints: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 0, y: 1 },
        { x: 1, y: 1 },
      ],
    })

    expect(adapter.findPath(request)).toEqual({
      ok: true,
      path: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
      ],
    })
    expect(adapter.findPath({ ...request, allowDiagonal: true })).toEqual({
      ok: true,
      path: [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ],
    })
  })

  it('не срезает угол между заблокированными клетками при диагональном движении', () => {
    const adapter = createEasyStarPathfindingAdapter()

    expect(
      adapter.findPath(
        createRequest({
          width: 2,
          height: 2,
          start: { x: 0, y: 0 },
          goal: { x: 1, y: 1 },
          acceptablePoints: [
            { x: 0, y: 0 },
            { x: 1, y: 1 },
          ],
          allowDiagonal: true,
        }),
      ),
    ).toEqual({ ok: false, reason: 'no-path' })
  })

  it('учитывает дополнительные costs и выбирает более дешёвый маршрут', () => {
    const adapter = createEasyStarPathfindingAdapter()

    expect(
      adapter.findPath(
        createRequest({
          width: 3,
          height: 2,
          start: { x: 0, y: 0 },
          goal: { x: 2, y: 0 },
          acceptablePoints: [
            { x: 0, y: 0 },
            { x: 1, y: 0 },
            { x: 2, y: 0 },
            { x: 0, y: 1 },
            { x: 1, y: 1 },
            { x: 2, y: 1 },
          ],
          costs: [{ x: 1, y: 0, cost: 100 }],
        }),
      ),
    ).toEqual({
      ok: true,
      path: [
        { x: 0, y: 0 },
        { x: 0, y: 1 },
        { x: 1, y: 1 },
        { x: 2, y: 1 },
        { x: 2, y: 0 },
      ],
    })
  })

  it('возвращает стартовую точку, если start и goal совпадают', () => {
    const adapter = createEasyStarPathfindingAdapter()

    expect(
      adapter.findPath(
        createRequest({
          width: 1,
          height: 1,
          start: { x: 0, y: 0 },
          goal: { x: 0, y: 0 },
          acceptablePoints: [{ x: 0, y: 0 }],
        }),
      ),
    ).toEqual({
      ok: true,
      path: [{ x: 0, y: 0 }],
    })
  })
})

function createRequest(
  options: Pick<PathfindingRequest, 'width' | 'height' | 'start' | 'goal'> &
    Partial<Pick<PathfindingRequest, 'acceptablePoints' | 'costs' | 'allowDiagonal'>>,
): PathfindingRequest {
  return {
    acceptablePoints: createAllPoints(options.width, options.height),
    costs: [],
    allowDiagonal: false,
    ...options,
  }
}

function createAllPoints(width: number, height: number): GridPoint[] {
  return Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => ({ x, y }))).flat()
}
