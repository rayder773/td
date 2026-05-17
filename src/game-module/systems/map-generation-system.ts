import type {
  ChunkTile,
  GameComponentMap,
  TerrainRule,
  TerrainType,
} from '../internal-data/game-components'
import { terrainColors, terrainRules } from '../internal-data/game-components'
import type { WorldPatch } from '../internal-data/world-patch'
import type { GameModel, ModelChunk } from '../model/model'
import { createTerrainNoise } from '../noise/terrain-noise'

export type AppStartedPayload = {
  width: number
  height: number
  seed: string
}

export type CameraPannedPayload = {
  deltaX: number
  deltaY: number
}

const tileSize = 32
const chunkSize = 16
const generationMarginChunks = 1

export function mapGenerationSystem(
  model: GameModel,
  payload: AppStartedPayload,
): WorldPatch<GameComponentMap> {
  if (model.chunks.length > 0) {
    return {}
  }

  const baseModel = {
    ...model,
    screenWidth: payload.width,
    screenHeight: payload.height,
    tileSize,
    seed: payload.seed,
    chunkSize,
    generationMarginChunks,
    camera: { x: 0, y: 0 },
    terrainConfig: { terrainRules },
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
        },
      },
      {
        cameraState: {
          x: 0,
          y: 0,
        },
      },
      ...createMissingChunkEntities(baseModel, new Set()),
    ],
  }
}

export function cameraPanSystem(
  model: GameModel,
  payload: CameraPannedPayload,
): WorldPatch<GameComponentMap> {
  if (
    model.camera === null ||
    model.terrainConfig === null ||
    model.seed === ''
  ) {
    return {}
  }

  const nextCamera = {
    x: model.camera.x + payload.deltaX,
    y: model.camera.y + payload.deltaY,
  }
  const nextModel: GameModel = {
    ...model,
    camera: nextCamera,
  }

  return {
    updateSingletonComponents: {
      cameraState: nextCamera,
    },
    createEntities: createMissingChunkEntities(
      nextModel,
      new Set(model.chunks.map((chunk) => chunk.key)),
    ),
  }
}

function createMissingChunkEntities(
  model: Pick<
    GameModel,
    | 'camera'
    | 'screenWidth'
    | 'screenHeight'
    | 'tileSize'
    | 'seed'
    | 'chunkSize'
    | 'generationMarginChunks'
    | 'terrainConfig'
  >,
  generatedChunkKeys: Set<string>,
): NonNullable<WorldPatch<GameComponentMap>['createEntities']> {
  if (
    model.camera === null ||
    model.terrainConfig === null ||
    model.screenWidth === 0 ||
    model.screenHeight === 0
  ) {
    return []
  }

  const noise = createTerrainNoise({
    seed: model.seed,
    scale: 18,
    octaves: 4,
  })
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
  const entities: NonNullable<WorldPatch<GameComponentMap>['createEntities']> =
    []

  for (let chunkY = minChunkY; chunkY <= maxChunkY; chunkY += 1) {
    for (let chunkX = minChunkX; chunkX <= maxChunkX; chunkX += 1) {
      const key = createChunkKey(chunkX, chunkY)

      if (generatedChunkKeys.has(key)) {
        continue
      }

      generatedChunkKeys.add(key)
      entities.push({
        chunk: {
          chunkX,
          chunkY,
          key,
          tiles: createChunkTiles(
            chunkX,
            chunkY,
            model.chunkSize,
            model.terrainConfig.terrainRules,
            noise,
          ),
        },
      })
    }
  }

  return entities
}

function createChunkTiles(
  chunkX: number,
  chunkY: number,
  size: number,
  rules: TerrainRule[],
  noise: (x: number, y: number) => number,
): ChunkTile[] {
  const tiles: ChunkTile[] = []

  for (let localY = 0; localY < size; localY += 1) {
    for (let localX = 0; localX < size; localX += 1) {
      const x = chunkX * size + localX
      const y = chunkY * size + localY
      const noiseValue = noise(x, y)

      tiles.push({
        x,
        y,
        terrain: getTerrainFromRules(noiseValue, rules),
        noiseValue,
      })
    }
  }

  return tiles
}

function getTerrainFromRules(
  noiseValue: number,
  rules: TerrainRule[],
): TerrainType {
  return (
    rules.find((rule) => noiseValue < rule.maxNoiseValue)?.terrain ??
    rules[rules.length - 1].terrain
  )
}

function createChunkKey(chunkX: number, chunkY: number): ModelChunk['key'] {
  return `${chunkX}:${chunkY}`
}
