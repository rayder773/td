import type {
  AppStartedPayload,
  CameraPannedPayload,
  ChunksRequestedPayload,
} from './systems/map-generation-system'

export type GameEventPayloads = {
  'app.started': AppStartedPayload
  'building.selected': {
    id: string
    name: string
  }
  'camera.panned': CameraPannedPayload
  'chunks.requested': ChunksRequestedPayload
}
