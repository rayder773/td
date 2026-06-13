import { describe, expect, it } from 'vitest'
import { drawView } from '../../core/testing'
import { buildings } from '../BuildPlacement/definitions'
import { Buildings } from '.'
import type { BuildingsDeps, BuildingsModel } from '.'

describe('Buildings', () => {
  it('возвращает пустой слой зданий и свободную местность', () => {
    const feature = createFeature()

    expect(feature.getView()).toMatchObject({
      type: 'layer',
      key: 'built-buildings',
      children: [],
    })
    expect(feature.isOccupied({ x: 2, y: 3 })).toBe(false)
  })

  it('сохраняет построенное здание', () => {
    const feature = createFeature()
    const building = {
      definitionId: 'tower',
      anchorTile: { x: 2, y: 3 },
      footprintTiles: [
        { x: 2, y: 3 },
        { x: 3, y: 3 },
        { x: 2, y: 4 },
        { x: 3, y: 4 },
      ],
    }

    feature.placeBuilding(building)

    expect(feature.getState().buildings).toEqual([building])
  })

  it('реактивно рисует построенное здание на местности', () => {
    const feature = createFeature({
      getWorldConfig: () => ({
        tileSize: 16,
        bounds: { widthTiles: 10, heightTiles: 10 },
      }),
    })

    feature.placeBuilding({
      definitionId: 'tower',
      anchorTile: { x: 2, y: 3 },
      footprintTiles: [
        { x: 2, y: 3 },
        { x: 3, y: 3 },
      ],
    })

    expect(getBuildingCells(feature)).toEqual([
      expect.objectContaining({
        x: 32,
        y: 48,
        width: 16,
        height: 16,
        fill: buildings.tower?.color,
      }),
      expect.objectContaining({
        x: 48,
        y: 48,
        width: 16,
        height: 16,
        fill: buildings.tower?.color,
      }),
    ])
  })

  it('считает каждую клетку построенного здания занятой', () => {
    const feature = createFeature()

    feature.placeBuilding({
      definitionId: 'barracks',
      anchorTile: { x: 4, y: 5 },
      footprintTiles: [
        { x: 4, y: 5 },
        { x: 5, y: 5 },
        { x: 6, y: 5 },
      ],
    })

    expect(feature.isOccupied({ x: 4, y: 5 })).toBe(true)
    expect(feature.isOccupied({ x: 5, y: 5 })).toBe(true)
    expect(feature.isOccupied({ x: 6, y: 5 })).toBe(true)
    expect(feature.isOccupied({ x: 7, y: 5 })).toBe(false)
  })

  it('сохраняет и рисует несколько зданий, не затирая построенные ранее', () => {
    const feature = createFeature()

    feature.placeBuilding({
      definitionId: 'wall',
      anchorTile: { x: 1, y: 1 },
      footprintTiles: [{ x: 1, y: 1 }],
    })
    feature.placeBuilding({
      definitionId: 'farm',
      anchorTile: { x: 4, y: 2 },
      footprintTiles: [
        { x: 4, y: 2 },
        { x: 5, y: 2 },
      ],
    })

    expect(feature.getState().buildings).toHaveLength(2)
    expect(getBuildingCells(feature)).toEqual([
      expect.objectContaining({ x: 10, y: 10, fill: buildings.wall?.color }),
      expect.objectContaining({ x: 40, y: 20, fill: buildings.farm?.color }),
      expect.objectContaining({ x: 50, y: 20, fill: buildings.farm?.color }),
    ])
    expect(feature.isOccupied({ x: 1, y: 1 })).toBe(true)
    expect(feature.isOccupied({ x: 5, y: 2 })).toBe(true)
  })
})

function createFeature(deps: Partial<BuildingsDeps> = {}): BuildingsModel {
  return Buildings({
    getWorldConfig:
      deps.getWorldConfig ??
      (() => ({
        tileSize: 10,
        bounds: { widthTiles: 10, heightTiles: 10 },
      })),
  })
}

function getBuildingCells(feature: BuildingsModel) {
  return drawView(feature.getView()).getAllByType('rect')
}
