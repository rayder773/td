import type { GameComponentMap } from '../internal-data/game-components'
import { terrainColors, terrainRules } from '../internal-data/game-components'
import type { WorldPatch } from '../internal-data/world-patch'
import type { GameModel } from '../model/model'
import { createTerrainNoise } from '../noise/terrain-noise'

export type AppStartedPayload = {
  width: number
  height: number
  seed: string
}

const tileSize = 32

export function mapGenerationSystem(
  model: GameModel,
  payload: AppStartedPayload,
): WorldPatch<GameComponentMap> {
  if (model.tiles.length > 0) {
    return {}
  }

  const noise = createTerrainNoise({
    seed: payload.seed,
    scale: 18,
    octaves: 4,
  })

  const columns = Math.ceil(payload.width / tileSize)
  const rows = Math.ceil(payload.height / tileSize)
  const createEntities: NonNullable<
    WorldPatch<GameComponentMap>['createEntities']
  > = [
    {
      mapConfig: {
        screenWidth: payload.width,
        screenHeight: payload.height,
        tileSize,
        seed: payload.seed,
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
  ]

  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const noiseValue = noise(x, y)

      createEntities.push({
        position: { x, y },
        tile: {
          terrain:
            terrainRules.find((rule) => noiseValue < rule.maxNoiseValue)
              ?.terrain ?? terrainRules[terrainRules.length - 1].terrain,
          noiseValue,
        },
      })
    }
  }

  return { createEntities }
}
