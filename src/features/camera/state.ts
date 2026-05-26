import { Signal, type ReadonlySignal } from '../../core/signal'

export type CameraSnapshot = {
  x: number
  y: number
  viewportWidth: number
  viewportHeight: number
}

export class CameraState {
  private readonly snapshotSignal = new Signal<CameraSnapshot>({
    x: 0,
    y: 0,
    viewportWidth: 0,
    viewportHeight: 0,
  })

  readonly snapshot: ReadonlySignal<CameraSnapshot> = this.snapshotSignal

  setViewport(width: number, height: number): void {
    this.snapshotSignal.update((snapshot) => ({
      ...snapshot,
      viewportWidth: width,
      viewportHeight: height,
    }))
  }

  pan(deltaX: number, deltaY: number): void {
    this.snapshotSignal.update((snapshot) => ({
      ...snapshot,
      x: Math.max(0, snapshot.x + deltaX),
      y: Math.max(0, snapshot.y + deltaY),
    }))
  }
}
