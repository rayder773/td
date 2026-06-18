import { Feature, reactive, ref } from '../../core'
import { monsters } from '../../Definitions'
import type { FeatureModel, Ref } from '../../core'
import type { GridPoint, PathfindingResult } from '../../engine/navigation'
import type { WorldRect } from '../Camera'
import type { SpawnMonsterResult } from '../Monsters'
import type { TerrainType } from '../World/definitions'

const initialWaveMonsterDefinitionId = 'grunt'

export function Waves(initialDeps: Partial<WavesDeps> = {}): WavesModel {
  const deps = ref<WavesDeps>({
    ...createDefaultDeps(),
    ...initialDeps,
  })
  const state = reactive<WavesState>({
    spawnedCount: 0,
    status: 'idle',
  })
  const view = ref<WavesView>(null)
  const utils = Utils(deps)
  const actions = Actions(state, deps, utils)

  return Model(deps, state, utils, actions, view)
}

function Utils(deps: Ref<WavesDeps>) {
  return {
    findSpawnTile(targetTile: GridPoint, definitionId: string): GridPoint | null {
      const definition = monsters[definitionId]

      if (definition === undefined) {
        return null
      }

      const { bounds } = deps.value.getWorldConfig()
      const candidates = createEdgeCandidates(bounds)

      return (
        candidates.find((tile) => {
          const terrain = deps.value.getTerrainAtTile(tile.x, tile.y)

          return (
            terrain !== null &&
            !definition.blockedTerrain.includes(terrain) &&
            !deps.value.isOccupied(tile) &&
            deps.value.findPath({
              start: tile,
              goal: targetTile,
              blockedTerrain: definition.blockedTerrain,
              terrainCosts: definition.terrainCosts,
              allowDiagonal: definition.allowDiagonal,
            }).ok
          )
        }) ?? null
      )
    },
    getTargetTile(): GridPoint | null {
      const targetRect = deps.value.getTargetRect()

      if (targetRect === null) {
        return null
      }

      const { tileSize, bounds } = deps.value.getWorldConfig()
      const minX = Math.floor(targetRect.x / tileSize)
      const minY = Math.floor(targetRect.y / tileSize)
      const maxX = Math.ceil((targetRect.x + targetRect.width) / tileSize) - 1
      const maxY = Math.ceil((targetRect.y + targetRect.height) / tileSize) - 1
      const candidates: GridPoint[] = []

      for (let x = minX; x <= maxX; x += 1) {
        candidates.push({ x, y: minY - 1 }, { x, y: maxY + 1 })
      }

      for (let y = minY; y <= maxY; y += 1) {
        candidates.push({ x: minX - 1, y }, { x: maxX + 1, y })
      }

      return (
        candidates.find((tile) => {
          return (
            tile.x >= 0 &&
            tile.y >= 0 &&
            tile.x < bounds.widthTiles &&
            tile.y < bounds.heightTiles &&
            deps.value.getTerrainAtTile(tile.x, tile.y) !== null &&
            !deps.value.isOccupied(tile)
          )
        }) ?? null
      )
    },
  }
}

function Actions(state: WavesState, deps: Ref<WavesDeps>, utils: ReturnType<typeof Utils>) {
  function startInitialWave(): void {
    if (state.spawnedCount > 0) {
      return
    }

      const targetTile = utils.getTargetTile()

    if (targetTile === null) {
      state.status = 'blocked'
      return
    }

    const spawnTile = utils.findSpawnTile(targetTile, initialWaveMonsterDefinitionId)

    if (spawnTile === null) {
      state.status = 'blocked'
      return
    }

    const result = deps.value.spawnMonster(initialWaveMonsterDefinitionId, spawnTile)

    if (!result.ok) {
      state.status = 'blocked'
      return
    }

    state.spawnedCount += 1
    state.status = 'running'
  }

  return {
    startInitialWave,
    tick(): void {
      startInitialWave()
    },
    reset(): void {
      state.spawnedCount = 0
      state.status = 'idle'
    },
  }
}

function Model(
  deps: Ref<WavesDeps>,
  state: WavesState,
  utils: ReturnType<typeof Utils>,
  actions: ReturnType<typeof Actions>,
  view: Ref<WavesView>,
): WavesModel {
  return Feature<WavesDeps, WavesView, void, WavesModelMethods, WavesState>({
    deps,
    state,
    view,
    start: actions.startInitialWave,
    stop: actions.reset,
    model: {
      getTargetTile: utils.getTargetTile,
      tick: actions.tick,
    },
  })
}

function createDefaultDeps(): WavesDeps {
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
    getTargetRect: () => null,
    findPath: () => ({ ok: false, reason: 'no-path' }),
    spawnMonster: () => ({ ok: false, reason: 'missing-target' }),
  }
}

function createEdgeCandidates(bounds: WavesWorldConfig['bounds']): GridPoint[] {
  const candidates: GridPoint[] = []

  if (bounds.widthTiles <= 0 || bounds.heightTiles <= 0) {
    return candidates
  }

  for (let x = 0; x < bounds.widthTiles; x += 1) {
    candidates.push({ x, y: 0 })

    if (bounds.heightTiles > 1) {
      candidates.push({ x, y: bounds.heightTiles - 1 })
    }
  }

  for (let y = 1; y < bounds.heightTiles - 1; y += 1) {
    candidates.push({ x: 0, y })

    if (bounds.widthTiles > 1) {
      candidates.push({ x: bounds.widthTiles - 1, y })
    }
  }

  return candidates
}

export type WavesWorldConfig = {
  tileSize: number
  bounds: {
    widthTiles: number
    heightTiles: number
  }
}

export type WavesFindPathRequest = {
  start: GridPoint
  goal: GridPoint
  blockedTerrain?: readonly TerrainType[]
  terrainCosts?: Partial<Record<TerrainType, number>>
  allowDiagonal?: boolean
}

export type WavesDeps = {
  getWorldConfig: () => WavesWorldConfig
  getTerrainAtTile: (x: number, y: number) => TerrainType | null
  isOccupied: (tile: GridPoint) => boolean
  getTargetRect: () => WorldRect | null
  findPath: (request: WavesFindPathRequest) => PathfindingResult
  spawnMonster: (definitionId: string, tile: GridPoint) => SpawnMonsterResult
}

export type WavesStatus = 'idle' | 'running' | 'blocked'

export type WavesState = {
  spawnedCount: number
  status: WavesStatus
}

export type WavesView = null

type WavesModelMethods = {
  getTargetTile: () => GridPoint | null
  tick: (deltaMs: number) => void
}

export type WavesModel = FeatureModel<WavesDeps, WavesView, void, WavesState> &
  WavesModelMethods
