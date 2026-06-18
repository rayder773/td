import { circle, computed, Feature, layer, reactive, ref } from '../../core'
import { monsters } from '../../Definitions'
import { AutonomousAgents } from '../../engine/agents'
import type { AgentMoveIntent, AutonomousAgentsModel } from '../../engine/agents'
import type { ComputedRef, DrawCircleNode, DrawLayerNode, FeatureModel, Ref } from '../../core'
import type { MonsterDefinition } from '../../Definitions'
import type { GridPoint, PathfindingResult } from '../../engine/navigation'
import type { TerrainType } from '../World/definitions'

export function Monsters(initialDeps: Partial<MonstersDeps> = {}): MonstersModel {
  const deps = ref<MonstersDeps>({
    ...createDefaultDeps(),
    ...initialDeps,
  })
  const state = reactive<MonstersState>({
    monsters: [],
  })
  let nextMonsterId = 1

  const utils = Utils(state, deps)
  const agents = createAgents(deps, utils)
  const actions = Actions(state, utils, agents, () => nextMonsterId++)
  const view = View(state, deps)

  return Model(deps, state, actions, agents, view)
}

function Utils(state: MonstersState, deps: Ref<MonstersDeps>) {
  return {
    getMonsterByAgentId(agentId: number): Monster | undefined {
      return state.monsters.find((monster) => monster.agentId === agentId)
    },
    getMonsterById(monsterId: number): Monster | undefined {
      return state.monsters.find((monster) => monster.id === monsterId)
    },
    getMonsterDefinition(monster: Monster): MonsterDefinition | undefined {
      return monsters[monster.definitionId]
    },
    moveMonster(intent: AgentMoveIntent): void {
      const monster = this.getMonsterByAgentId(intent.agentId)

      if (monster === undefined || monster.status !== 'moving') {
        return
      }

      const distanceToTarget = Math.hypot(
        intent.target.x - monster.position.x,
        intent.target.y - monster.position.y,
      )
      const stepDistance = (intent.speed * intent.deltaMs) / 1_000
      const distance = Math.min(distanceToTarget, stepDistance)

      monster.position = {
        x: monster.position.x + intent.direction.x * distance,
        y: monster.position.y + intent.direction.y * distance,
      }
    },
    getTargetTile(): GridPoint | null {
      return deps.value.getTargetTile()
    },
  }
}

function createAgents(deps: Ref<MonstersDeps>, utils: ReturnType<typeof Utils>): AutonomousAgentsModel<MonsterMovementProfile> {
  return AutonomousAgents<MonsterMovementProfile>({
    getAgentPosition: (agentId) => utils.getMonsterByAgentId(agentId)?.position ?? null,
    findPath: (request) =>
      deps.value.findPath({
        start: request.start,
        goal: request.goal,
        blockedTerrain: request.movement.blockedTerrain,
        terrainCosts: request.movement.terrainCosts,
        allowDiagonal: request.movement.allowDiagonal,
      }),
    moveAgent: (intent) => utils.moveMonster(intent),
    onGoalReached: (agent) => {
      const monster = utils.getMonsterByAgentId(agent.id)

      if (monster === undefined) {
        return
      }

      monster.status = 'reached-target'
      monster.pathStatus = 'reached'
      deps.value.onMonsterReachedTarget?.(monster)
    },
    onPathFailed: (agent) => {
      const monster = utils.getMonsterByAgentId(agent.id)

      if (monster !== undefined) {
        monster.pathStatus = 'failed'
      }
    },
    onAgentStuck: (agent) => {
      const monster = utils.getMonsterByAgentId(agent.id)

      if (monster !== undefined) {
        monster.pathStatus = 'stuck'
      }
    },
  })
}

