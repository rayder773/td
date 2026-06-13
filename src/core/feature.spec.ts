import { describe, expect, it, vi } from 'vitest'
import { Feature } from './feature'
import { computed, reactive, ref } from './reactivity'

describe('Feature', () => {
  it('provides deps, lifecycle, view, and custom model methods', () => {
    const deps = ref({ value: 1 })
    const state = reactive({ count: 1 })
    const onStart = vi.fn(() => 'started')
    const onStop = vi.fn()
    const feature = Feature({
      deps,
      state,
      view: computed(() => deps.value.value * 2),
      start: onStart,
      stop: onStop,
      model: {
        getValue: () => deps.value.value,
      },
    })

    feature.setDeps({ value: 3 })

    expect(feature.getView()).toBe(6)
    expect(feature.getState()).toBe(state)
    expect(feature.getValue()).toBe(3)
    expect(feature.start()).toBe('started')
    expect(feature.start()).toBe('started')
    expect(onStart).toHaveBeenCalledOnce()

    feature.stop()
    feature.stop()

    expect(onStop).toHaveBeenCalledOnce()
  })

  it('owns async mount disposal and rolls back failed mounts', async () => {
    const dispose = vi.fn()
    const stop = vi.fn()
    const mounted = Feature({
      deps: ref({}),
      view: ref('view'),
      start: () => 7,
      stop,
      mount: async () => dispose,
    })

    await expect(mounted.start()).resolves.toBe(7)
    mounted.stop()

    expect(dispose).toHaveBeenCalledOnce()
    expect(stop).toHaveBeenCalledOnce()

    const failedStop = vi.fn()
    const failed = Feature({
      deps: ref({}),
      view: ref('view'),
      stop: failedStop,
      mount: async () => {
        throw new Error('mount failed')
      },
    })

    await expect(failed.start()).rejects.toThrow('mount failed')
    expect(failedStop).toHaveBeenCalledOnce()
  })
})
