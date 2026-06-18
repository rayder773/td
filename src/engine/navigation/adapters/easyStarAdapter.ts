import * as EasyStar from 'easystarjs'
import type { GridPoint, PathfindingAdapter, PathfindingRequest, PathfindingResult } from '..'

const blockedTile = 0
const acceptableTile = 1

export function createEasyStarPathfindingAdapter(): PathfindingAdapter {
  return {
    findPath(request): PathfindingResult {
      if (isSamePoint(request.start, request.goal)) {
        return {
          ok: true,
          path: [request.start],
        }
      }

      const easyStar = new EasyStar.js()
      let path: GridPoint[] | null | undefined

      easyStar.enableSync()
      easyStar.setGrid(createEasyStarGrid(request))
      easyStar.setAcceptableTiles([acceptableTile])

      if (request.allowDiagonal) {
        easyStar.enableDiagonals()
        easyStar.disableCornerCutting()
      } else {
        easyStar.disableDiagonals()
      }

      for (const pointCost of request.costs) {
        easyStar.setAdditionalPointCost(pointCost.x, pointCost.y, pointCost.cost)
      }

      easyStar.findPath(request.start.x, request.start.y, request.goal.x, request.goal.y, (nextPath) => {
        path = nextPath
      })
      easyStar.calculate()

      return path === null || path === undefined ? { ok: false, reason: 'no-path' } : { ok: true, path }
    },
  }
}

function createEasyStarGrid(request: PathfindingRequest): number[][] {
  const acceptablePointKeys = new Set(request.acceptablePoints.map(toPointKey))

  return Array.from({ length: request.height }, (_, y) =>
    Array.from({ length: request.width }, (_, x) =>
      acceptablePointKeys.has(toPointKey({ x, y })) ? acceptableTile : blockedTile,
    ),
  )
}

function isSamePoint(first: GridPoint, second: GridPoint): boolean {
  return first.x === second.x && first.y === second.y
}

function toPointKey(point: GridPoint): string {
  return `${point.x}:${point.y}`
}
