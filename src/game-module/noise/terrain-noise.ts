import Alea from 'alea'
import { createNoise2D } from 'simplex-noise'

export type TerrainNoiseOptions = {
  seed: string
  scale: number
  octaves: number
}

export function createTerrainNoise(options: TerrainNoiseOptions) {
  const random = Alea(options.seed)
  const noise2D = createNoise2D(random)

  return (x: number, y: number): number => {
    let amplitude = 1
    let frequency = 1
    let value = 0
    let amplitudeSum = 0

    for (let octave = 0; octave < options.octaves; octave += 1) {
      value +=
        noise2D(
          (x / options.scale) * frequency,
          (y / options.scale) * frequency,
        ) * amplitude
      amplitudeSum += amplitude
      amplitude *= 0.5
      frequency *= 2
    }

    return value / amplitudeSum / 2 + 0.5
  }
}
