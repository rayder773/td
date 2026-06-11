import { readOnly } from './reactivity'
import type { Ref } from './reactivity'

export type FeatureDispose = () => void

type FeatureStateModel<TState> = [TState] extends [never]
  ? Record<never, never>
  : {
      getState: () => Readonly<TState>
    }

export type FeatureModel<TDeps, TView, TStartResult, TState = never> = {
  setDeps: (deps: Partial<TDeps>) => void
  start: () => TStartResult
  stop: () => void
  getView: () => TView
} & FeatureStateModel<TState>

type FeatureOptions<TDeps, TView, TStartResult, TModel extends object, TState> = {
  deps: Ref<TDeps>
  view: Readonly<{ value: TView }>
  state?: TState
  start?: () => TStartResult
  stop?: () => void
  model?: TModel
}

type MountedFeatureOptions<
  TDeps,
  TView,
  TStartResult,
  TModel extends object,
  TState,
> = FeatureOptions<
  TDeps,
  TView,
  TStartResult,
  TModel,
  TState
> & {
  mount: () => FeatureDispose | Promise<FeatureDispose>
}

export function Feature<
  TDeps,
  TView,
  TStartResult = void,
  TModel extends object = Record<never, never>,
  TState = never,
>(
  options: FeatureOptions<TDeps, TView, TStartResult, TModel, TState>,
): FeatureModel<TDeps, TView, TStartResult, TState> & TModel
export function Feature<
  TDeps,
  TView,
  TStartResult = void,
  TModel extends object = Record<never, never>,
  TState = never,
>(
  options: MountedFeatureOptions<TDeps, TView, TStartResult, TModel, TState>,
): FeatureModel<TDeps, TView, Promise<Awaited<TStartResult>>, TState> & TModel
export function Feature<TDeps, TView, TStartResult, TModel extends object, TState>(
  options:
    | FeatureOptions<TDeps, TView, TStartResult, TModel, TState>
    | MountedFeatureOptions<TDeps, TView, TStartResult, TModel, TState>,
): (
  | FeatureModel<TDeps, TView, TStartResult, TState>
  | FeatureModel<TDeps, TView, Promise<Awaited<TStartResult>>, TState>
) &
  TModel {
  let started = false
  let startResult: TStartResult | undefined
  let startPromise: Promise<Awaited<TStartResult>> | undefined
  let dispose: FeatureDispose | undefined

  const setDeps = (nextDeps: Partial<TDeps>): void => {
    options.deps.value = {
      ...options.deps.value,
      ...nextDeps,
    }
  }
  const stop = (): void => {
    if (!started && startPromise === undefined) {
      return
    }

    dispose?.()
    dispose = undefined
    options.stop?.()
    started = false
    startPromise = undefined
  }
  const baseModel = {
    setDeps,
    start: () => {
      if ('mount' in options) {
        if (startPromise !== undefined) {
          return startPromise
        }

        if (started) {
          return Promise.resolve(startResult) as Promise<Awaited<TStartResult>>
        }

        try {
          startResult = options.start?.()
        } catch (error) {
          options.stop?.()
          throw error
        }

        startPromise = Promise.resolve(options.mount()).then(
          (nextDispose) => {
            dispose = nextDispose
            started = true
            startPromise = undefined
            return startResult as Awaited<TStartResult>
          },
          (error: unknown) => {
            options.stop?.()
            startPromise = undefined
            throw error
          },
        )

        return startPromise
      }

      if (started) {
        return startResult
      }

      startResult = options.start?.()
      started = true
      return startResult
    },
    stop,
    getView: () => readOnly(options.view.value),
  }

  return {
    ...baseModel,
    ...('state' in options
      ? {
          getState: () => readOnly(options.state as TState),
        }
      : {}),
    ...(options.model ?? ({} as TModel)),
  } as (
    | FeatureModel<TDeps, TView, TStartResult, TState>
    | FeatureModel<TDeps, TView, Promise<Awaited<TStartResult>>, TState>
  ) &
    TModel
}
