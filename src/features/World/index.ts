import Alea from 'alea'
import { createNoise2D } from 'simplex-noise'
import { clamp01, computed, Feature, group, layer, list, on, reactive, rect, ref } from '../../core'
import { defaultWorldConfig } from './definitions'
import type { DrawNode, FeatureModel } from '../../core'
import type {
  ChunkTile,
  GeneratedWorldChunk,
  TerrainGenerationConfig,
  TerrainNoiseLayerConfig,
  TerrainType,
} from './definitions'

export type { WorldConfig } from './definitions'

export function World(): WorldModel {
  const deps = ref<WorldDeps>(createDefaultDeps())
  const state = reactive<WorldState>({
    chunks: [],
    seed: '',
  })

  const utils = Utils(state, deps)
  const actions = Actions(state, deps, utils)
  const handlers = Handlers(actions)
  const view = computed<WorldView>(() => {
    const bounds = utils.getWorldBounds()

    return layer(
      'world',
      list(state.chunks, (chunk) =>
        group(
          chunk.key,
          chunk,
          list(
            chunk.tiles.filter(
              (object) => object.x < bounds.widthTiles && object.y < bounds.heightTiles,
            ),
            (object) =>
              rect(
                `${object.x}:${object.y}`,
                object,
                {
                  x: object.x * deps.value.tileSize,
                  y: object.y * deps.value.tileSize,
                  width: deps.value.tileSize,
                  height: deps.value.tileSize,
                  fill: terrainColors[object.terrain],
                },
                on('click', () => handlers.onGeneratedWorldObjectClick(object)),
              ),
          ),
        ),
      ),
    )
  })

  return Model(deps, state, utils, actions, view)
}

