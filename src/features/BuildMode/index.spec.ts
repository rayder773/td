import { describe, expect, it, vi } from 'vitest'
import { structures } from '../../Definitions'
import { drawView, htmlView } from '../../core/testing'
import { BuildMode } from '.'
import type { BuildModeDeps, BuildModeModel } from '.'
import type { PlaceStructureResult, StructurePlacement, StructureTile } from '../Structures'

describe('BuildMode', () => {
  it('возвращает доступные игроку структуры и пустой слой preview', () => {
    const feature = createFeature()
    const view = feature.getView()

    expect(view.drawPreview).toMatchObject({
      type: 'layer',
      key: 'build-preview',
      children: [],
    })
    expect(
      htmlView(view.htmlBuildPanel)
        .getAllByRole('button')
        .map((button) => button.name()),
    ).toEqual(
      Object.values(structures)
        .filter((structure) => structure.playerBuildable)
        .map((structure) => structure.name),
    )
  })

  it('не показывает структуру, недоступную для ручного строительства', () => {
    const previousValue = structures.farm?.playerBuildable

    if (structures.farm !== undefined) {
      structures.farm.playerBuildable = false
    }

    try {
      const feature = createFeature()

      expect(
        htmlView(feature.getView().htmlBuildPanel)
          .getAllByRole('button')
          .map((button) => button.name()),
      ).not.toContain('Ферма')
    } finally {
      if (structures.farm !== undefined && previousValue !== undefined) {
        structures.farm.playerBuildable = previousValue
      }
    }
  })

  it('выбирает структуру и отменяет выбор повторным нажатием', () => {
    const feature = createFeature()

    htmlView(feature.getView().htmlBuildPanel).getByRole('button', { name: 'Башня' }).click()

    expect(isStructureSelected(feature, 'Башня')).toBe(true)

    htmlView(feature.getView().htmlBuildPanel).getByRole('button', { name: 'Башня' }).click()

    expect(isStructureSelected(feature, 'Башня')).toBe(false)
    expect(feature.getView().drawPreview.children).toEqual([])
  })

  it('рисует placement result у последней позиции указателя', () => {
    const getPlacement = vi.fn(createPlacement)
    const feature = createFeature({
      screenPointToWorldPoint: ({ x, y }) => ({ x: x + 10, y: y + 20 }),
      getPlacement,
    })

    htmlView(feature.getView().htmlBuildPanel).getByRole('button', { name: 'Башня' }).click()
    drawView(feature.getView().drawPreview).pointerMove({ x: 20, y: 10 })

    expect(getPreviewCells(feature)).toEqual([
      expect.objectContaining({ x: 20, y: 20, width: 10, height: 10 }),
      expect.objectContaining({ x: 30, y: 20, width: 10, height: 10 }),
      expect.objectContaining({ x: 20, y: 30, width: 10, height: 10 }),
      expect.objectContaining({ x: 30, y: 30, width: 10, height: 10 }),
    ])
    expect(getPlacement).toHaveBeenLastCalledWith('tower', { x: 2, y: 2 })

    htmlView(feature.getView().htmlBuildPanel).getByRole('button', { name: 'Стена' }).click()

    expect(getPreviewCells(feature)).toEqual([
      expect.objectContaining({ x: 30, y: 30, width: 10, height: 10 }),
    ])
  })

  it('отмечает невалидные клетки preview цветом ошибки', () => {
    const feature = createFeature({
      getPlacement: (definitionId, anchorTile) => ({
        definitionId,
        anchorTile,
        isValid: false,
        cells: [
          { ...anchorTile, isValid: false, reason: 'terrain' },
          { x: anchorTile.x + 1, y: anchorTile.y, isValid: true },
        ],
      }),
    })

    htmlView(feature.getView().htmlBuildPanel).getByRole('button', { name: 'Башня' }).click()
    drawView(feature.getView().drawPreview).pointerMove({ x: 20, y: 20 })

    expect(getPreviewCells(feature)).toEqual([
      expect.objectContaining({ fill: '#ff334488' }),
      expect.objectContaining({ fill: `${structures.tower?.color}88` }),
    ])
  })

  it('размещает структуру по anchor tile и очищает выбор после успеха', () => {
    const placeStructure = vi.fn(
      (definitionId: string, anchorTile: StructureTile): PlaceStructureResult => ({
        ok: true,
        structure: {
          id: 1,
          definitionId,
          anchorTile,
          footprintTiles: [{ ...anchorTile }],
        },
      }),
    )
    const feature = createFeature({ placeStructure })

    htmlView(feature.getView().htmlBuildPanel).getByRole('button', { name: 'Башня' }).click()
    drawView(feature.getView().drawPreview).click({ x: 20, y: 20 })

    expect(placeStructure).toHaveBeenCalledWith('tower', { x: 1, y: 1 })
    expect(isStructureSelected(feature, 'Башня')).toBe(false)
    expect(feature.getView().drawPreview.children).toEqual([])
  })

  it('сохраняет выбор после неуспешного размещения', () => {
    const feature = createFeature({
      placeStructure: (definitionId, anchorTile) => ({
        ok: false,
        reason: 'invalid-placement',
        placement: {
          definitionId,
          anchorTile,
          isValid: false,
          cells: [{ ...anchorTile, isValid: false, reason: 'terrain' }],
        },
      }),
    })

    htmlView(feature.getView().htmlBuildPanel).getByRole('button', { name: 'Ферма' }).click()
    drawView(feature.getView().drawPreview).click({ x: 10, y: 10 })

    expect(isStructureSelected(feature, 'Ферма')).toBe(true)
  })

  it('отменяет режим по Escape и правому нажатию', () => {
    const feature = createFeature()

    htmlView(feature.getView().htmlBuildPanel).getByRole('button', { name: 'Казарма' }).click()
    htmlView(feature.getView().htmlBuildPanel).keyDown({ key: 'Escape' })

    expect(isStructureSelected(feature, 'Казарма')).toBe(false)

    htmlView(feature.getView().htmlBuildPanel).getByRole('button', { name: 'Казарма' }).click()
    const preventDefault = vi.fn()
    drawView(feature.getView().drawPreview).contextMenu({
      x: 10,
      y: 10,
      preventDefault,
    })

    expect(preventDefault).toHaveBeenCalledOnce()
    expect(isStructureSelected(feature, 'Казарма')).toBe(false)
  })

  it('сохраняет последний preview после ухода указателя с canvas', () => {
    const feature = createFeature()

    htmlView(feature.getView().htmlBuildPanel).getByRole('button', { name: 'Стена' }).click()
    drawView(feature.getView().drawPreview).pointerMove({ x: 20, y: 20 })
    const preview = feature.getView().drawPreview.children

    drawView(feature.getView().drawPreview).pointerLeave({ x: 100, y: 100 })

    expect(feature.getView().drawPreview.children).toEqual(preview)
  })
})

