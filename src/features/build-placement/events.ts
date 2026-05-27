import type { Point } from '../../core/geometry'

export type BuildPlacementEventPayloads = {
  'buildPlacement.buildingToggled': { definitionId: string }
  'buildPlacement.pointerMoved': Point
  'buildPlacement.placeRequested': Point
  'buildPlacement.cancelRequested': { reason: 'escape' | 'right-click' | 'toggle' }
}
