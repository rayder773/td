import { describe, expect, it, vi } from 'vitest'
import { Monsters } from '.'
import type { MonstersDeps, MonstersModel } from '.'
import type { PathfindingResult } from '../../engine/navigation'

describe('Monsters', () => {
  it('возвращает пустой draw layer до spawn', () => {
    const feature = createFeature()

    expect(feature.getView()).toMatchObject({
      type: 'layer',
      key: 'monsters',
      children: [],
      zIndex: 25,
    })
  })

  it('не создаёт монстра для неизвестного definition или отсутствующей цели', () => {
    const featureWithoutTarget = createFeature({ getTargetTile: () => null })
    const feature = createFeature()

    expect(feature.spawnMonster('unknown', { x: 0, y: 0 })).toEqual({
      ok: false,
      reason: 'unknown-definition',
    })
    expect(featureWithoutTarget.spawnMonster('grunt', { x: 0, y: 0 })).toEqual({
      ok: false,
      reason: 'missing-target',
    })
  })

  it('создаёт монстра, рисует его и строит путь через deps', () => {
    const findPath = vi.fn<MonstersDeps['findPath']>(() => ({
      ok: true,
      path: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
    }))
    const feature = createFeature({ findPath })

    const result = feature.spawnMonster('grunt', { x: 0, y: 0 })

    expect(result).toMatchObject({
      ok: true,
      monster: {
        id: 1,
        definitionId: 'grunt',
        health: 40,
        position: { x: 0, y: 0 },
        status: 'moving',
      },
    })
    feature.tick(16)

    expect(findPath).toHaveBeenCalledWith({
      start: { x: 0, y: 0 },
      goal: { x: 1, y: 0 },
      blockedTerrain: ['water', 'river', 'mountain', 'snow'],
      terrainCosts: {
        forest: 1.5,
        sand: 1.2,
        path: 0.75,
      },
      allowDiagonal: true,
    })
    const monsterNode = feature.getView().children[0]

    expect(monsterNode).toMatchObject({
      type: 'circle',
      key: '1',
      x: expect.any(Number),
      y: expect.any(Number),
      fill: '#7c3aed',
    })
    expect(monsterNode).toMatchObject({ type: 'circle' })

    if (monsterNode?.type !== 'circle') {
      throw new Error('Expected monster to render as circle')
    }

    expect(monsterNode.radius).toBeCloseTo(2.8)
  })

  it('двигает монстра по пути на tick', () => {
    const feature = createFeature({
      findPath: () => ({
        ok: true,
        path: [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
        ],
      }),
    })

    feature.spawnMonster('grunt', { x: 0, y: 0 })
    feature.tick(250)

    expect(feature.getState().monsters[0]).toMatchObject({
      position: { x: 0.5, y: 0 },
      status: 'moving',
      pathStatus: 'moving',
    })
  })

  it('помечает монстра достигшим цели и вызывает callback', () => {
    const onMonsterReachedTarget = vi.fn()
    const feature = createFeature({
      onMonsterReachedTarget,
      getTargetTile: () => ({ x: 0, y: 0 }),
      findPath: () => ({ ok: true, path: [{ x: 0, y: 0 }] }),
    })

    feature.spawnMonster('grunt', { x: 0, y: 0 })
    feature.tick(16)
    feature.tick(16)

    expect(feature.getState().monsters[0]).toMatchObject({
      status: 'reached-target',
      pathStatus: 'reached',
    })
    expect(onMonsterReachedTarget).toHaveBeenCalledOnce()
  })

  it('помечает pathStatus failed, если путь не найден', () => {
    const feature = createFeature({
      findPath: () => ({ ok: false, reason: 'no-path' }),
    })

    feature.spawnMonster('grunt', { x: 0, y: 0 })
    feature.tick(16)

    expect(feature.getState().monsters[0]).toMatchObject({
      status: 'moving',
      pathStatus: 'failed',
    })
  })
})

function createFeature(deps: Partial<MonstersDeps> = {}): MonstersModel {
  return Monsters({
    getWorldConfig:
      deps.getWorldConfig ??
      (() => ({
        tileSize: 10,
        bounds: { widthTiles: 3, heightTiles: 3 },
      })),
    getTargetTile: deps.getTargetTile ?? (() => ({ x: 1, y: 0 })),
    findPath: deps.findPath ?? (() => defaultPath()),
    onMonsterReachedTarget: deps.onMonsterReachedTarget,
  })
}

function defaultPath(): PathfindingResult {
  return {
    ok: true,
    path: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ],
  }
}
