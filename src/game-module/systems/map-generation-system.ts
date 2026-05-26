import type { ChunkRequest } from '../../features/world-generation'
import type { GameModel } from '../model/model'
import type { GameState } from '../state/game-state'
import { buildings } from '../../Definitions'
import { WorldGenerator } from '../../features/world-generation'

export type AppStartedPayload = {
  width: number
  height: number
  seed: string
}

export type CameraPannedPayload = {
  deltaX: number
  deltaY: number
}

export type ChunksRequestedPayload = {
  chunks: ChunkRequest[]
}

export type BuildingSelectedPayload = {
  id: string
  name: string
}

const worldGenerator = new WorldGenerator()

export function appStartSystem(
  gameState: GameState,
  payload: AppStartedPayload,
): void {
  gameState.start(payload)
}

export function cameraPanSystem(
  gameState: GameState,
  payload: CameraPannedPayload,
): void {
  gameState.panCamera(payload)
}

export function chunkGenerationSystem(
  gameState: GameState,
  model: GameModel,
  payload: ChunksRequestedPayload,
): void {
  if (model.seed === '' || payload.chunks.length === 0) {
    return
  }

  const generatedChunkKeys = new Set(model.chunks.map((chunk) => chunk.key))
  const chunks = payload.chunks
    .filter((chunk) => !generatedChunkKeys.has(chunk.key))
  const generatedChunks = worldGenerator.generateChunks(model.seed, chunks)

  gameState.addGeneratedChunks(generatedChunks)
}

export function buildingSelectedSystem(
  _model: GameModel,
  payload: BuildingSelectedPayload,
): void {
  if (buildings[payload.id] === undefined) {
    return
  }

  console.log('Building selected', payload)
}
