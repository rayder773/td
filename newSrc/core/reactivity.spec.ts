import { describe, expect, it } from 'vitest'
import { computed, effect, reactive, readOnly, ref } from './reactivity'

describe('reactivity', () => {
  it('creates refs with mutable values', () => {
    const count = ref(1)

    expect(count.value).toBe(1)

    count.value = 2

    expect(count.value).toBe(2)
  })

  it('tracks reactive object properties in computed values', () => {
    const state = reactive({ count: 1, name: 'tower' })
    const label = computed(() => `${state.name}:${state.count}`)

    expect(label.value).toBe('tower:1')

    state.count = 2

    expect(label.value).toBe('tower:2')
  })

  it('does not invalidate computed values when a dependency receives the same value', () => {
    const count = ref(1)
    let runs = 0
    const doubled = computed(() => {
      runs += 1
      return count.value * 2
    })

    expect(runs).toBe(0)
    expect(doubled.value).toBe(2)
    expect(doubled.value).toBe(2)
    expect(runs).toBe(1)

    count.value = 1

    expect(doubled.value).toBe(2)
    expect(runs).toBe(1)

    count.value = 2

    expect(doubled.value).toBe(4)
    expect(runs).toBe(2)
  })

  it('supports computed values that depend on other computed values', () => {
    const count = ref(1)
    const doubled = computed(() => count.value * 2)
    const label = computed(() => `value:${doubled.value}`)

    expect(label.value).toBe('value:2')

    count.value = 3

    expect(label.value).toBe('value:6')
  })

  it('tracks only the reactive properties that were read', () => {
    const state = reactive({ active: true, first: 1, second: 10 })
    let runs = 0
    const selected = computed(() => {
      runs += 1
      return state.active ? state.first : state.second
    })

    expect(selected.value).toBe(1)
    expect(runs).toBe(1)

    state.second = 20

    expect(selected.value).toBe(1)
    expect(runs).toBe(1)

    state.active = false

    expect(selected.value).toBe(20)
    expect(runs).toBe(2)
  })

  it('returns the same value from readOnly', () => {
    const state = reactive({ count: 1 })
    const readonlyState = readOnly(state)
    const count = ref(1)
    const readonlyCount = readOnly(count)

    expect(readonlyState).toBe(state)
    expect(readonlyCount).toBe(count)
    expect(readonlyCount.value).toBe(1)
  })

  it('runs effects for deep reactive changes and stops them explicitly', () => {
    const state = reactive({ nested: { count: 1 } })
    const values: number[] = []
    const stop = effect(() => {
      values.push(state.nested.count)
    })

    state.nested.count = 2
    stop()
    state.nested.count = 3

    expect(values).toEqual([1, 2])
  })

  it('makes arrays stored in refs reactive', () => {
    const items = ref([1])
    let length = 0
    const stop = effect(() => {
      length = items.value.length
    })

    items.value.push(2)

    expect(length).toBe(2)
    stop()
  })
})
