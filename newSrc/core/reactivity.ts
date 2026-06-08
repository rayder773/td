type Dependency = Set<ReactiveEffect>
type DependencyMap = Map<PropertyKey, Dependency>

type ReactiveEffectScheduler = (run: () => void) => void

type Ref<T> = {
  value: T
}

type ComputedRef<T> = {
  readonly value: T
}

type ReadOnlyRef<T> = {
  readonly value: T
}

type EffectOptions = {
  scheduler?: ReactiveEffectScheduler
}

type StopEffect = () => void

const ITERATE_KEY = Symbol('iterate')
const targetDependencies = new WeakMap<object, DependencyMap>()
const reactiveCache = new WeakMap<object, object>()
const reactiveProxies = new WeakSet<object>()

let activeEffect: ReactiveEffect | undefined

class ReactiveEffect<T = unknown> {
  readonly dependencies = new Set<Dependency>()
  private readonly fn: () => T
  private readonly scheduledRun = () => {
    if (this.isActive) {
      this.run()
    }
  }
  private readonly scheduler: ReactiveEffectScheduler | undefined
  private isActive = true
  private isRunning = false

  constructor(fn: () => T, scheduler?: ReactiveEffectScheduler) {
    this.fn = fn
    this.scheduler = scheduler
  }

  run(): T {
    if (!this.isActive || this.isRunning) {
      return this.fn()
    }

    this.cleanup()
    const previousEffect = activeEffect
    activeEffect = this
    this.isRunning = true

    try {
      return this.fn()
    } finally {
      this.isRunning = false
      activeEffect = previousEffect
    }
  }

  schedule(): void {
    if (!this.isActive) {
      return
    }

    if (this.scheduler === undefined) {
      this.run()
      return
    }

    this.scheduler(this.scheduledRun)
  }

  stop(): void {
    if (!this.isActive) {
      return
    }

    this.isActive = false
    this.cleanup()
  }

  private cleanup(): void {
    for (const dependency of this.dependencies) {
      dependency.delete(this)
    }

    this.dependencies.clear()
  }
}

function effect(fn: () => void, options: EffectOptions = {}): StopEffect {
  const reactiveEffect = new ReactiveEffect(fn, options.scheduler)

  try {
    reactiveEffect.run()
  } catch (error) {
    reactiveEffect.stop()
    throw error
  }

  return () => reactiveEffect.stop()
}

function ref<T>(initialValue: T): Ref<T> {
  let currentValue = toReactive(initialValue)
  const box = {
    get value(): T {
      track(box, 'value')
      return currentValue
    },
    set value(nextValue: T) {
      const nextReactiveValue = toReactive(nextValue)

      if (Object.is(currentValue, nextReactiveValue)) {
        return
      }

      currentValue = nextReactiveValue
      trigger(box, 'value')
    },
  }

  return box
}

function reactive<T extends object>(initialValue: T): T {
  if (reactiveProxies.has(initialValue)) {
    return initialValue
  }

  const cached = reactiveCache.get(initialValue)

  if (cached !== undefined) {
    return cached as T
  }

  const proxy = new Proxy(initialValue, {
    get(target, key, receiver) {
      const value = Reflect.get(target, key, receiver)

      track(target, key)

      return isObject(value) ? reactive(value) : value
    },
    set(target, key, value, receiver) {
      const hadKey = Object.hasOwn(target, key)
      const previousValue = Reflect.get(target, key, receiver)
      const didSet = Reflect.set(target, key, value, receiver)

      if (!didSet || Object.is(previousValue, value)) {
        return didSet
      }

      trigger(target, key)

      if (!hadKey) {
        trigger(target, ITERATE_KEY)

        if (Array.isArray(target) && isArrayIndex(key)) {
          trigger(target, 'length')
        }
      }

      return didSet
    },
    deleteProperty(target, key) {
      const hadKey = Object.hasOwn(target, key)
      const didDelete = Reflect.deleteProperty(target, key)

      if (hadKey && didDelete) {
        trigger(target, key)
        trigger(target, ITERATE_KEY)
      }

      return didDelete
    },
    ownKeys(target) {
      track(target, ITERATE_KEY)
      return Reflect.ownKeys(target)
    },
  })

  reactiveCache.set(initialValue, proxy)
  reactiveProxies.add(proxy)

  return proxy
}

function computed<T>(getter: () => T): ComputedRef<T> {
  let cachedValue: T
  let isDirty = true

  const box = {
    get value(): T {
      track(box, 'value')

      if (isDirty) {
        cachedValue = computedEffect.run()
        isDirty = false
      }

      return cachedValue
    },
  }

  const computedEffect = new ReactiveEffect(getter, () => {
    if (isDirty) {
      return
    }

    isDirty = true
    trigger(box, 'value')
  })

  return box
}

function readOnly<T>(value: Ref<T>): ReadOnlyRef<T>
function readOnly<T extends object>(value: T): Readonly<T>
function readOnly<T>(value: T): T
function readOnly<T>(value: T): T | Readonly<T> | ReadOnlyRef<T> {
  return value
}

function track(target: object, key: PropertyKey): void {
  if (activeEffect === undefined) {
    return
  }

  let dependencies = targetDependencies.get(target)

  if (dependencies === undefined) {
    dependencies = new Map()
    targetDependencies.set(target, dependencies)
  }

  let dependency = dependencies.get(key)

  if (dependency === undefined) {
    dependency = new Set()
    dependencies.set(key, dependency)
  }

  if (dependency.has(activeEffect)) {
    return
  }

  dependency.add(activeEffect)
  activeEffect.dependencies.add(dependency)
}

function trigger(target: object, key: PropertyKey): void {
  const dependency = targetDependencies.get(target)?.get(key)

  if (dependency === undefined) {
    return
  }

  for (const reactiveEffect of [...dependency]) {
    reactiveEffect.schedule()
  }
}

function isObject(value: unknown): value is object {
  return typeof value === 'object' && value !== null
}

function toReactive<T>(value: T): T {
  return isObject(value) ? reactive(value) : value
}

function isArrayIndex(key: PropertyKey): boolean {
  return typeof key === 'string' && String(Number(key)) === key && Number(key) >= 0
}

export { computed, effect, reactive, readOnly, ref }
export type { ComputedRef, EffectOptions, ReadOnlyRef, Ref, StopEffect }
