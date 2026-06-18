import type { GridPoint, PathfindingResult } from '../navigation'

export type AgentId = number

export type AgentPoint = {
  x: number
  y: number
}

export type AgentGoal = {
  point: AgentPoint
  reachDistance?: number
}

export type AgentStatus = 'idle' | 'moving' | 'reached' | 'failed' | 'stuck'

export type AgentPathRequest<TMovement = unknown> = {
  agentId: AgentId
  ownerId: string
  start: GridPoint
  goal: GridPoint
  movement: TMovement
}

export type AgentMoveIntent = {
  agentId: AgentId
  ownerId: string
  deltaMs: number
  speed: number
  direction: AgentPoint
  velocity: AgentPoint
  target: AgentPoint
}

export type AutonomousAgentsDeps<TMovement = unknown> = {
  getAgentPosition: (agentId: AgentId) => AgentPoint | null
  findPath: (request: AgentPathRequest<TMovement>) => PathfindingResult
  moveAgent: (intent: AgentMoveIntent) => void
  onGoalReached?: (agent: AutonomousAgent<TMovement>) => void
  onPathFailed?: (agent: AutonomousAgent<TMovement>) => void
  onAgentStuck?: (agent: AutonomousAgent<TMovement>) => void
}

export type AutonomousAgentsConfig = {
  waypointReachDistance: number
  goalReachDistance: number
  stuckDistance: number
  stuckTimeoutMs: number
  repathIntervalMs: number
}

export type CreateAgentOptions<TMovement = unknown> = {
  ownerId: string
  speed: number
  movement: TMovement
  goal?: AgentGoal
  waypointReachDistance?: number
}

export type AutonomousAgent<TMovement = unknown> = {
  id: AgentId
  ownerId: string
  speed: number
  movement: TMovement
  goal: AgentGoal | null
  status: AgentStatus
  path: AgentPoint[]
  waypointIndex: number
  waypointReachDistance: number
}

export type AutonomousAgentsModel<TMovement = unknown> = {
  setDeps: (deps: Partial<AutonomousAgentsDeps<TMovement>>) => void
  setConfig: (config: Partial<AutonomousAgentsConfig>) => void
  createAgent: (options: CreateAgentOptions<TMovement>) => AgentId
  removeAgent: (agentId: AgentId) => void
  setGoal: (agentId: AgentId, goal: AgentGoal, movement?: TMovement) => void
  clearGoal: (agentId: AgentId) => void
  tick: (deltaMs: number) => void
  getAgent: (agentId: AgentId) => Readonly<AutonomousAgent<TMovement>> | null
  getAgents: () => readonly Readonly<AutonomousAgent<TMovement>>[]
}

type MutableAgent<TMovement> = AutonomousAgent<TMovement> & {
  lastPosition: AgentPoint | null
  lastProgressAtMs: number
  lastRepathAtMs: number
  didNotifyGoalReached: boolean
  didNotifyPathFailed: boolean
  didNotifyStuck: boolean
}

