export type CanvasRectangleViewModel = {
  x: number
  y: number
  width: number
  height: number
  color: string
}

export type CanvasLayerViewModel = {
  id: string
  zIndex: number
  rectangles: CanvasRectangleViewModel[]
}

export type CanvasViewModel = {
  width: number
  height: number
  layers: CanvasLayerViewModel[]
}
