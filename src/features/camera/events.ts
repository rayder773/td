export type CameraPannedPayload = {
  deltaX: number
  deltaY: number
}

export type ViewportResizedPayload = {
  width: number
  height: number
}

export type CameraEventPayloads = {
  'camera.panned': CameraPannedPayload
  'camera.viewportResized': ViewportResizedPayload
}
