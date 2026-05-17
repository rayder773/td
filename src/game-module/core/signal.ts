export type Unsubscribe = () => void
export type Subscriber<T> = (value: T) => void

export type ReadonlySignal<T> = {
  get: () => T
  subscribe: (subscriber: Subscriber<T>) => Unsubscribe
}

export class Signal<T> implements ReadonlySignal<T> {
  private value: T
  private readonly subscribers = new Set<Subscriber<T>>()

  constructor(initialValue: T) {
    this.value = initialValue
  }

  get(): T {
    return this.value
  }

  set(nextValue: T): void {
    if (Object.is(this.value, nextValue)) {
      return
    }

    this.value = nextValue
    this.emit()
  }

  update(updater: (value: T) => T): void {
    this.set(updater(this.value))
  }

  subscribe(subscriber: Subscriber<T>): Unsubscribe {
    this.subscribers.add(subscriber)
    subscriber(this.value)

    return () => {
      this.subscribers.delete(subscriber)
    }
  }

  private emit(): void {
    for (const subscriber of this.subscribers) {
      subscriber(this.value)
    }
  }
}

export function computed<T>(
  dependencies: ReadonlySignal<unknown>[],
  computeValue: () => T,
): ReadonlySignal<T> {
  const signal = new Signal(computeValue())

  for (const dependency of dependencies) {
    let didReceiveInitialValue = false

    dependency.subscribe(() => {
      if (!didReceiveInitialValue) {
        didReceiveInitialValue = true
        return
      }

      signal.set(computeValue())
    })
  }

  return signal
}
