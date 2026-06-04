import { Signal } from '../../core/signal'
import type { ReadonlySignal } from '../../core/signal'
import type { GeneratedWorldChunk } from '../../Definitions'
import type { ChunkRequest } from './chunk-coordinates'

export type GeneratedWorldSnapshot = {
  version: number
  chunks: GeneratedWorldChunk[]
}

export class GeneratedWorldStore {
  private readonly chunks = new Map<string, GeneratedWorldChunk>()
  private readonly versionSignal = new Signal(0)
  readonly version: ReadonlySignal<number> = this.versionSignal

  isEmpty(): boolean {
    return this.chunks.size === 0
  }

  getMissingChunkRequests(chunks: ChunkRequest[]): ChunkRequest[] {
    return chunks.filter((chunk) => {
      return !this.chunks.has(chunk.key)
    })
  }

  hasChunk(key: string): boolean {
    return this.chunks.has(key)
  }

  addChunks(chunks: GeneratedWorldChunk[]): boolean {
    let didChange = false

    for (const chunk of chunks) {
      if (this.chunks.has(chunk.key)) {
        continue
      }

      this.chunks.set(chunk.key, chunk)
      didChange = true
    }

    if (didChange) {
      this.versionSignal.update((version) => version + 1)
    }

    return didChange
  }

  getChunks(): GeneratedWorldChunk[] {
    return [...this.chunks.values()]
  }

  snapshot(): GeneratedWorldSnapshot {
    return {
      version: this.versionSignal.get(),
      chunks: this.getChunks(),
    }
  }
}
