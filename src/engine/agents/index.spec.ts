import { describe, expect, it, vi } from 'vitest'
import { AutonomousAgents } from '.'
import type {
  AgentId,
  AgentMoveIntent,
  AgentPathRequest,
  AgentPoint,
  AutonomousAgentsDeps,
} from '.'
import type { PathfindingResult } from '../navigation'

type Movement = {
  canFly?: boolean
}

describe('AutonomousAgents', () => {
  it('создаёт idle agent без цели и не двигает его на tick', () => {
    const harness = createHarness()
    const agents = AutonomousAgents<Movement>(harness.deps)

    const agentId = agents.createAgent({
      ownerId: 'monster-1',
      speed: 2,
      movement: {},
    })
    harness.setPosition(agentId, { x: 0, y: 0 })
    agents.tick(16)

    expect(agents.getAgent(agentId)).toMatchObject({
      id: agentId,
      ownerId: 'monster-1',
      status: 'idle',
      path: [],
    })
    expect(harness.moveAgent).not.toHaveBeenCalled()
  })

  it('строит путь до цели и отдаёт movement intent к следующему waypoint', () => {
    const harness = createHarness({
      findPath: () => ({
        ok: true,
        path: [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
          { x: 2, y: 0 },
        ],
      }),
    })
    const agents = AutonomousAgents<Movement>(harness.deps)
    const agentId = agents.createAgent({
      ownerId: 'monster-1',
      speed: 4,
      movement: { canFly: false },
      goal: { point: { x: 2, y: 0 } },
    })

    harness.setPosition(agentId, { x: 0, y: 0 })
    agents.tick(100)

    expect(harness.findPath).toHaveBeenCalledWith({
      agentId,
      ownerId: 'monster-1',
      start: { x: 0, y: 0 },
      goal: { x: 2, y: 0 },
      movement: { canFly: false },
    })
    expect(harness.moveAgent).toHaveBeenCalledWith({
      agentId,
      ownerId: 'monster-1',
      deltaMs: 100,
      speed: 4,
      direction: { x: 1, y: 0 },
      velocity: { x: 4, y: 0 },
      target: { x: 1, y: 0 },
    })
    expect(agents.getAgent(agentId)).toMatchObject({
      status: 'moving',
      waypointIndex: 1,
    })
  })

  it('переходит к следующему waypoint, когда текущий достигнут', () => {
    const harness = createHarness({
      findPath: () => ({
        ok: true,
        path: [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
          { x: 2, y: 0 },
        ],
      }),
    })
    const agents = AutonomousAgents<Movement>(harness.deps)
    const agentId = agents.createAgent({
      ownerId: 'monster-1',
      speed: 1,
      movement: {},
      goal: { point: { x: 2, y: 0 } },
    })

    harness.setPosition(agentId, { x: 0, y: 0 })
    agents.tick(16)
    harness.setPosition(agentId, { x: 1, y: 0 })
    agents.tick(16)

    expect(harness.moveAgent).toHaveBeenLastCalledWith(
      expect.objectContaining({
        target: { x: 2, y: 0 },
      }),
    )
    expect(agents.getAgent(agentId)).toMatchObject({ waypointIndex: 2 })
  })

  it('отмечает цель достигнутой и вызывает callback один раз', () => {
    const onGoalReached = vi.fn()
    const harness = createHarness({
      findPath: () => ({ ok: true, path: [{ x: 0, y: 0 }] }),
      onGoalReached,
    })
    const agents = AutonomousAgents<Movement>(harness.deps)
    const agentId = agents.createAgent({
      ownerId: 'monster-1',
      speed: 1,
      movement: {},
      goal: { point: { x: 0, y: 0 } },
    })

    harness.setPosition(agentId, { x: 0, y: 0 })
    agents.tick(16)
    agents.tick(16)

    expect(agents.getAgent(agentId)).toMatchObject({
      status: 'reached',
      path: [],
    })
    expect(onGoalReached).toHaveBeenCalledOnce()
    expect(harness.moveAgent).not.toHaveBeenCalled()
  })

  it('помечает agent как failed, если путь не найден', () => {
    const onPathFailed = vi.fn()
    const harness = createHarness({
      findPath: () => ({ ok: false, reason: 'no-path' }),
      onPathFailed,
    })
    const agents = AutonomousAgents<Movement>(harness.deps)
    const agentId = agents.createAgent({
      ownerId: 'monster-1',
      speed: 1,
      movement: {},
      goal: { point: { x: 5, y: 0 } },
    })

    harness.setPosition(agentId, { x: 0, y: 0 })
    agents.tick(16)
    agents.tick(16)

    expect(agents.getAgent(agentId)).toMatchObject({ status: 'failed' })
    expect(onPathFailed).toHaveBeenCalledOnce()
    expect(harness.moveAgent).not.toHaveBeenCalled()
  })

  it('делает repath, когда agent застрял', () => {
    const onAgentStuck = vi.fn()
    const findPath = vi
      .fn<(request: AgentPathRequest<Movement>) => PathfindingResult>()
      .mockReturnValueOnce({
        ok: true,
        path: [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
        ],
      })
      .mockReturnValueOnce({
        ok: true,
        path: [
          { x: 0, y: 0 },
          { x: 0, y: 1 },
        ],
      })
    const harness = createHarness({ findPath, onAgentStuck })
    const agents = AutonomousAgents<Movement>(harness.deps, {
      stuckTimeoutMs: 30,
      repathIntervalMs: 10,
    })
    const agentId = agents.createAgent({
      ownerId: 'monster-1',
      speed: 1,
      movement: {},
      goal: { point: { x: 0, y: 1 } },
    })

    harness.setPosition(agentId, { x: 0, y: 0 })
    agents.tick(10)
    agents.tick(30)

    expect(onAgentStuck).toHaveBeenCalledOnce()
    expect(findPath).toHaveBeenCalledTimes(2)
    expect(harness.moveAgent).toHaveBeenLastCalledWith(
      expect.objectContaining({
        target: { x: 0, y: 1 },
      }),
    )
    expect(agents.getAgent(agentId)).toMatchObject({
      status: 'moving',
      path: [
        { x: 0, y: 0 },
        { x: 0, y: 1 },
      ],
    })
  })

  it('сбрасывает путь и movement profile при установке новой цели', () => {
    const harness = createHarness({
      findPath: () => ({ ok: true, path: [{ x: 1, y: 0 }] }),
    })
    const agents = AutonomousAgents<Movement>(harness.deps)
    const agentId = agents.createAgent({
      ownerId: 'monster-1',
      speed: 1,
      movement: { canFly: false },
    })

    harness.setPosition(agentId, { x: 1, y: 0 })
    agents.setGoal(agentId, { point: { x: 3, y: 0 } }, { canFly: true })
    agents.tick(16)

    expect(harness.findPath).toHaveBeenCalledWith(
      expect.objectContaining({
        movement: { canFly: true },
      }),
    )
    expect(agents.getAgent(agentId)).toMatchObject({
      status: 'moving',
      movement: { canFly: true },
    })
  })

  it('удаляет agent и больше не обновляет его', () => {
    const harness = createHarness({
      findPath: () => ({ ok: true, path: [{ x: 0, y: 0 }, { x: 1, y: 0 }] }),
    })
    const agents = AutonomousAgents<Movement>(harness.deps)
    const agentId = agents.createAgent({
      ownerId: 'monster-1',
      speed: 1,
      movement: {},
      goal: { point: { x: 1, y: 0 } },
    })

    harness.setPosition(agentId, { x: 0, y: 0 })
    agents.removeAgent(agentId)
    agents.tick(16)

    expect(agents.getAgent(agentId)).toBeNull()
    expect(agents.getAgents()).toEqual([])
    expect(harness.findPath).not.toHaveBeenCalled()
  })

  it('позволяет заменить deps во время runtime', () => {
    const firstMoveAgent = vi.fn()
    const secondMoveAgent = vi.fn()
    const harness = createHarness({
      moveAgent: firstMoveAgent,
      findPath: () => ({ ok: true, path: [{ x: 0, y: 0 }, { x: 1, y: 0 }] }),
    })
    const agents = AutonomousAgents<Movement>(harness.deps)
    const agentId = agents.createAgent({
      ownerId: 'monster-1',
      speed: 1,
      movement: {},
      goal: { point: { x: 1, y: 0 } },
    })

    agents.setDeps({ moveAgent: secondMoveAgent })
    harness.setPosition(agentId, { x: 0, y: 0 })
    agents.tick(16)

    expect(firstMoveAgent).not.toHaveBeenCalled()
    expect(secondMoveAgent).toHaveBeenCalledOnce()
  })

  it('валидирует speed, deltaMs и config', () => {
    const agents = AutonomousAgents<Movement>()

    expect(() =>
      agents.createAgent({
        ownerId: 'monster-1',
        speed: -1,
        movement: {},
      }),
    ).toThrow('speed')
    expect(() => agents.tick(Number.NaN)).toThrow('deltaMs')
    expect(() => agents.setConfig({ stuckTimeoutMs: -1 })).toThrow('stuckTimeoutMs')
  })
})

function createHarness(overrides: Partial<AutonomousAgentsDeps<Movement>> = {}): {
  deps: AutonomousAgentsDeps<Movement>
  findPath: ReturnType<typeof vi.fn<(request: AgentPathRequest<Movement>) => PathfindingResult>>
  moveAgent: ReturnType<typeof vi.fn<(intent: AgentMoveIntent) => void>>
  setPosition: (agentId: AgentId, position: AgentPoint) => void
} {
  const positions = new Map<AgentId, AgentPoint>()
  const findPath = vi.fn((request: AgentPathRequest<Movement>): PathfindingResult => {
    return overrides.findPath?.(request) ?? { ok: false, reason: 'no-path' }
  })
  const moveAgent = vi.fn((intent: AgentMoveIntent): void => {
    overrides.moveAgent?.(intent)
  })

  return {
    deps: {
      getAgentPosition: (agentId) => positions.get(agentId) ?? null,
      findPath,
      moveAgent,
      onGoalReached: overrides.onGoalReached,
      onPathFailed: overrides.onPathFailed,
      onAgentStuck: overrides.onAgentStuck,
    },
    findPath,
    moveAgent,
    setPosition(agentId, position): void {
      positions.set(agentId, position)
    },
  }
}