export function AutonomousAgents<TMovement = unknown>(
  initialDeps: Partial<AutonomousAgentsDeps<TMovement>> = {},
  initialConfig: Partial<AutonomousAgentsConfig> = {},
): AutonomousAgentsModel<TMovement> {
  let deps: AutonomousAgentsDeps<TMovement> = {
    ...createDefaultDeps<TMovement>(),
    ...initialDeps,
  }
  let config: AutonomousAgentsConfig = {
    waypointReachDistance: 0.1,
    goalReachDistance: 0.1,
    stuckDistance: 0.01,
    stuckTimeoutMs: 1_000,
    repathIntervalMs: 500,
    ...initialConfig,
  }
  assertValidConfig(config)
  const agents = new Map<AgentId, MutableAgent<TMovement>>()
  let nextAgentId = 1
  let elapsedMs = 0

  function planPath(agent: MutableAgent<TMovement>, position: AgentPoint): boolean {
    if (agent.goal === null) {
      return false
    }

    const result = deps.findPath({
      agentId: agent.id,
      ownerId: agent.ownerId,
      start: toGridPoint(position),
      goal: toGridPoint(agent.goal.point),
      movement: agent.movement,
    })

    agent.lastRepathAtMs = elapsedMs

    if (!result.ok) {
      agent.path = []
      agent.waypointIndex = 0
      agent.status = 'failed'
      notifyPathFailed(agent)
      return false
    }

    agent.path = result.path
    agent.waypointIndex = getNextWaypointIndex(result.path, position, agent.waypointReachDistance)
    agent.status = 'moving'
    agent.didNotifyPathFailed = false
    agent.didNotifyStuck = false

    return true
  }

  function tickAgent(agent: MutableAgent<TMovement>, deltaMs: number): void {
    if (agent.goal === null) {
      agent.status = 'idle'
      return
    }

    const position = deps.getAgentPosition(agent.id)

    if (position === null) {
      agent.status = 'failed'
      notifyPathFailed(agent)
      return
    }

    updateProgress(agent, position, elapsedMs, config)

    if (isGoalReached(agent, position, config)) {
      agent.status = 'reached'
      agent.path = []
      agent.waypointIndex = 0
      notifyGoalReached(agent)
      return
    }

    if (agent.path.length === 0 || agent.status === 'failed') {
      if (!planPath(agent, position)) {
        return
      }
    }

    if (shouldRepathStuckAgent(agent, elapsedMs, config)) {
      agent.status = 'stuck'
      notifyAgentStuck(agent)

      if (!planPath(agent, position)) {
        return
      }
    }

    agent.waypointIndex = getNextWaypointIndex(
      agent.path,
      position,
      agent.waypointReachDistance,
      agent.waypointIndex,
    )

    const waypoint = agent.path[agent.waypointIndex] ?? agent.goal.point
    const distanceToWaypoint = distance(position, waypoint)

    if (distanceToWaypoint <= agent.waypointReachDistance) {
      return
    }

    const direction = normalize({
      x: waypoint.x - position.x,
      y: waypoint.y - position.y,
    })

    deps.moveAgent({
      agentId: agent.id,
      ownerId: agent.ownerId,
      deltaMs,
      speed: agent.speed,
      direction,
      velocity: {
        x: direction.x * agent.speed,
        y: direction.y * agent.speed,
      },
      target: waypoint,
    })
  }

  function notifyGoalReached(agent: MutableAgent<TMovement>): void {
    if (agent.didNotifyGoalReached) {
      return
    }

    agent.didNotifyGoalReached = true
    deps.onGoalReached?.(toPublicAgent(agent))
  }

  function notifyPathFailed(agent: MutableAgent<TMovement>): void {
    if (agent.didNotifyPathFailed) {
      return
    }

    agent.didNotifyPathFailed = true
    deps.onPathFailed?.(toPublicAgent(agent))
  }

  function notifyAgentStuck(agent: MutableAgent<TMovement>): void {
    if (agent.didNotifyStuck) {
      return
    }

    agent.didNotifyStuck = true
    deps.onAgentStuck?.(toPublicAgent(agent))
  }

  return {
    setDeps(nextDeps): void {
      deps = {
        ...deps,
        ...nextDeps,
      }
    },
    setConfig(nextConfig): void {
      const resolvedConfig = {
        ...config,
        ...nextConfig,
      }

      assertValidConfig(resolvedConfig)
      config = resolvedConfig
    },
    createAgent(options): AgentId {
      assertValidSpeed(options.speed)

      const agentId = nextAgentId
      nextAgentId += 1

      agents.set(agentId, {
        id: agentId,
        ownerId: options.ownerId,
        speed: options.speed,
        movement: options.movement,
        goal: options.goal ?? null,
        status: options.goal === undefined ? 'idle' : 'moving',
        path: [],
        waypointIndex: 0,
        waypointReachDistance: options.waypointReachDistance ?? config.waypointReachDistance,
        lastPosition: null,
        lastProgressAtMs: elapsedMs,
        lastRepathAtMs: -config.repathIntervalMs,
        didNotifyGoalReached: false,
        didNotifyPathFailed: false,
        didNotifyStuck: false,
      })

      return agentId
    },
    removeAgent(agentId): void {
      agents.delete(agentId)
    },
    setGoal(agentId, goal, movement): void {
      const agent = getExistingAgent(agents, agentId)

      agent.goal = goal
      agent.path = []
      agent.waypointIndex = 0
      agent.status = 'moving'
      agent.lastProgressAtMs = elapsedMs
      agent.lastRepathAtMs = -config.repathIntervalMs
      agent.didNotifyGoalReached = false
      agent.didNotifyPathFailed = false
      agent.didNotifyStuck = false

      if (movement !== undefined) {
        agent.movement = movement
      }
    },
    clearGoal(agentId): void {
      const agent = getExistingAgent(agents, agentId)

      agent.goal = null
      agent.path = []
      agent.waypointIndex = 0
      agent.status = 'idle'
      agent.didNotifyGoalReached = false
      agent.didNotifyPathFailed = false
      agent.didNotifyStuck = false
    },
    tick(deltaMs): void {
      assertValidDelta(deltaMs)
      elapsedMs += deltaMs

      for (const agent of [...agents.values()]) {
        tickAgent(agent, deltaMs)
      }
    },
    getAgent(agentId): Readonly<AutonomousAgent<TMovement>> | null {
      const agent = agents.get(agentId)

      return agent === undefined ? null : toPublicAgent(agent)
    },
    getAgents(): readonly Readonly<AutonomousAgent<TMovement>>[] {
      return [...agents.values()].map(toPublicAgent)
    },
  }
}