function Utils(state: WorldState, deps: { value: WorldDeps }) {
  return {
    // Возвращает переданный seed или создает новый, если seed пустой.
    resolveSeed(seed?: string): string {
      return seed && seed !== '' ? seed : this.createSeed()
    },
    // Создает простой уникальный seed для генерации мира.
    createSeed(): string {
      return `${Date.now()}-${Math.round(Math.random() * 1_000_000)}`
    },
    // Мир большой, поэтому мы режем его на чанки.
    // Эта функция создает только те чанки, которых еще нет в state.
    createMissingChunksForBounds(
      bounds: WorldBounds,
      currentChunkSize: number,
    ): GeneratedWorldChunk[] {
      const chunksWide = Math.max(1, Math.ceil(bounds.widthTiles / currentChunkSize))
      const chunksHigh = Math.max(1, Math.ceil(bounds.heightTiles / currentChunkSize))
      const existingKeys = new Set(state.chunks.map((chunk) => chunk.key))
      const chunks: GeneratedWorldChunk[] = []

      for (let chunkY = 0; chunkY < chunksHigh; chunkY += 1) {
        for (let chunkX = 0; chunkX < chunksWide; chunkX += 1) {
          const key = this.createChunkKey(chunkX, chunkY)

          if (existingKeys.has(key)) {
            continue
          }

          chunks.push({
            chunkX,
            chunkY,
            key,
            tiles: this.createChunkTiles(chunkX, chunkY),
          })
        }
      }

      return chunks
    },
    // Создает стабильный ключ чанка по его координатам.
    createChunkKey(chunkX: number, chunkY: number): GeneratedWorldChunk['key'] {
      return `${chunkX}:${chunkY}`
    },
    // Переводит размеры мира из тайлов в пиксели для внешних фич, например камеры.
    getWorldPixelSize(): WorldPixelSize {
      const currentDeps = deps.value
      const widthTiles = Math.ceil(
        (currentDeps.viewport.width + currentDeps.gap * 2) / currentDeps.tileSize,
      )
      const heightTiles = Math.ceil(
        (currentDeps.viewport.height + currentDeps.gap * 2) / currentDeps.tileSize,
      )

      return {
        width: widthTiles * currentDeps.tileSize,
        height: heightTiles * currentDeps.tileSize,
      }
    },
    // Вычисляет фактические границы мира из текущего viewport, tileSize и gap.
    getWorldBounds(): WorldBounds {
      const currentDeps = deps.value
      const widthTiles = Math.ceil(
        (currentDeps.viewport.width + currentDeps.gap * 2) / currentDeps.tileSize,
      )
      const heightTiles = Math.ceil(
        (currentDeps.viewport.height + currentDeps.gap * 2) / currentDeps.tileSize,
      )

      return {
        widthTiles,
        heightTiles,
      }
    },
    getWorldConfig(): WorldModelConfig {
      return {
        tileSize: deps.value.tileSize,
        bounds: this.getWorldBounds(),
      }
    },
    getTerrainAtTile(x: number, y: number): TerrainType | null {
      const bounds = this.getWorldBounds()

      if (x < 0 || y < 0 || x >= bounds.widthTiles || y >= bounds.heightTiles) {
        return null
      }

      const currentChunkSize = deps.value.chunkSize
      const chunkX = Math.floor(x / currentChunkSize)
      const chunkY = Math.floor(y / currentChunkSize)
      const chunk = state.chunks.find(
        (candidate) => candidate.chunkX === chunkX && candidate.chunkY === chunkY,
      )

      if (chunk === undefined) {
        return null
      }

      const localX = x - chunkX * currentChunkSize
      const localY = y - chunkY * currentChunkSize
      const tile = chunk.tiles[localY * currentChunkSize + localX]

      return tile?.terrain ?? null
    },
    // Генерирует обычные объекты тайлов для одного чанка без записи в state.
    createChunkTiles(chunkX: number, chunkY: number): ChunkTile[] {
      const currentDeps = deps.value
      const sampleTerrain = this.createTerrainSampler(
        state.seed,
        currentDeps.terrainGenerationConfig,
      )
      const tiles: ChunkTile[] = []

      for (let localY = 0; localY < currentDeps.chunkSize; localY += 1) {
        for (let localX = 0; localX < currentDeps.chunkSize; localX += 1) {
          const x = chunkX * currentDeps.chunkSize + localX
          const y = chunkY * currentDeps.chunkSize + localY
          const sample = sampleTerrain(x, y)

          tiles.push({
            x,
            y,
            terrain: sample.terrain,
            noiseValue: sample.height,
          })
        }
      }

      return tiles
    },
    // Создает sampler terrain, который по координатам тайла возвращает высоту и тип terrain.
    createTerrainSampler(seed: string, config: TerrainGenerationConfig) {
      const heightNoise = this.createLayerNoise(seed, 'height', config.height)
      const detailNoise = this.createLayerNoise(seed, 'height-detail', config.heightDetail)
      const moistureNoise = this.createLayerNoise(seed, 'moisture', config.moisture)
      const riverNoise = this.createLayerNoise(seed, 'river', config.river)
      const pathNoise = this.createLayerNoise(seed, 'path', config.path)

      return (x: number, y: number): TerrainSample => {
        const detailWeight = config.heightDetail.weight
        const height = clamp01(
          heightNoise(x, y) * (1 - detailWeight) + detailNoise(x, y) * detailWeight,
        )
        const moisture = moistureNoise(x, y)
        const riverDistance = Math.abs(riverNoise(x, y) - 0.5)
        const pathDistance = Math.abs(
          pathNoise(x + config.path.offsetX, y + config.path.offsetY) - 0.5,
        )
        const metrics: TerrainMetrics = {
          height,
          moisture,
          riverDistance,
          pathDistance,
        }

        return {
          terrain: this.getTerrainFromMetrics(metrics, config),
          height,
        }
      }
    },
    // Создает один слой simplex-noise с отдельным salt для независимой карты значений.
    createLayerNoise(seed: string, salt: string, config: TerrainNoiseLayerConfig) {
      const random = Alea(`${seed}:${salt}`)
      const noise2D = createNoise2D(random)

      return (x: number, y: number): number => {
        let amplitude = 1
        let frequency = 1
        let value = 0
        let amplitudeSum = 0

        for (let octave = 0; octave < config.octaves; octave += 1) {
          value +=
            noise2D((x / config.scale) * frequency, (y / config.scale) * frequency) * amplitude
          amplitudeSum += amplitude
          amplitude *= 0.5
          frequency *= 2
        }

        return value / amplitudeSum / 2 + 0.5
      }
    },
    // Превращает рассчитанные метрики terrain в итоговый тип тайла.
    getTerrainFromMetrics(metrics: TerrainMetrics, config: TerrainGenerationConfig): TerrainType {
      if (metrics.height < config.waterMaxHeight) {
        return 'water'
      }

      if (
        metrics.riverDistance < config.river.bridgeWidth &&
        metrics.pathDistance < config.path.bridgeWidth &&
        metrics.height > config.river.minHeight &&
        metrics.height < config.path.maxHeight
      ) {
        return 'bridge'
      }

      if (
        metrics.riverDistance < config.river.width &&
        metrics.height > config.river.minHeight &&
        metrics.height < config.river.maxHeight
      ) {
        return 'river'
      }

      if (metrics.height < config.sandMaxHeight) {
        return 'sand'
      }

      if (
        metrics.pathDistance < config.path.width &&
        metrics.height < config.path.maxHeight &&
        metrics.moisture < config.path.maxMoisture
      ) {
        return 'path'
      }

      if (metrics.height > config.snowMinHeight) {
        return 'snow'
      }

      if (metrics.height > config.mountainMinHeight) {
        return 'mountain'
      }

      if (metrics.moisture > config.forestMinMoisture && metrics.height > config.forestMinHeight) {
        return 'forest'
      }

      return 'grass'
    },
  }
}

