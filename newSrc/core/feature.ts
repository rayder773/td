import { readOnly } from './reactivity'
import type { Ref } from './reactivity'

export type FeatureDispose = () => void

export type FeatureModel<TDeps, TView, TStartResult> = {
  setDeps: (deps: Partial<TDeps>) => void
  start: () => TStartResult
  stop: () => void
  getView: () => TView
}

type FeatureOptions<TDeps, TView, TStartResult, TModel extends object> = {
  deps: Ref<TDeps>
  view: Readonly<{ value: TView }>
  start?: () => TStartResult
  stop?: () => void
  model?: TModel
}

type MountedFeatureOptions<TDeps, TView, TStartResult, TModel extends object> = FeatureOptions<
  TDeps,
  TView,
  TStartResult,
  TModel
> & {
  mount: () => FeatureDispose | Promise<FeatureDispose>
}

export function Feature<
  TDeps,
  TView,
  TStartResult = void,
  TModel extends object = Record<never, never>,
>(
  options: FeatureOptions<TDeps, TView, TStartResult, TModel>,
): FeatureModel<TDeps, TView, TStartResult> & TModel
export function Feature<
  TDeps,
  TView,
  TStartResult = void,
  TModel extends object = Record<never, never>,
>(
  options: MountedFeatureOptions<TDeps, TView, TStartResult, TModel>,
): FeatureModel<TDeps, TView, Promise<Awaited<TStartResult>>> & TModel
export function Feature<TDeps, TView, TStartResult, TModel extends object>(
  options:
    | FeatureOptions<TDeps, TView, TStartResult, TModel>
    | MountedFeatureOptions<TDeps, TView, TStartResult, TModel>,
): (
  | FeatureModel<TDeps, TView, TStartResult>
  | FeatureModel<TDeps, TView, Promise<Awaited<TStartResult>>>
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
    ...(options.model ?? ({} as TModel)),
  } as (
    | FeatureModel<TDeps, TView, TStartResult>
    | FeatureModel<TDeps, TView, Promise<Awaited<TStartResult>>>
  ) &
    TModel
}
