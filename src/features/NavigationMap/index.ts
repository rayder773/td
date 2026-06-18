import { Feature, ref } from '../../core'
import { createEasyStarPathfindingAdapter, Navigation } from '../../engine/navigation'
import type { FeatureModel, Ref } from '../../core'
import type {
  GridPoint,
  NavigationGrid,
  PathfindingAdapter,
  PathfindingResult,
} from '../../engine/navigation'
import type { TerrainType } from '../World/definitions'

export function NavigationMap(
  initialDeps: Partial<NavigationMapDeps> = {},
): NavigationMapModel {
  const deps = ref<NavigationMapDeps>({
    ...createDefaultDeps(),
    ...initialDeps,
  })
  const view = ref<NavigationMapView>(null)
  const utils = Utils(deps)
  const actions = Actions(deps, utils)

  return Model(deps, actions, view)
}

function Utils(deps: Ref<NavigationMapDeps>) {
  return {
    createGrid(): NavigationGrid<TerrainType> {
      const { bounds } = deps.value.getWorldConfig()

      return {
        width: bounds.widthTiles,
        height: bounds.heightTiles,
        getCell: (point) => {
          const terrain = deps.value.getTerrainAtTile(point.x, point.y)

          return terrain === null ? null : { ...point, type: terrain }
        },
      }
    },
    getOccupiedTiles(): GridPoint[] {
      const { bounds } = deps.value.getWorldConfig()
      const occupiedTiles: GridPoint[] = []

      for (let y = 0; y < bounds.heightTiles; y += 1) {
        for (let x = 0; x < bounds.widthTiles; x += 1) {
          const tile = { x, y }

          if (deps.value.isOccupied(tile)) {
            occupiedTiles.push(tile)
          }
        }
      }

      return occupiedTiles
    },
  }
}

function Actions(deps: Ref<NavigationMapDeps>, utils: ReturnType<typeof Utils>) {
  return {
    findPath(request: NavigationMapRequest): PathfindingResult {
      const navigation = Navigation<TerrainType>({
        getGrid: utils.createGrid,
        adapter: deps.value.pathfindingAdapter,
      })

      return navigation.findPath({
        start: request.start,
        goal: request.goal,
        movement: {
          blockedTypes: request.blockedTerrain,
          typeCosts: request.terrainCosts,
          blockedPoints: [...utils.getOccupiedTiles(), ...(request.blockedTiles ?? [])],
          pointCosts: request.tileCosts,
          allowDiagonal: request.allowDiagonal,
        },
      })
    },
  }
}

function Model(
  deps: Ref<NavigationMapDeps>,
  actions: ReturnType<typeof Actions>,
  view: Ref<NavigationMapView>,
): NavigationMapModel {
  return Feature<NavigationMapDeps, NavigationMapView, void, NavigationMapMethods>({
    deps,
    view,
    model: {
      findPath: actions.findPath,
    },
  })
}

function createDefaultDeps(): NavigationMapDeps {
  return {
    getWorldConfig: () => ({
      tileSize: 10,
      bounds: {
        widthTiles: 0,
        heightTiles: 0,
      },
    }),
    getTerrainAtTile: () => null,
    isOccupied: () => false,
    pathfindingAdapter: createEasyStarPathfindingAdapter(),
  }
}

export type NavigationMapWorldConfig = {
  tileSize: number
  bounds: {
    widthTiles: number
    heightTiles: number
  }
}

export type NavigationMapDeps = {
  getWorldConfig: () => NavigationMapWorldConfig
  getTerrainAtTile: (x: number, y: number) => TerrainType | null
  isOccupied: (tile: GridPoint) => boolean
  pathfindingAdapter: PathfindingAdapter
}

export type NavigationMapRequest = {
  start: GridPoint
  goal: GridPoint
  blockedTerrain?: readonly TerrainType[]
  terrainCosts?: Partial<Record<TerrainType, number>>
  blockedTiles?: readonly GridPoint[]
  tileCosts?: readonly (GridPoint & { cost: number })[]
  allowDiagonal?: boolean
}

export type NavigationMapView = null

type NavigationMapMethods = {
  findPath: (request: NavigationMapRequest) => PathfindingResult
}

export type NavigationMapModel = FeatureModel<
  NavigationMapDeps,
  NavigationMapView,
  void
> &
  NavigationMapMethods
