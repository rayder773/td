import type { TerrainType } from '../internal-data/types'
import type { World } from '../internal-data/world'
import { createTerrainNoise } from '../noise/terrain-noise'

export type AppStartedEvent = {
  type: 'app.started'
  width: number
  height: number
}

export type GameEvent = AppStartedEvent

const tileSize = 32

export class MapGenerationSystem {
  private readonly world: World
  private hasGeneratedMap = false

  constructor(world: World) {
    this.world = world
  }

  handle(event: GameEvent): void {
    if (event.type === 'app.started') {
      this.generateMap(event.width, event.height)
    }
  }

  private generateMap(screenWidth: number, screenHeight: number): void {
    if (this.hasGeneratedMap) {
      return
    }

    this.hasGeneratedMap = true

    const seed = `${Date.now()}-${Math.round(Math.random() * 1_000_000)}`
    const noise = createTerrainNoise({
      seed,
      scale: 18,
      octaves: 4,
    })

    const columns = Math.ceil(screenWidth / tileSize)
    const rows = Math.ceil(screenHeight / tileSize)

    this.world.batch(() => {
      const configEntity = this.world.createEntity()
      this.world.addComponent(configEntity, 'mapConfig', {
        screenWidth,
        screenHeight,
        tileSize,
        seed,
      })

      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < columns; x += 1) {
          const noiseValue = noise(x, y)
          const entity = this.world.createEntity()

          this.world.addComponent(entity, 'position', { x, y })
          this.world.addComponent(entity, 'tile', {
            terrain: getTerrainType(noiseValue),
            noiseValue,
          })
        }
      }
    })
  }
}

function getTerrainType(value: number): TerrainType {
  if (value < 0.28) {
    return 'water'
  }

  if (value < 0.36) {
    return 'sand'
  }

  if (value < 0.62) {
    return 'grass'
  }

  if (value < 0.76) {
    return 'forest'
  }

  if (value < 0.9) {
    return 'mountain'
  }

  return 'snow'
}
