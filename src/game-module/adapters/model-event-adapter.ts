import type { ReadonlySignal, Unsubscribe } from '../../core/signal'
import type { EventOrchestrator } from '../../core/event-orchestrator'
import type { GameEventPayloads } from '../events'
import {
  createChunkKey,
  type ChunkRequest,
} from '../../features/world-generation'
import type { GameModel } from '../model/model'

type ModelReaction = (model: GameModel) => void

export class ModelEventAdapter {
  private readonly model: ReadonlySignal<GameModel>
  private readonly eventOrchestrator: EventOrchestrator<GameEventPayloads>
  private readonly reactions: ModelReaction[]
  private unsubscribe: Unsubscribe | null = null
  private readonly pendingChunkKeys = new Set<string>()

  constructor(
    model: ReadonlySignal<GameModel>,
    eventOrchestrator: EventOrchestrator<GameEventPayloads>,
  ) {
    this.model = model
    this.eventOrchestrator = eventOrchestrator
    this.reactions = [this.syncChunkRequests]
  }

  start(): void {
    this.unsubscribe = this.model.subscribe((model) => {
      for (const reaction of this.reactions) {
        reaction(model)
      }
    })
  }

  stop(): void {
    this.unsubscribe?.()
    this.unsubscribe = null
    this.pendingChunkKeys.clear()
  }

  private readonly syncChunkRequests = (model: GameModel): void => {
    const generatedChunkKeys = new Set(model.chunks.map((chunk) => chunk.key))

    for (const key of this.pendingChunkKeys) {
      if (generatedChunkKeys.has(key)) {
        this.pendingChunkKeys.delete(key)
      }
    }

    const chunks = getMissingChunkRequests(model, this.pendingChunkKeys)

    if (chunks.length === 0) {
      return
    }

    for (const chunk of chunks) {
      this.pendingChunkKeys.add(chunk.key)
    }

    this.eventOrchestrator.dispatch('chunks.requested', { chunks })
  }
}

function getMissingChunkRequests(
  model: GameModel,
  pendingChunkKeys: Set<string>,
): ChunkRequest[] {
  if (
    model.camera === null ||
    model.screenWidth === 0 ||
    model.screenHeight === 0
  ) {
    return []
  }

  const generatedChunkKeys = new Set(model.chunks.map((chunk) => chunk.key))
  const chunkWorldSize = model.tileSize * model.chunkSize
  const minChunkX =
    Math.floor(model.camera.x / chunkWorldSize) - model.generationMarginChunks
  const minChunkY =
    Math.floor(model.camera.y / chunkWorldSize) - model.generationMarginChunks
  const maxChunkX =
    Math.floor((model.camera.x + model.screenWidth) / chunkWorldSize) +
    model.generationMarginChunks
  const maxChunkY =
    Math.floor((model.camera.y + model.screenHeight) / chunkWorldSize) +
    model.generationMarginChunks
  const chunks: ChunkRequest[] = []

  for (let chunkY = minChunkY; chunkY <= maxChunkY; chunkY += 1) {
    for (let chunkX = minChunkX; chunkX <= maxChunkX; chunkX += 1) {
      const key = createChunkKey(chunkX, chunkY)

      if (generatedChunkKeys.has(key) || pendingChunkKeys.has(key)) {
        continue
      }

      chunks.push({ chunkX, chunkY, key })
    }
  }

  return chunks
}
