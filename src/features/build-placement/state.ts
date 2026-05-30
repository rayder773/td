import { Signal } from '../../core/signal'
import type { Point } from '../../core/geometry'
import type { ReadonlySignal } from '../../core/signal'

export type BuildPlacementStateSnapshot = {
  selectedDefinitionId: string | null
  pointerScreenPosition: Point | null
}

export class BuildPlacementState {
  private readonly snapshotSignal = new Signal<BuildPlacementStateSnapshot>({
    selectedDefinitionId: null,
    pointerScreenPosition: null,
  })

  readonly snapshot: ReadonlySignal<BuildPlacementStateSnapshot> = this.snapshotSignal

  toggleBuilding(definitionId: string): void {
    this.snapshotSignal.update((snapshot) => ({
      ...snapshot,
      selectedDefinitionId: snapshot.selectedDefinitionId === definitionId ? null : definitionId,
    }))
  }

  setPointerScreenPosition(position: Point): void {
    this.snapshotSignal.update((snapshot) => ({
      ...snapshot,
      pointerScreenPosition: position,
    }))
  }

  cancel(): void {
    this.snapshotSignal.update((snapshot) => ({
      ...snapshot,
      selectedDefinitionId: null,
    }))
  }
}