function createFeature(deps: Partial<BuildModeDeps> = {}): BuildModeModel {
  return BuildMode({
    screenPointToWorldPoint: deps.screenPointToWorldPoint ?? ((point) => point),
    getWorldConfig:
      deps.getWorldConfig ??
      (() => ({
        tileSize: 10,
        bounds: { widthTiles: 10, heightTiles: 10 },
      })),
    getPlacement: deps.getPlacement ?? createPlacement,
    placeStructure:
      deps.placeStructure ??
      ((definitionId, anchorTile) => ({
        ok: true,
        structure: {
          id: 1,
          definitionId,
          anchorTile,
          footprintTiles: [{ ...anchorTile }],
        },
      })),
  })
}

function createPlacement(definitionId: string, anchorTile: StructureTile): StructurePlacement {
  const definition = structures[definitionId]

  if (definition === undefined) {
    return {
      definitionId,
      anchorTile,
      cells: [],
      isValid: false,
      reason: 'unknown-definition',
    }
  }

  return {
    definitionId,
    anchorTile,
    isValid: true,
    cells: definition.footprint.map((cell) => ({
      x: anchorTile.x + cell.x,
      y: anchorTile.y + cell.y,
      isValid: true,
    })),
  }
}

function getPreviewCells(feature: BuildModeModel) {
  return drawView(feature.getView().drawPreview).getAllByType('rect')
}

function isStructureSelected(feature: BuildModeModel, name: string): boolean {
  return htmlView(feature.getView().htmlBuildPanel).getByRole('button', { name }).isSelected()
}
