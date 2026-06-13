import { describe, expect, it, vi } from 'vitest'
import { drawView, htmlView } from '../../core/testing'
import { BuildPlacement } from '.'
import { buildings } from './definitions'
import type { BuildPlacementDeps, BuildPlacementModel } from '.'

describe('BuildPlacement', () => {
  it('возвращает список зданий и пустой слой размещения', () => {
    const feature = createFeature()
    const view = feature.getView()
    const buildingList = htmlView(view.htmlBuildingList)

    expect(view.drawPlacement).toMatchObject({
      type: 'layer',
      key: 'build-placement',
      children: [],
    })
    expect(buildingList.getAllByRole('button').map((button) => button.name())).toEqual(
      Object.values(buildings).map((building) => building.name),
    )
  })

  it('выбирает здание и отменяет выбор повторным нажатием', () => {
    const feature = createFeature()

    htmlView(feature.getView().htmlBuildingList).getByRole('button', { name: 'Башня' }).click()

    expect(isBuildingSelected(feature, 'Башня')).toBe(true)

    htmlView(feature.getView().htmlBuildingList).getByRole('button', { name: 'Башня' }).click()

    expect(isBuildingSelected(feature, 'Башня')).toBe(false)
    expect(feature.getView().drawPlacement.children).toEqual([])
  })

  it('реактивно рисует область выбранного здания у последней позиции указателя', () => {
    const feature = createFeature({
      screenPointToWorldPoint: ({ x, y }) => ({ x: x + 10, y: y + 20 }),
    })

    htmlView(feature.getView().htmlBuildingList).getByRole('button', { name: 'Башня' }).click()
    drawView(feature.getView().drawPlacement).pointerMove({ x: 20, y: 10 })

    expect(getPlacementCells(feature)).toEqual([
      expect.objectContaining({ x: 20, y: 20, width: 10, height: 10 }),
      expect.objectContaining({ x: 30, y: 20, width: 10, height: 10 }),
      expect.objectContaining({ x: 20, y: 30, width: 10, height: 10 }),
      expect.objectContaining({ x: 30, y: 30, width: 10, height: 10 }),
    ])

    htmlView(feature.getView().htmlBuildingList).getByRole('button', { name: 'Стена' }).click()

    expect(getPlacementCells(feature)).toEqual([
      expect.objectContaining({ x: 30, y: 30, width: 10, height: 10 }),
    ])
  })

  it('помечает недопустимые клетки по рельефу, границам и занятости', () => {
    const terrainInvalidTile = { x: 1, y: 1 }
    const missingTerrainTile = { x: 2, y: 1 }
    const occupiedTile = { x: 1, y: 2 }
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
      isOccupied: ({ x, y }) => x === occupiedTile.x && y === occupiedTile.y,
    })

    htmlView(feature.getView().htmlBuildingList).getByRole('button', { name: 'Башня' }).click()
    drawView(feature.getView().drawPlacement).pointerMove({ x: 20, y: 20 })

    expect(getPlacementCells(feature).map((cell) => cell.data)).toEqual([
      expect.objectContaining({ isValid: false, reason: 'terrain' }),
      expect.objectContaining({ isValid: false, reason: 'missing-terrain' }),
      expect.objectContaining({ isValid: false, reason: 'occupied' }),
      expect.objectContaining({ isValid: true }),
    ])

    drawView(feature.getView().drawPlacement).pointerMove({ x: 0, y: 0 })

    expect(getPlacementCells(feature).map((cell) => cell.data)).toContainEqual(
      expect.objectContaining({
        isValid: false,
        reason: 'outside-world',
      }),
    )
  })

  it('размещает здание в допустимой позиции и очищает выбор', () => {
    const placeBuilding = vi.fn()
    const feature = createFeature({ placeBuilding })

    htmlView(feature.getView().htmlBuildingList).getByRole('button', { name: 'Башня' }).click()
    drawView(feature.getView().drawPlacement).click({ x: 20, y: 20 })

    expect(placeBuilding).toHaveBeenCalledWith({
      definitionId: 'tower',
      anchorTile: { x: 1, y: 1 },
      footprintTiles: [
        { x: 1, y: 1 },
        { x: 2, y: 1 },
        { x: 1, y: 2 },
        { x: 2, y: 2 },
      ],
    })
    expect(isBuildingSelected(feature, 'Башня')).toBe(false)
    expect(feature.getView().drawPlacement.children).toEqual([])
  })

  it('сохраняет выбор и не размещает здание в недопустимой позиции', () => {
    const feature = createFeature({
      getWorldConfig: () => ({
        tileSize: 10,
        bounds: { widthTiles: 3, heightTiles: 3 },
      }),
      getTerrainAtTile: () => 'water',
    })

    htmlView(feature.getView().htmlBuildingList).getByRole('button', { name: 'Ферма' }).click()
    drawView(feature.getView().drawPlacement).click({ x: 10, y: 10 })

    expect(isBuildingSelected(feature, 'Ферма')).toBe(true)
  })

  it('отменяет размещение по Escape и правому нажатию', () => {
    const feature = createFeature()

    htmlView(feature.getView().htmlBuildingList).getByRole('button', { name: 'Казарма' }).click()
    htmlView(feature.getView().htmlBuildingList).keyDown({ key: 'Escape' })

    expect(isBuildingSelected(feature, 'Казарма')).toBe(false)

    htmlView(feature.getView().htmlBuildingList).getByRole('button', { name: 'Казарма' }).click()
    const preventDefault = vi.fn()
    drawView(feature.getView().drawPlacement).contextMenu({
      x: 10,
      y: 10,
      preventDefault,
    })

    expect(preventDefault).toHaveBeenCalledOnce()
    expect(isBuildingSelected(feature, 'Казарма')).toBe(false)
  })

  it('сохраняет последний preview после ухода указателя с canvas', () => {
    const feature = createFeature()

    htmlView(feature.getView().htmlBuildingList).getByRole('button', { name: 'Стена' }).click()
    drawView(feature.getView().drawPlacement).pointerMove({ x: 20, y: 20 })
    const preview = feature.getView().drawPlacement.children

    drawView(feature.getView().drawPlacement).pointerLeave({ x: 100, y: 100 })

    expect(feature.getView().drawPlacement.children).toEqual(preview)
  })
})

function createFeature(deps: Partial<BuildPlacementDeps> = {}): BuildPlacementModel {
  return BuildPlacement({
    screenPointToWorldPoint: deps.screenPointToWorldPoint ?? ((point) => point),
    getWorldConfig:
      deps.getWorldConfig ??
      (() => ({
        tileSize: 10,
        bounds: { widthTiles: 10, heightTiles: 10 },
      })),
    getTerrainAtTile: deps.getTerrainAtTile ?? (() => 'grass'),
    isOccupied: deps.isOccupied ?? (() => false),
    placeBuilding: deps.placeBuilding ?? (() => undefined),
  })
}

function getPlacementCells(feature: BuildPlacementModel) {
  return drawView(feature.getView().drawPlacement).getAllByType('rect')
}

function isBuildingSelected(feature: BuildPlacementModel, name: string): boolean {
  return htmlView(feature.getView().htmlBuildingList).getByRole('button', { name }).isSelected()
}
