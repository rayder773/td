export type GridPoint = {
  x: number
  y: number
}

export type NavigationCell<TType extends string = string> = GridPoint & {
  type: TType
}

export type NavigationGrid<TType extends string = string> = {
  width: number
  height: number
  getCell: (point: GridPoint) => NavigationCell<TType> | null
}

export type MovementProfile<TType extends string = string> = {
  blockedTypes?: readonly TType[]
  typeCosts?: Partial<Record<TType, number>>
  blockedPoints?: readonly GridPoint[]
  pointCosts?: readonly (GridPoint & { cost: number })[]
  allowDiagonal?: boolean
}

export type PathfindingRequest = {
  width: number
  height: number
  start: GridPoint
  goal: GridPoint
  acceptablePoints: readonly GridPoint[]
  costs: readonly (GridPoint & { cost: number })[]
  allowDiagonal: boolean
}

export type PathfindingSuccess = {
  ok: true
  path: GridPoint[]
}

export type PathfindingFailureReason =
  | 'no-path'
  | 'start-outside-grid'
  | 'goal-outside-grid'
  | 'start-blocked'
  | 'goal-blocked'
  | 'invalid-cost'

export type PathfindingFailure = {
  ok: false
  reason: PathfindingFailureReason
}

export type PathfindingResult = PathfindingSuccess | PathfindingFailure

export type PathfindingAdapter = {
  findPath: (request: PathfindingRequest) => PathfindingResult
}

export type NavigationDeps<TType extends string = string> = {
  getGrid: () => NavigationGrid<TType>
  adapter: PathfindingAdapter
}

export type NavigationModel<TType extends string = string> = {
  setDeps: (deps: Partial<NavigationDeps<TType>>) => void
  findPath: (request: NavigationRequest<TType>) => PathfindingResult
}

export type NavigationRequest<TType extends string = string> = {
  start: GridPoint
  goal: GridPoint
  movement: MovementProfile<TType>
}

export function Navigation<TType extends string = string>(
  initialDeps: NavigationDeps<TType>,
): NavigationModel<TType> {
  let deps = initialDeps

  return {
    setDeps(nextDeps): void {
      deps = {
        ...deps,
        ...nextDeps,
      }
    },
    findPath(request): PathfindingResult {
      const grid = deps.getGrid()
      const startCell = resolveCell(grid, request.start)

      if (startCell === null) {
        return { ok: false, reason: 'start-outside-grid' }
      }

      const goalCell = resolveCell(grid, request.goal)

      if (goalCell === null) {
        return { ok: false, reason: 'goal-outside-grid' }
      }

      const resolvedGrid = resolveGrid(grid, request.movement)

      if (!resolvedGrid.ok) {
        return resolvedGrid
      }

      if (!hasPoint(resolvedGrid.acceptablePoints, request.start)) {
        return { ok: false, reason: 'start-blocked' }
      }

      if (!hasPoint(resolvedGrid.acceptablePoints, request.goal)) {
        return { ok: false, reason: 'goal-blocked' }
      }

      return deps.adapter.findPath({
        width: grid.width,
        height: grid.height,
        start: request.start,
        goal: request.goal,
        acceptablePoints: resolvedGrid.acceptablePoints,
        costs: resolvedGrid.costs,
        allowDiagonal: request.movement.allowDiagonal ?? false,
      })
    },
  }
}

type ResolvedNavigationGrid =
  | {
      ok: true
      acceptablePoints: GridPoint[]
      costs: Array<GridPoint & { cost: number }>
    }
  | {
      ok: false
      reason: 'invalid-cost'
    }

function resolveGrid<TType extends string>(
  grid: NavigationGrid<TType>,
  movement: MovementProfile<TType>,
): ResolvedNavigationGrid {
  const blockedTypes = new Set(movement.blockedTypes ?? [])
  const blockedPoints = new Set((movement.blockedPoints ?? []).map(toPointKey))
  const pointCostByKey = new Map(
    (movement.pointCosts ?? []).map((pointCost) => [toPointKey(pointCost), pointCost.cost]),
  )
  const acceptablePoints: GridPoint[] = []
  const costs: Array<GridPoint & { cost: number }> = []

  for (let y = 0; y < grid.height; y += 1) {
    for (let x = 0; x < grid.width; x += 1) {
      const point = { x, y }
      const cell = grid.getCell(point)

      if (cell === null || blockedTypes.has(cell.type) || blockedPoints.has(toPointKey(point))) {
        continue
      }

      const cost = pointCostByKey.get(toPointKey(point)) ?? movement.typeCosts?.[cell.type] ?? 1

      if (!Number.isFinite(cost) || cost <= 0) {
        return { ok: false, reason: 'invalid-cost' }
      }

      acceptablePoints.push(point)

      if (cost !== 1) {
        costs.push({ ...point, cost })
      }
    }
  }

  return {
    ok: true,
    acceptablePoints,
    costs,
  }
}

function resolveCell<TType extends string>(
  grid: NavigationGrid<TType>,
  point: GridPoint,
): NavigationCell<TType> | null {
  if (point.x < 0 || point.y < 0 || point.x >= grid.width || point.y >= grid.height) {
    return null
  }

  return grid.getCell(point)
}

function hasPoint(points: readonly GridPoint[], point: GridPoint): boolean {
  return points.some((candidate) => candidate.x === point.x && candidate.y === point.y)
}

function toPointKey(point: GridPoint): string {
  return `${point.x}:${point.y}`
}

export { createEasyStarPathfindingAdapter } from './adapters/easyStarAdapter'
