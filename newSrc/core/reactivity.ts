type Dependency = Set<ReactiveEffect>
type DependencyMap = Map<PropertyKey, Dependency>

type ReactiveEffectScheduler = () => void

type Ref<T> = {
  value: T
}

type ComputedRef<T> = {
  readonly value: T
}

type ReadOnlyRef<T> = {
  readonly value: T
}

const targetDependencies = new WeakMap<object, DependencyMap>()
const reactiveCache = new WeakMap<object, object>()

let activeEffect: ReactiveEffect | undefined

class ReactiveEffect<T = unknown> {
  readonly dependencies = new Set<Dependency>()
  private readonly fn: () => T
  private readonly scheduler: ReactiveEffectScheduler | undefined
  private isRunning = false

  constructor(fn: () => T, scheduler?: ReactiveEffectScheduler) {
    this.fn = fn
    this.scheduler = scheduler
  }

  run(): T {
    if (this.isRunning) {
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
    if (this.scheduler === undefined) {
      this.run()
      return
    }

    this.scheduler()
  }

  private cleanup(): void {
    for (const dependency of this.dependencies) {
      dependency.delete(this)
    }

    this.dependencies.clear()
  }
}

function ref<T>(initialValue: T): Ref<T> {
  const box = {
    get value(): T {
      track(box, 'value')
      return initialValue
    },
    set value(nextValue: T) {
      if (Object.is(initialValue, nextValue)) {
        return
      }

      initialValue = nextValue
      trigger(box, 'value')
    },
  }

  return box
}

function reactive<T extends object>(initialValue: T): T {
  const cached = reactiveCache.get(initialValue)

  if (cached !== undefined) {
    return cached as T
  }

  const proxy = new Proxy(initialValue, {
    get(target, key, receiver) {
      const value = Reflect.get(target, key, receiver)

      track(target, key)

      return value
    },
    set(target, key, value, receiver) {
      const previousValue = Reflect.get(target, key, receiver)
      const didSet = Reflect.set(target, key, value, receiver)

      if (didSet && !Object.is(previousValue, value)) {
        trigger(target, key)
      }

      return didSet
    },
    deleteProperty(target, key) {
      const hadKey = Object.hasOwn(target, key)
      const didDelete = Reflect.deleteProperty(target, key)

      if (hadKey && didDelete) {
        trigger(target, key)
      }

      return didDelete
    },
  })

  reactiveCache.set(initialValue, proxy)

  return proxy
}

function computed<T>(getter: () => T): ComputedRef<T> {
  let cachedValue: T
  let isDirty = true

  const box = {
    get value(): T {
      track(box, 'value')

      if (isDirty) {
        cachedValue = effect.run()
        isDirty = false
      }

      return cachedValue
    },
  }

  const effect = new ReactiveEffect(getter, () => {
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

  for (const effect of [...dependency]) {
    effect.schedule()
  }
}

export { computed, reactive, readOnly, ref }
export type { ComputedRef, Ref }
