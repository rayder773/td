import { Signal, type ReadonlySignal } from '../../core/signal'
import { World, type WorldSnapshot } from '../../core/world'
import {
  GeneratedWorldStore,
  type GeneratedWorldSnapshot,
} from '../../features/world-generation'
import {
  createGameComponentStores,
  type GameComponentMap,
} from '../internal-data/game-components'
import type { GeneratedWorldChunk } from '../../Definitions'

export type ViewportState = {
  width: number
  height: number
}

export type CameraState = {
  x: number
  y: number
}

export type GameStateSnapshot = {
  version: number
  seed: string
  viewport: ViewportState
  camera: CameraState | null
  generatedWorld: GeneratedWorldSnapshot
  world: WorldSnapshot<GameComponentMap>
}

export class GameState {
  readonly world = new World<GameComponentMap>(createGameComponentStores())
  readonly generatedWorld = new GeneratedWorldStore()

  private seed = ''
  private viewport: ViewportState = {
    width: 0,
    height: 0,
  }
  private camera: CameraState | null = null
  private readonly versionSignal = new Signal(0)
  readonly version: ReadonlySignal<number> = this.versionSignal

  constructor() {
    let didReceiveInitialValue = false

    this.generatedWorld.version.subscribe(() => {
      if (!didReceiveInitialValue) {
        didReceiveInitialValue = true
        return
      }

      this.markChanged()
    })
  }

  start(payload: { width: number; height: number; seed: string }): void {
    if (this.seed !== '') {
      return
    }

    this.seed = payload.seed
    this.viewport = {
      width: payload.width,
      height: payload.height,
    }
    this.camera = {
      x: 0,
      y: 0,
    }
    this.markChanged()
  }

  panCamera(delta: { deltaX: number; deltaY: number }): void {
    if (this.camera === null) {
      return
    }

    this.camera = {
      x: this.camera.x + delta.deltaX,
      y: this.camera.y + delta.deltaY,
    }
    this.markChanged()
  }

  addGeneratedChunks(chunks: GeneratedWorldChunk[]): void {
    this.generatedWorld.addChunks(chunks)
  }

  getSeed(): string {
    return this.seed
  }

  getViewport(): ViewportState {
    return this.viewport
  }

  getCamera(): CameraState | null {
    return this.camera
  }

  snapshot(): GameStateSnapshot {
    return {
      version: this.versionSignal.get(),
      seed: this.seed,
      viewport: this.viewport,
      camera: this.camera,
      generatedWorld: this.generatedWorld.snapshot(),
      world: this.world.snapshot(),
    }
  }

  private markChanged(): void {
    this.versionSignal.update((version) => version + 1)
  }
}

export const gameState = new GameState()
