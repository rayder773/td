import { describe, expect, it, vi } from 'vitest'
import { Waves } from '.'
import type { WavesDeps, WavesModel } from '.'
import type { TerrainType } from '../World/definitions'

describe('Waves', () => {
  it('не спавнит монстра, если нет target tile', () => {
    const spawnMonster = vi.fn<WavesDeps['spawnMonster']>(() => ({
      ok: false,
      reason: 'missing-target',
    }))
    const feature = createFeature({
      getTargetRect: () => null,
      spawnMonster,
    })

    feature.start()

    expect(feature.getState()).toEqual({
      spawnedCount: 0,
      status: 'blocked',
    })
    expect(spawnMonster).not.toHaveBeenCalled()
  })

  it('находит доступную edge клетку и спавнит стартового grunt', () => {
    const spawnMonster = vi.fn<WavesDeps['spawnMonster']>(() => ({
      ok: true,
      monster: {
        id: 1,
        definitionId: 'grunt',
        health: 40,
        position: { x: 0, y: 0 },
        status: 'moving',
        pathStatus: 'moving',
        agentId: 1,
      },
    }))
    const findPath = vi.fn<WavesDeps['findPath']>(() => ({ ok: true, path: [] }))
    const feature = createFeature({
      findPath,
      spawnMonster,
      getTerrainAtTile: createTerrainGetter([
        ['grass', 'water', 'grass'],
        ['grass', 'grass', 'grass'],
        ['grass', 'grass', 'grass'],
      ]),
    })

    feature.start()

    expect(spawnMonster).toHaveBeenCalledWith('grunt', { x: 0, y: 0 })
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
    expect(feature.getState()).toEqual({
      spawnedCount: 1,
      status: 'running',
    })
  })

  it('пропускает занятые, заблокированные и непроходимые spawn candidates', () => {
    const spawnMonster = vi.fn<WavesDeps['spawnMonster']>(() => ({
      ok: true,
      monster: {
        id: 1,
        definitionId: 'grunt',
        health: 40,
        position: { x: 2, y: 0 },
        status: 'moving',
        pathStatus: 'moving',
        agentId: 1,
      },
    }))
    const feature = createFeature({
      spawnMonster,
      getTerrainAtTile: createTerrainGetter([
        ['water', 'grass', 'grass'],
        ['grass', 'grass', 'grass'],
        ['grass', 'grass', 'grass'],
      ]),
      isOccupied: (tile) => tile.x === 1 && tile.y === 0,
      findPath: (request) =>
        request.start.x === 2 && request.start.y === 0
          ? { ok: true, path: [] }
          : { ok: false, reason: 'no-path' },
    })

    feature.start()

    expect(spawnMonster).toHaveBeenCalledWith('grunt', { x: 2, y: 0 })
  })

  it('выбирает свободную клетку рядом с target rect как цель волны', () => {
    const findPath = vi.fn<WavesDeps['findPath']>(() => ({ ok: true, path: [] }))
    const feature = createFeature({
      findPath,
      getTargetRect: () => ({ x: 10, y: 10, width: 20, height: 20 }),
      isOccupied: (tile) => tile.x === 1 && tile.y === 0,
    })

    feature.start()

    expect(findPath).toHaveBeenCalledWith(
      expect.objectContaining({
        goal: { x: 2, y: 0 },
      }),
    )
  })

  it('спавнит стартовую волну только один раз до reset', () => {
    const spawnMonster = vi.fn<WavesDeps['spawnMonster']>(() => ({
      ok: true,
      monster: {
        id: 1,
        definitionId: 'grunt',
        health: 40,
        position: { x: 0, y: 0 },
        status: 'moving',
        pathStatus: 'moving',
        agentId: 1,
      },
    }))
    const feature = createFeature({ spawnMonster })

    feature.start()
    feature.tick(16)
    feature.tick(16)

    expect(spawnMonster).toHaveBeenCalledOnce()

    feature.stop()
    feature.tick(16)

    expect(spawnMonster).toHaveBeenCalledTimes(2)
  })

  it('помечает волну blocked, если spawnMonster вернул ошибку', () => {
    const feature = createFeature({
      spawnMonster: () => ({ ok: false, reason: 'missing-target' }),
    })

    feature.start()

    expect(feature.getState()).toEqual({
      spawnedCount: 0,
      status: 'blocked',
    })
  })
})

function createFeature(deps: Partial<WavesDeps> = {}): WavesModel {
  return Waves({
    getWorldConfig:
      deps.getWorldConfig ??
      (() => ({
        tileSize: 10,
        bounds: { widthTiles: 3, heightTiles: 3 },
      })),
    getTerrainAtTile: deps.getTerrainAtTile ?? (() => 'grass'),
    isOccupied: deps.isOccupied ?? (() => false),
    getTargetRect: deps.getTargetRect ?? (() => ({ x: 10, y: 10, width: 10, height: 10 })),
    findPath: deps.findPath ?? (() => ({ ok: true, path: [] })),
    spawnMonster:
      deps.spawnMonster ??
      (() => ({
        ok: true,
        monster: {
          id: 1,
          definitionId: 'grunt',
          health: 40,
          position: { x: 0, y: 0 },
          status: 'moving',
          pathStatus: 'moving',
          agentId: 1,
        },
      })),
  })
}

function createTerrainGetter(rows: TerrainType[][]): WavesDeps['getTerrainAtTile'] {
  return (x, y) => rows[y]?.[x] ?? null
}