function Actions(
  state: MonstersState,
  utils: ReturnType<typeof Utils>,
  agents: AutonomousAgentsModel<MonsterMovementProfile>,
  getNextMonsterId: () => number,
) {
  return {
    spawnMonster(definitionId: string, tile: GridPoint): SpawnMonsterResult {
      const definition = monsters[definitionId]

      if (definition === undefined) {
        return { ok: false, reason: 'unknown-definition' }
      }

      const targetTile = utils.getTargetTile()

      if (targetTile === null) {
        return { ok: false, reason: 'missing-target' }
      }

      const monsterId = getNextMonsterId()
      const agentId = agents.createAgent({
        ownerId: `monster:${monsterId}`,
        speed: definition.speed,
        movement: {
          blockedTerrain: definition.blockedTerrain,
          terrainCosts: definition.terrainCosts,
          allowDiagonal: definition.allowDiagonal,
        },
        goal: { point: targetTile },
      })
      const monster: Monster = {
        id: monsterId,
        definitionId,
        health: definition.maxHealth,
        position: { ...tile },
        status: 'moving',
        pathStatus: 'moving',
        agentId,
      }

      state.monsters = [...state.monsters, monster]

      return { ok: true, monster }
    },
    tick(deltaMs: number): void {
      agents.tick(deltaMs)
    },
  }
}

function View(state: MonstersState, deps: Ref<MonstersDeps>): ComputedRef<MonstersView> {
  return computed(() => {
    const { tileSize } = deps.value.getWorldConfig()
    const nodes = state.monsters.flatMap((monster): DrawCircleNode<Monster>[] => {
      const definition = monsters[monster.definitionId]

      if (definition === undefined || monster.status === 'dead') {
        return []
      }

      return [
        circle(`${monster.id}`, {
          data: monster,
          x: (monster.position.x + 0.5) * tileSize,
          y: (monster.position.y + 0.5) * tileSize,
          radius: definition.radius * tileSize,
          fill: definition.color,
          stroke: {
            color: '#1f1038',
            width: 2,
          },
        }),
      ]
    })

    return layer('monsters', nodes, { zIndex: 25 })
  })
}

function Model(
  deps: Ref<MonstersDeps>,
  state: MonstersState,
  actions: ReturnType<typeof Actions>,
  agents: AutonomousAgentsModel<MonsterMovementProfile>,
  view: ComputedRef<MonstersView>,
): MonstersModel {
  return Feature<MonstersDeps, MonstersView, void, MonstersModelMethods, MonstersState>({
    deps,
    state,
    view,
    stop: () => {
      for (const agent of agents.getAgents()) {
        agents.removeAgent(agent.id)
      }
    },
    model: {
      spawnMonster: actions.spawnMonster,
      tick: actions.tick,
    },
  })
}

function createDefaultDeps(): MonstersDeps {
  return {
    getWorldConfig: () => ({
      tileSize: 10,
      bounds: {
        widthTiles: 0,
        heightTiles: 0,
      },
    }),
    getTargetTile: () => null,
    findPath: () => ({ ok: false, reason: 'no-path' }),
  }
}

export type MonsterMovementProfile = {
  blockedTerrain: readonly TerrainType[]
  terrainCosts?: Partial<Record<TerrainType, number>>
  allowDiagonal?: boolean
}

export type MonsterStatus = 'moving' | 'reached-target' | 'dead'

export type MonsterPathStatus = 'moving' | 'stuck' | 'failed' | 'reached'

export type Monster = {
  id: number
  definitionId: string
  health: number
  position: GridPoint
  status: MonsterStatus
  pathStatus: MonsterPathStatus
  agentId: number
}

export type MonstersWorldConfig = {
  tileSize: number
  bounds: {
    widthTiles: number
    heightTiles: number
  }
}

export type MonstersFindPathRequest = {
  start: GridPoint
  goal: GridPoint
  blockedTerrain?: readonly TerrainType[]
  terrainCosts?: Partial<Record<TerrainType, number>>
  allowDiagonal?: boolean
}

export type MonstersDeps = {
  getWorldConfig: () => MonstersWorldConfig
  getTargetTile: () => GridPoint | null
  findPath: (request: MonstersFindPathRequest) => PathfindingResult
  onMonsterReachedTarget?: (monster: Monster) => void
}

export type MonstersState = {
  monsters: Monster[]
}

export type MonstersView = DrawLayerNode

export type SpawnMonsterResult =
  | {
      ok: true
      monster: Monster
    }
  | {
      ok: false
      reason: 'unknown-definition' | 'missing-target'
    }

type MonstersModelMethods = {
  spawnMonster: (definitionId: string, tile: GridPoint) => SpawnMonsterResult
  tick: (deltaMs: number) => void
}

export type MonstersModel = FeatureModel<MonstersDeps, MonstersView, void, MonstersState> &
  MonstersModelMethods
