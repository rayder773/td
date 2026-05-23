import type { ReadonlySignal } from '../../core/signal'
import type { GameViewModel } from '../view-model/view-model'

export class CanvasAdapter {
  private readonly canvas: HTMLCanvasElement
  private readonly context: CanvasRenderingContext2D

  constructor(
    canvas: HTMLCanvasElement,
    viewModel: ReadonlySignal<GameViewModel>,
  ) {
    const context = canvas.getContext('2d')

    if (context === null) {
      throw new Error('Canvas 2D context is not available')
    }

    this.canvas = canvas
    this.context = context
    viewModel.subscribe((value) => this.render(value))
  }

  private render(viewModel: GameViewModel): void {
    if (viewModel.screenWidth === 0 || viewModel.screenHeight === 0) {
      return
    }

    const pixelRatio = window.devicePixelRatio || 1
    this.canvas.width = Math.round(viewModel.screenWidth * pixelRatio)
    this.canvas.height = Math.round(viewModel.screenHeight * pixelRatio)
    this.canvas.style.width = `${viewModel.screenWidth}px`
    this.canvas.style.height = `${viewModel.screenHeight}px`

    this.context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    this.context.clearRect(0, 0, viewModel.screenWidth, viewModel.screenHeight)

    for (const tile of viewModel.tiles) {
      this.context.fillStyle = tile.color
      this.context.fillRect(tile.x, tile.y, tile.width, tile.height)
    }
  }
}
