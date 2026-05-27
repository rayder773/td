import { computed, type ReadonlySignal } from '../../../core/signal'
import type { CameraModel } from '../../../features/camera'
import type { CanvasLayerViewModel, CanvasViewModel } from './types'

export class CanvasSurface {
  readonly element: HTMLCanvasElement
  private readonly context: CanvasRenderingContext2D
  private displayWidth: number | null = null
  private displayHeight: number | null = null
  private backingWidth: number | null = null
  private backingHeight: number | null = null
  private pixelRatio: number | null = null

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
    if (viewModel.width === 0 || viewModel.height === 0) {
      return
    }

    const pixelRatio = window.devicePixelRatio || 1
    const backingWidth = Math.round(viewModel.width * pixelRatio)
    const backingHeight = Math.round(viewModel.height * pixelRatio)

    if (
      this.displayWidth !== viewModel.width ||
      this.displayHeight !== viewModel.height ||
      this.backingWidth !== backingWidth ||
      this.backingHeight !== backingHeight ||
      this.pixelRatio !== pixelRatio
    ) {
      this.element.width = backingWidth
      this.element.height = backingHeight
      this.element.style.width = `${viewModel.width}px`
      this.element.style.height = `${viewModel.height}px`
      this.context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
      this.displayWidth = viewModel.width
      this.displayHeight = viewModel.height
      this.backingWidth = backingWidth
      this.backingHeight = backingHeight
      this.pixelRatio = pixelRatio
    }

    this.context.clearRect(0, 0, viewModel.width, viewModel.height)

    const layers = sortCanvasLayers(viewModel.layers)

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

export function sortCanvasLayers(
  layers: CanvasLayerViewModel[],
): CanvasLayerViewModel[] {
  return [...layers].sort((left, right) => {
    return left.zIndex - right.zIndex
  })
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
