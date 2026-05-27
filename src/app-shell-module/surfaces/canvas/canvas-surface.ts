import { computed, type ReadonlySignal } from '../../../core/signal'
import type { CameraModel } from '../../../features/camera'
import type { CanvasLayerViewModel, CanvasViewModel } from './types'

export class CanvasSurface {
  readonly element: HTMLCanvasElement
  private readonly context: CanvasRenderingContext2D

  constructor(viewModel: ReadonlySignal<CanvasViewModel>) {
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-label', 'Generated terrain map')

    const context = canvas.getContext('2d')

    if (context === null) {
      throw new Error('Canvas 2D context is not available')
    }

    this.element = canvas
    this.context = context

    viewModel.subscribe((value) => this.render(value))
  }

  private render(viewModel: CanvasViewModel): void {
    const pixelRatio = window.devicePixelRatio || 1

    this.element.width = Math.round(viewModel.width * pixelRatio)
    this.element.height = Math.round(viewModel.height * pixelRatio)
    this.element.style.width = `${viewModel.width}px`
    this.element.style.height = `${viewModel.height}px`

    this.context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    this.context.clearRect(0, 0, viewModel.width, viewModel.height)

    const layers = [...viewModel.layers].sort((left, right) => {
      return left.zIndex - right.zIndex
    })

    for (const layer of layers) {
      for (const rectangle of layer.rectangles) {
        this.context.fillStyle = rectangle.color
        this.context.fillRect(
          rectangle.x,
          rectangle.y,
          rectangle.width,
          rectangle.height,
        )
      }
    }
  }
}

export function createCanvasViewModel(
  cameraModel: ReadonlySignal<CameraModel>,
  layerSignals: ReadonlySignal<CanvasLayerViewModel[]>[],
): ReadonlySignal<CanvasViewModel> {
  return computed([cameraModel, ...layerSignals], () => {
    const camera = cameraModel.get()

    return {
      width: camera.viewportWidth,
      height: camera.viewportHeight,
      layers: layerSignals.flatMap((layerSignal) => layerSignal.get()),
    }
  })
}