function createDefaultDeps<TMovement>(): AutonomousAgentsDeps<TMovement> {
  return {
    getAgentPosition: () => null,
    findPath: () => ({ ok: false, reason: 'no-path' }),
    moveAgent: () => undefined,
  }
}

function getExistingAgent<TMovement>(
  agents: Map<AgentId, MutableAgent<TMovement>>,
  agentId: AgentId,
): MutableAgent<TMovement> {
  const agent = agents.get(agentId)

  if (agent === undefined) {
    throw new Error(`Unknown agent "${agentId}"`)
  }

  return agent
}

function toPublicAgent<TMovement>(agent: MutableAgent<TMovement>): AutonomousAgent<TMovement> {
  return {
    id: agent.id,
    ownerId: agent.ownerId,
    speed: agent.speed,
    movement: agent.movement,
    goal:
      agent.goal === null
        ? null
        : {
            point: { ...agent.goal.point },
            reachDistance: agent.goal.reachDistance,
          },
    status: agent.status,
    path: agent.path.map((point) => ({ ...point })),
    waypointIndex: agent.waypointIndex,
    waypointReachDistance: agent.waypointReachDistance,
  }
}

function updateProgress<TMovement>(
  agent: MutableAgent<TMovement>,
  position: AgentPoint,
  elapsedMs: number,
  config: AutonomousAgentsConfig,
): void {
  if (agent.lastPosition === null) {
    agent.lastPosition = { ...position }
    agent.lastProgressAtMs = elapsedMs
    return
  }

  if (distance(agent.lastPosition, position) >= config.stuckDistance) {
    agent.lastProgressAtMs = elapsedMs
    agent.didNotifyStuck = false
  }

  agent.lastPosition = { ...position }
}

function shouldRepathStuckAgent<TMovement>(
  agent: MutableAgent<TMovement>,
  elapsedMs: number,
  config: AutonomousAgentsConfig,
): boolean {
  return (
    agent.status === 'moving' &&
    agent.path.length !== 0 &&
    elapsedMs - agent.lastProgressAtMs >= config.stuckTimeoutMs &&
    elapsedMs - agent.lastRepathAtMs >= config.repathIntervalMs
  )
}

function isGoalReached<TMovement>(
  agent: MutableAgent<TMovement>,
  position: AgentPoint,
  config: AutonomousAgentsConfig,
): boolean {
  if (agent.goal === null) {
    return false
  }

  return distance(position, agent.goal.point) <= (agent.goal.reachDistance ?? config.goalReachDistance)
}

function getNextWaypointIndex(
  path: readonly AgentPoint[],
  position: AgentPoint,
  waypointReachDistance: number,
  startIndex = 0,
): number {
  let waypointIndex = startIndex

  while (
    waypointIndex < path.length - 1 &&
    distance(position, path[waypointIndex] as AgentPoint) <= waypointReachDistance
  ) {
    waypointIndex += 1
  }

  return waypointIndex
}

function normalize(point: AgentPoint): AgentPoint {
  const length = distance({ x: 0, y: 0 }, point)

  if (length === 0) {
    return { x: 0, y: 0 }
  }

  return {
    x: point.x / length,
    y: point.y / length,
  }
}

function distance(first: AgentPoint, second: AgentPoint): number {
  return Math.hypot(first.x - second.x, first.y - second.y)
}

function toGridPoint(point: AgentPoint): GridPoint {
  return {
    x: Math.round(point.x),
    y: Math.round(point.y),
  }
}

function assertValidSpeed(speed: number): void {
  if (!Number.isFinite(speed) || speed < 0) {
    throw new Error('Agent speed must be a finite number greater than or equal to 0')
  }
}

function assertValidDelta(deltaMs: number): void {
  if (!Number.isFinite(deltaMs) || deltaMs < 0) {
    throw new Error('Agent tick deltaMs must be a finite number greater than or equal to 0')
  }
}

function assertValidConfig(config: AutonomousAgentsConfig): void {
  if (config.waypointReachDistance < 0 || !Number.isFinite(config.waypointReachDistance)) {
    throw new Error('Agent waypointReachDistance must be a finite number greater than or equal to 0')
  }

  if (config.goalReachDistance < 0 || !Number.isFinite(config.goalReachDistance)) {
    throw new Error('Agent goalReachDistance must be a finite number greater than or equal to 0')
  }

  if (config.stuckDistance < 0 || !Number.isFinite(config.stuckDistance)) {
    throw new Error('Agent stuckDistance must be a finite number greater than or equal to 0')
  }

  if (config.stuckTimeoutMs < 0 || !Number.isFinite(config.stuckTimeoutMs)) {
    throw new Error('Agent stuckTimeoutMs must be a finite number greater than or equal to 0')
  }

  if (config.repathIntervalMs < 0 || !Number.isFinite(config.repathIntervalMs)) {
    throw new Error('Agent repathIntervalMs must be a finite number greater than or equal to 0')
  }
}