function Actions(state: WorldState, deps: { value: WorldDeps }, utils: ReturnType<typeof Utils>) {
  function bootstrapWorld(): string {
    const currentDeps = deps.value
    const seed = utils.resolveSeed(state.seed || currentDeps.seed)

    state.seed = seed

    const bounds = utils.getWorldBounds()
    const missingChunks = utils.createMissingChunksForBounds(bounds, currentDeps.chunkSize)

    if (missingChunks.length !== 0) {
      state.chunks = [...state.chunks, ...missingChunks]
    }

    return seed
  }

  return {
    // Инициализирует мир: резолвит seed, считает bounds и добавляет недостающие чанки.
    bootstrapWorld,
    resizeWorld(viewport: WorldViewport): void {
      deps.value = {
        ...deps.value,
        viewport,
      }
      bootstrapWorld()
    },
    // Фиксирует клик по сгенерированному объекту мира и вызывает внешний callback из deps.
    handleGeneratedWorldObjectClick(object: ChunkTile): void {
      const payload: GeneratedWorldObjectClickPayload = {
        object,
        tileX: object.x,
        tileY: object.y,
        terrain: object.terrain,
      }

      deps.value.onGeneratedWorldObjectClick?.(payload)
    },
  }
}

function Handlers(actions: ReturnType<typeof Actions>) {
  return {
    onGeneratedWorldObjectClick(object: ChunkTile): void {
      actions.handleGeneratedWorldObjectClick(object)
    },
  }
}

function Model(
  deps: { value: WorldDeps },
  state: WorldState,
  utils: ReturnType<typeof Utils>,
  actions: ReturnType<typeof Actions>,
  view: { value: WorldView },
): WorldModel {
  return Feature<WorldDeps, WorldView, string, WorldModelMethods, WorldState>({
    deps,
    state,
    view,
    start: actions.bootstrapWorld,
    model: {
      bootstrap: actions.bootstrapWorld,
      resize: actions.resizeWorld,
      getWorldSize: utils.getWorldPixelSize,
      getWorldConfig: () => utils.getWorldConfig(),
      getTerrainAtTile: (x, y) => utils.getTerrainAtTile(x, y),
    },
  })
}

function createDefaultDeps(): WorldDeps {
  return {
    viewport: { width: 0, height: 0 },
    ...defaultWorldConfig,
  }
}

type WorldModelMethods = {
  bootstrap: () => string
  resize: (viewport: WorldViewport) => void
  getWorldSize: () => WorldPixelSize
  getWorldConfig: () => WorldModelConfig
  getTerrainAtTile: (x: number, y: number) => TerrainType | null
}

export type WorldModel = FeatureModel<WorldDeps, WorldView, string, WorldState> & WorldModelMethods

export type WorldDeps = {
  viewport: WorldViewport
  gap: number
  tileSize: number
  chunkSize: number
  terrainGenerationConfig: TerrainGenerationConfig
  seed?: string
  onGeneratedWorldObjectClick?: (payload: GeneratedWorldObjectClickPayload) => void
}

export type WorldState = {
  chunks: GeneratedWorldChunk[]
  seed: string
}

export type WorldBounds = {
  widthTiles: number
  heightTiles: number
}

export type WorldModelConfig = {
  tileSize: number
  bounds: WorldBounds
}

export type WorldViewport = {
  width: number
  height: number
}

export type WorldPixelSize = {
  width: number
  height: number
}

type TerrainSample = {
  terrain: TerrainType
  height: number
}

type TerrainMetrics = {
  height: number
  moisture: number
  riverDistance: number
  pathDistance: number
}

export type GeneratedWorldObjectClickPayload = {
  object: ChunkTile
  tileX: number
  tileY: number
  terrain: TerrainType
}

export type WorldView = DrawNode

const terrainColors: Record<TerrainType, string> = {
  water: '#2563eb',
  river: '#3b82f6',
  bridge: '#a16207',
  sand: '#facc15',
  path: '#a8a29e',
  grass: '#65a30d',
  forest: '#166534',
  mountain: '#57534e',
  snow: '#f8fafc',
}
