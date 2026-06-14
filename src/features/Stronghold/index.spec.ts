import { describe, expect, it, vi } from 'vitest'
import { drawView, htmlView } from '../../core/testing'
import { structures } from '../../Definitions'
import { BuildMode } from '../BuildMode'
import { Stronghold } from '.'
import type { PlaceStructureResult, StructurePlacement, StructureTile } from '../Structures'
import type { TerrainType } from '../World/definitions'
import type { StrongholdDeps, StrongholdModel } from '.'

const nonWaterTerrain: TerrainType[] = [
  'river',
  'bridge',
  'sand',
  'path',
  'grass',
  'forest',
  'mountain',
  'snow',
]

describe('Stronghold', () => {
  it('описывает базу как недоступное игроку здание на любой местности кроме воды', () => {
    expect(structures.stronghold).toMatchObject({
      key: 'stronghold',
      name: 'База',
      playerBuildable: false,
      color: '#dc2626',
      borderColor: '#450a0a',
      borderWidth: 2,
      maxHealth: 250,
      footprint: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 0, y: 1 },
        { x: 1, y: 1 },
      ],
    })
    expect(structures.stronghold?.allowedTerrain).toEqual(expect.arrayContaining(nonWaterTerrain))
    expect(structures.stronghold?.allowedTerrain).toHaveLength(nonWaterTerrain.length)
    expect(structures.stronghold?.allowedTerrain).not.toContain('water')
  })

  it('не показывает базу среди доступных игроку зданий', () => {
    const buildMode = BuildMode()
    const buildingNames = htmlView(buildMode.getView().htmlBuildPanel)
      .getAllByRole('button')
      .map((button) => button.name())

    expect(buildingNames).not.toContain('База')
  })

  it('задает начальное здоровье из maxHealth в definition', () => {
    const feature = createFeature()

    expect(feature.getState()).toEqual({
      health: 250,
      structure: null,
    })

    expect(Object.keys(feature.getState())).toEqual(['health', 'structure'])
  })

  it('при старте размещает одну базу в единственном подходящем месте', () => {
    const placeStructure = vi.fn(createSuccessfulPlacement)
    const feature = createFeature({
      getWorldConfig: () => ({
        tileSize: 10,
        bounds: { widthTiles: 4, heightTiles: 3 },
      }),
      getPlacement: (definitionId, anchorTile) =>
        createPlacement(definitionId, anchorTile, anchorTile.x === 2 && anchorTile.y === 1),
      placeStructure,
    })

    feature.start()

    expect(placeStructure).toHaveBeenCalledOnce()
    expect(placeStructure).toHaveBeenCalledWith('stronghold', { x: 2, y: 1 })
    expect(feature.getState().structure).toEqual(
      expect.objectContaining({
        definitionId: 'stronghold',
        anchorTile: { x: 2, y: 1 },
      }),
    )
  })

  it('случайно выбирает только среди подходящих мест', () => {
    const firstPlacement = vi.fn(createSuccessfulPlacement)
    const lastPlacement = vi.fn(createSuccessfulPlacement)
    const getPlacement = (definitionId: string, anchorTile: StructureTile) =>
      createPlacement(
        definitionId,
        anchorTile,
        (anchorTile.x === 1 && anchorTile.y === 0) || (anchorTile.x === 1 && anchorTile.y === 1),
      )
    const firstFeature = createFeature({
      getPlacement,
      placeStructure: firstPlacement,
    })
    const lastFeature = createFeature({
      getPlacement,
      placeStructure: lastPlacement,
    })

    const random = vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(0.999_999)

    try {
      firstFeature.start()
      lastFeature.start()
    } finally {
      random.mockRestore()
    }

    expect(firstPlacement).toHaveBeenCalledWith('stronghold', { x: 1, y: 0 })
    expect(lastPlacement).toHaveBeenCalledWith('stronghold', { x: 1, y: 1 })
  })

  it('не размещает базу, если в мире нет подходящего места', () => {
    const placeStructure = vi.fn(createSuccessfulPlacement)
    const feature = createFeature({
      getPlacement: (definitionId, anchorTile) => createPlacement(definitionId, anchorTile, false),
      placeStructure,
    })

    feature.start()

    expect(placeStructure).not.toHaveBeenCalled()
    expect(feature.getState().structure).toBeNull()
    expect(feature.getView().children).toEqual([])
  })

  it('рисует полную полосу здоровья над размещенной базой', () => {
    const feature = createFeature({
      getPlacement: (definitionId, anchorTile) =>
        createPlacement(definitionId, anchorTile, anchorTile.x === 0 && anchorTile.y === 0),
      placeStructure: (definitionId, anchorTile) => ({
        ok: true,
        structure: {
          id: 1,
          definitionId,
          anchorTile,
          footprintTiles: [
            { x: anchorTile.x, y: anchorTile.y },
            { x: anchorTile.x + 1, y: anchorTile.y },
            { x: anchorTile.x, y: anchorTile.y + 1 },
            { x: anchorTile.x + 1, y: anchorTile.y + 1 },
          ],
        },
      }),
    })

    feature.start()

    const [background, health] = drawView(feature.getView()).getAllByType('rect')

    expect(feature.getView()).toMatchObject({
      type: 'layer',
      key: 'stronghold',
    })
    expect(background).toEqual(
      expect.objectContaining({
        x: 0,
        width: 20,
        height: 8,
        stroke: {
          color: '#ffffff',
          width: 2,
        },
      }),
    )
    expect(background?.y).toBeLessThan(0)
    expect(health).toEqual(
      expect.objectContaining({
        x: background?.x,
        y: background?.y,
        width: background?.width,
        height: background?.height,
      }),
    )
  })

  it('возвращает прямоугольник размещенной базы в координатах мира', () => {
    const feature = createFeature({
      getPlacement: (definitionId, anchorTile) =>
        createPlacement(definitionId, anchorTile, anchorTile.x === 2 && anchorTile.y === 1),
    })

    expect(feature.getWorldRect()).toBeNull()

    feature.start()

    expect(feature.getWorldRect()).toEqual({
      x: 20,
      y: 10,
      width: 20,
      height: 20,
    })
  })
})

function createFeature(deps: Partial<StrongholdDeps> = {}): StrongholdModel {
  return Stronghold({
    getWorldConfig:
      deps.getWorldConfig ??
      (() => ({
        tileSize: 10,
        bounds: { widthTiles: 4, heightTiles: 3 },
      })),
    getPlacement:
      deps.getPlacement ??
      ((definitionId, anchorTile) => createPlacement(definitionId, anchorTile, true)),
    placeStructure: deps.placeStructure ?? createSuccessfulPlacement,
  })
}

function createPlacement(
  definitionId: string,
  anchorTile: StructureTile,
  isValid: boolean,
): StructurePlacement {
  return {
    definitionId,
    anchorTile,
    cells: [
      isValid
        ? { ...anchorTile, isValid: true }
        : { ...anchorTile, isValid: false, reason: 'terrain' },
    ],
    isValid,
  }
}

function createSuccessfulPlacement(
  definitionId: string,
  anchorTile: StructureTile,
): PlaceStructureResult {
  return {
    ok: true,
    structure: {
      id: 1,
      definitionId,
      anchorTile,
      footprintTiles: [
        { x: anchorTile.x, y: anchorTile.y },
        { x: anchorTile.x + 1, y: anchorTile.y },
        { x: anchorTile.x, y: anchorTile.y + 1 },
        { x: anchorTile.x + 1, y: anchorTile.y + 1 },
      ],
    },
  }
}
