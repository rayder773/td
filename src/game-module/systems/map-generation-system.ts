import type { GameComponentMap } from '../internal-data/game-components'
import {
  terrainColors,
  terrainGenerationConfig,
  terrainRules,
} from '../internal-data/game-components'
import type { WorldPatch } from '../internal-data/world-patch'
import { createChunkTiles } from '../model/chunk-generation'
import type { ChunkRequest } from '../model/chunk-coordinates'
import type { GameModel } from '../model/model'
import { createTerrainSampler } from '../noise/terrain-noise'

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

const tileSize = 32
const chunkSize = 16
const generationMarginChunks = 1

export function appStartSystem(
  model: GameModel,
  payload: AppStartedPayload,
): WorldPatch<GameComponentMap> {
  if (model.seed !== '') {
    return {}
  }

  return {
    createEntities: [
      {
        mapConfig: {
          screenWidth: payload.width,
          screenHeight: payload.height,
          tileSize,
          seed: payload.seed,
          chunkSize,
          generationMarginChunks,
        },
      },
      {
        renderConfig: {
          terrainColors,
        },
      },
      {
        terrainConfig: {
          terrainRules,
          generationConfig: terrainGenerationConfig,
        },
      },
      {
        cameraState: {
          x: 0,
          y: 0,
        },
      },
    ],
  }
}

export function cameraPanSystem(
  model: GameModel,
  payload: CameraPannedPayload,
): WorldPatch<GameComponentMap> {
  if (model.camera === null) {
    return {}
  }

  return {
    updateSingletonComponents: {
      cameraState: {
        x: model.camera.x + payload.deltaX,
        y: model.camera.y + payload.deltaY,
      },
    },
  }
}

export function chunkGenerationSystem(
  model: GameModel,
  payload: ChunksRequestedPayload,
): WorldPatch<GameComponentMap> {
  if (
    model.terrainConfig === null ||
    model.seed === '' ||
    payload.chunks.length === 0
  ) {
    return {}
  }

  const generatedChunkKeys = new Set(model.chunks.map((chunk) => chunk.key))
  const sampleTerrain = createTerrainSampler(
    model.seed,
    model.terrainConfig.generationConfig,
  )
  const createEntities = payload.chunks
    .filter((chunk) => !generatedChunkKeys.has(chunk.key))
    .map((chunk) => ({
      chunk: {
        chunkX: chunk.chunkX,
        chunkY: chunk.chunkY,
        key: chunk.key,
        tiles: createChunkTiles(
          chunk.chunkX,
          chunk.chunkY,
          model.chunkSize,
          model.terrainConfig!.terrainRules,
          sampleTerrain,
        ),
      },
    }))

  return { createEntities }
}

export function buildingSelectedSystem(
  _model: GameModel,
  payload: BuildingSelectedPayload,
): WorldPatch<GameComponentMap> {
  console.log('Building selected', payload)

  return {}
}
