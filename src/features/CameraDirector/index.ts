import { computed, Feature, ref } from '../../core'
import type { FeatureModel } from '../../core'
import type { WorldRect } from '../Camera'

export function CameraDirector(initialDeps: Partial<CameraDirectorDeps> = {}): CameraDirectorModel {
  const deps = ref<CameraDirectorDeps>({
    ...createDefaultDeps(),
    ...initialDeps,
  })
  const view = computed(() => undefined)

  return Feature({
    deps,
    view,
    start: () => {
      const target = deps.value.getInitialTarget()

      if (target !== null) {
        deps.value.centerOnRect(target)
      }
    },
  })
}

function createDefaultDeps(): CameraDirectorDeps {
  return {
    getInitialTarget: () => null,
    centerOnRect: () => undefined,
  }
}

export type CameraDirectorDeps = {
  getInitialTarget: () => WorldRect | null
  centerOnRect: (rect: WorldRect) => void
}

export type CameraDirectorModel = FeatureModel<CameraDirectorDeps, void, void>
