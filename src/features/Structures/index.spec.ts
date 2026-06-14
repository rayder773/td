import { describe, expect, it } from 'vitest'
import { drawView } from '../../core/testing'
import { structures } from '../../Definitions'
import { Structures } from '.'
import type { StructuresDeps, StructuresModel } from '.'

describe('Structures', () => {
  it('возвращает пустой слой структур и свободную местность', () => {
    const feature = createFeature()

    expect(feature.getView()).toMatchObject({
      type: 'layer',
      key: 'structures',
      children: [],
    })
    expect(feature.isOccupied({ x: 2, y: 3 })).toBe(false)
  })

  it('рассчитывает допустимое размещение по footprint definition', () => {
    const feature = createFeature()

    expect(feature.getPlacement('tower', { x: 2, y: 3 })).toEqual({
      definitionId: 'tower',
      anchorTile: { x: 2, y: 3 },
      isValid: true,
      cells: [
        { x: 2, y: 3, isValid: true },
        { x: 3, y: 3, isValid: true },
        { x: 2, y: 4, isValid: true },
        { x: 3, y: 4, isValid: true },
      ],
    })
  })

  it('позволяет передавать getPlacement как callback без контекста модели', () => {
    const feature = createFeature()
    const getPlacement = feature.getPlacement

    expect(getPlacement('wall', { x: 2, y: 3 })).toMatchObject({
      definitionId: 'wall',
      anchorTile: { x: 2, y: 3 },
      isValid: true,
    })
  })

  it('возвращает отдельную ошибку для неизвестного definition', () => {
    const feature = createFeature()

    expect(feature.getPlacement('unknown', { x: 2, y: 3 })).toEqual({
      definitionId: 'unknown',
      anchorTile: { x: 2, y: 3 },
      cells: [],
      isValid: false,
      reason: 'unknown-definition',
    })
    expect(feature.placeStructure('unknown', { x: 2, y: 3 })).toMatchObject({
      ok: false,
      reason: 'unknown-definition',
    })
    expect(feature.getState().structures).toEqual([])
  })

  it('помечает клетки по рельефу, границам мира и занятости', () => {
    const terrainInvalidTile = { x: 1, y: 1 }
    const missingTerrainTile = { x: 2, y: 1 }
    const feature = createFeature({
      getWorldConfig: () => ({
        tileSize: 10,
        bounds: { widthTiles: 3, heightTiles: 3 },
      }),
      getTerrainAtTile: (x, y) => {
        if (x === terrainInvalidTile.x && y === terrainInvalidTile.y) {
          return 'water'
        }

        if (x === missingTerrainTile.x && y === missingTerrainTile.y) {
          return null
        }

        return 'grass'
      },
    })
    feature.placeStructure('wall', { x: 1, y: 2 })

    expect(feature.getPlacement('tower', { x: 1, y: 1 }).cells).toEqual([
      { x: 1, y: 1, isValid: false, reason: 'terrain' },
      { x: 2, y: 1, isValid: false, reason: 'missing-terrain' },
      { x: 1, y: 2, isValid: false, reason: 'occupied' },
      { x: 2, y: 2, isValid: true },
    ])
    expect(feature.getPlacement('tower', { x: -1, y: -1 }).cells).toContainEqual({
      x: -1,
      y: -1,
      isValid: false,
      reason: 'outside-world',
    })
  })

  it('сохраняет допустимые структуры с последовательными id', () => {
    const feature = createFeature()

    const first = feature.placeStructure('wall', { x: 1, y: 1 })
    const second = feature.placeStructure('farm', { x: 4, y: 2 })

    expect(first).toEqual({
      ok: true,
      structure: {
        id: 1,
        definitionId: 'wall',
        anchorTile: { x: 1, y: 1 },
        footprintTiles: [{ x: 1, y: 1 }],
      },
    })
    expect(second).toMatchObject({
      ok: true,
      structure: {
        id: 2,
        definitionId: 'farm',
      },
    })
    expect(feature.getState().structures).toHaveLength(2)
    expect(feature.isOccupied({ x: 1, y: 1 })).toBe(true)
    expect(feature.isOccupied({ x: 5, y: 4 })).toBe(true)
    expect(feature.isOccupied({ x: 6, y: 4 })).toBe(false)
  })

  it('повторно валидирует размещение перед сохранением', () => {
    let terrain: 'grass' | 'water' = 'grass'
    const feature = createFeature({
      getTerrainAtTile: () => terrain,
    })

    expect(feature.getPlacement('farm', { x: 1, y: 1 }).isValid).toBe(true)

    terrain = 'water'

    expect(feature.placeStructure('farm', { x: 1, y: 1 })).toMatchObject({
      ok: false,
      reason: 'invalid-placement',
    })
    expect(feature.getState().structures).toEqual([])
  })

  it('реактивно рисует размещенные структуры', () => {
    const feature = createFeature({
      getWorldConfig: () => ({
        tileSize: 16,
        bounds: { widthTiles: 10, heightTiles: 10 },
      }),
    })

    feature.placeStructure('tower', { x: 2, y: 3 })
    feature.placeStructure('wall', { x: 5, y: 5 })

    expect(getStructureCells(feature)).toEqual([
      expect.objectContaining({
        x: 32,
        y: 48,
        width: 16,
        height: 16,
        fill: structures.tower?.color,
      }),
      expect.objectContaining({ x: 48, y: 48, fill: structures.tower?.color }),
      expect.objectContaining({ x: 32, y: 64, fill: structures.tower?.color }),
      expect.objectContaining({ x: 48, y: 64, fill: structures.tower?.color }),
      expect.objectContaining({ x: 80, y: 80, fill: structures.wall?.color }),
    ])
  })

  it('рисует заданный в definition бордер структуры', () => {
    const feature = createFeature()

    feature.placeStructure('stronghold', { x: 1, y: 1 })

    expect(getStructureCells(feature)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          fill: structures.stronghold?.color,
          stroke: {
            color: structures.stronghold?.borderColor,
            width: structures.stronghold?.borderWidth,
          },
        }),
      ]),
    )
  })
})

function createFeature(deps: Partial<StructuresDeps> = {}): StructuresModel {
  return Structures({
    getWorldConfig:
      deps.getWorldConfig ??
      (() => ({
        tileSize: 10,
        bounds: { widthTiles: 10, heightTiles: 10 },
      })),
    getTerrainAtTile: deps.getTerrainAtTile ?? (() => 'grass'),
  })
}

function getStructureCells(feature: StructuresModel) {
  return drawView(feature.getView()).getAllByType('rect')
}
