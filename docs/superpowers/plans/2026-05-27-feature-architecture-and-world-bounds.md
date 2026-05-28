# Feature Architecture And World Bounds Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor feature composition so `app-shell-module` only works with feature entry-points and optional capabilities, while fixing world minimum sizing and camera clamping bugs.

**Architecture:** Introduce a normalized feature pattern with optional capability fields, object-style event registration, and named domain actions behind event wiring files. Move world bootstrap and size normalization into `world-generation`, move camera bounds logic into the camera feature, and keep `app-shell-module` focused on composition only.

**Tech Stack:** TypeScript, Vite, signal-based state, custom event orchestrator, custom type-test runner

---

## File Structure

**Create**

- `src/core/events/event-orchestrator.spec.ts` - focused type-test style coverage for object registration.
- `src/features/camera/actions/pan-camera.ts` - camera panning action with bounds clamp.
- `src/features/camera/actions/resize-viewport.ts` - viewport resize action that also re-clamps camera.
- `src/features/camera/register-event-actions.ts` - maps camera events to actions.
- `src/features/camera/camera-bounds.spec.ts` - verifies clamp behavior.
- `src/features/world-generation/actions/bootstrap-world.ts` - seed generation, initial chunk request, chunk storage.
- `src/features/world-generation/actions/resize-world-bounds.ts` - normalize bounds from viewport plus gap.
- `src/features/world-generation/register-event-actions.ts` - maps world events to actions if introduced for viewport-driven sizing.
- `src/features/world-generation/world-size.spec.ts` - verifies viewport-plus-gap normalization.
- `src/features/world-generation/bootstrap.spec.ts` - verifies default seed bootstrap.
- `src/features/build-placement/actions/toggle-selected-building.ts` - toggles selected building.
- `src/features/build-placement/actions/update-pointer-position.ts` - stores pointer screen position.
- `src/features/build-placement/actions/cancel-placement.ts` - resets placement state.
- `src/features/build-placement/actions/place-building.ts` - validates and creates building.
- `src/features/build-placement/register-event-actions.ts` - maps build-placement events to actions.
- `docs/architecture/feature-pattern.md` - optional extracted architecture note if `AGENT.md` becomes too dense; otherwise skip and keep rules in `AGENT.md`.

**Modify**

- `src/core/event-orchestrator.ts` - add object-style `register`.
- `src/features/camera/index.ts` - assemble feature from model, actions, registration, browser adapter, optional lifecycle.
- `src/features/camera/state.ts` - add `setPosition`, clamp helper support, optional bounds-aware state updates.
- `src/features/camera/model.ts` - expose world-bounds-aware camera model if needed by actions.
- `src/features/world-generation/index.ts` - assemble feature, expose optional `model`, `start`, and viewport hook if needed.
- `src/features/world-generation/model.ts` - use normalized bounds instead of raw config dimensions.
- `src/features/world-generation/generated-world-store.ts` - keep chunk state and possibly world sizing state if that proves cleaner than overloading the model.
- `src/features/build-placement/index.ts` - assemble feature and replace inline registrations with named actions.
- `src/app-shell-module/index.ts` - create features, gather optional `canvasLayers`/`htmlSlots`, call optional lifecycle methods, remove direct world bootstrap and internal adapter wiring.
- `src/type-tests/run.ts` - execute new specs and update app-shell integration assertion if public composition changes.
- `AGENT.md` - define feature file roles, optional capabilities, action-oriented event flow, and TODO update rule.
- `TODO.md` - keep progress current before each commit.

**Test**

- `src/core/events/event-orchestrator.spec.ts`
- `src/features/camera/camera-bounds.spec.ts`
- `src/features/world-generation/world-size.spec.ts`
- `src/features/world-generation/bootstrap.spec.ts`
- `src/type-tests/run.ts`

### Task 1: Add Object-Style Event Registration

**Files:**
- Create: `src/core/events/event-orchestrator.spec.ts`
- Modify: `src/core/event-orchestrator.ts`
- Modify: `src/type-tests/run.ts`
- Test: `src/core/events/event-orchestrator.spec.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { assertEqual } from '../../type-tests/assert'
import { EventOrchestrator } from '../event-orchestrator'

type TestEvents = {
  foo: { value: number }
  bar: { value: string }
}

export function runEventOrchestratorSpecs(): void {
  const events = new EventOrchestrator<TestEvents>()
  const seen: string[] = []

  const unregister = events.register({
    foo: ({ value }) => {
      seen.push(`foo:${value}`)
    },
    bar: ({ value }) => {
      seen.push(`bar:${value}`)
    },
  })

  events.dispatch('foo', { value: 3 })
  events.dispatch('bar', { value: 'x' })
  unregister()
  events.dispatch('foo', { value: 9 })

  assertEqual(seen.join(','), 'foo:3,bar:x', 'registers object listeners once')
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- --run src/type-tests/run.ts`  
Expected: FAIL because `register({...})` is not assignable to the current method signature.

- [ ] **Step 3: Implement minimal event orchestrator support**

```ts
export type EventListenerMap<EventPayloads extends object> = Partial<{
  [Type in EventType<EventPayloads>]: EventListener<EventPayloads, Type>
}>

export class EventOrchestrator<EventPayloads extends object> {
  // existing listener map stays

  register<Type extends EventType<EventPayloads>>(
    type: Type,
    listener: EventListener<EventPayloads, Type>,
  ): () => void
  register(listeners: EventListenerMap<EventPayloads>): () => void
  register<Type extends EventType<EventPayloads>>(
    typeOrListeners: Type | EventListenerMap<EventPayloads>,
    listener?: EventListener<EventPayloads, Type>,
  ): () => void {
    if (typeof typeOrListeners !== 'string') {
      const unregisterAll = Object.entries(typeOrListeners).map(([type, entry]) => {
        if (entry === undefined) {
          return () => {}
        }

        return this.register(
          type as Type,
          entry as EventListener<EventPayloads, Type>,
        )
      })

      return () => {
        for (const unregister of unregisterAll) {
          unregister()
        }
      }
    }

    const type = typeOrListeners
    const listeners = this.listeners.get(type) ?? new Set()

    listeners.add(listener as EventListener<EventPayloads, EventType<EventPayloads>>)
    this.listeners.set(type, listeners)

    return () => {
      listeners.delete(
        listener as EventListener<EventPayloads, EventType<EventPayloads>>,
      )
    }
  }
}
```

- [ ] **Step 4: Wire the new spec into the test runner**

```ts
import { runEventOrchestratorSpecs } from '../core/events/event-orchestrator.spec'

const tests: TestCase[] = [
  {
    name: 'event orchestrator',
    run: runEventOrchestratorSpecs,
  },
  // keep existing tests after this entry
]
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npm test -- --run src/type-tests/run.ts`  
Expected: PASS with the new `event orchestrator` case included.

- [ ] **Step 6: Commit**

```bash
git add src/core/event-orchestrator.ts src/core/events/event-orchestrator.spec.ts src/type-tests/run.ts TODO.md
git commit -m "refactor: add object event registration"
```

### Task 2: Refactor Camera Into Actions And Clamp Bounds

**Files:**
- Create: `src/features/camera/actions/pan-camera.ts`
- Create: `src/features/camera/actions/resize-viewport.ts`
- Create: `src/features/camera/register-event-actions.ts`
- Create: `src/features/camera/camera-bounds.spec.ts`
- Modify: `src/features/camera/index.ts`
- Modify: `src/features/camera/state.ts`
- Modify: `src/features/camera/model.ts`
- Modify: `src/type-tests/run.ts`
- Test: `src/features/camera/camera-bounds.spec.ts`

- [ ] **Step 1: Write the failing camera bounds test**

```ts
import { assertDeepEqual } from '../../type-tests/assert'
import { CameraState } from './state'
import { panCamera } from './actions/pan-camera'
import { resizeViewport } from './actions/resize-viewport'

export function runCameraBoundsSpecs(): void {
  const state = new CameraState()

  resizeViewport(state, {
    width: 500,
    height: 300,
    worldWidth: 900,
    worldHeight: 700,
  })
  panCamera(state, {
    deltaX: 999,
    deltaY: 999,
    worldWidth: 900,
    worldHeight: 700,
  })

  assertDeepEqual(
    state.snapshot.get(),
    {
      x: 400,
      y: 400,
      viewportWidth: 500,
      viewportHeight: 300,
    },
    'camera clamps to max world offset',
  )
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- --run src/type-tests/run.ts`  
Expected: FAIL because `panCamera` and `resizeViewport` do not exist yet.

- [ ] **Step 3: Implement clamp-aware actions and state helpers**

```ts
// src/features/camera/actions/pan-camera.ts
import type { CameraState } from '../state'

export function panCamera(
  state: CameraState,
  payload: {
    deltaX: number
    deltaY: number
    worldWidth: number
    worldHeight: number
  },
): void {
  const snapshot = state.snapshot.get()
  const maxX = Math.max(0, payload.worldWidth - snapshot.viewportWidth)
  const maxY = Math.max(0, payload.worldHeight - snapshot.viewportHeight)

  state.setPosition(
    clamp(snapshot.x + payload.deltaX, 0, maxX),
    clamp(snapshot.y + payload.deltaY, 0, maxY),
  )
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
```

```ts
// src/features/camera/actions/resize-viewport.ts
import type { CameraState } from '../state'

export function resizeViewport(
  state: CameraState,
  payload: {
    width: number
    height: number
    worldWidth: number
    worldHeight: number
  },
): void {
  state.setViewport(payload.width, payload.height)

  const snapshot = state.snapshot.get()
  const maxX = Math.max(0, payload.worldWidth - snapshot.viewportWidth)
  const maxY = Math.max(0, payload.worldHeight - snapshot.viewportHeight)

  state.setPosition(
    Math.min(snapshot.x, maxX),
    Math.min(snapshot.y, maxY),
  )
}
```

```ts
// src/features/camera/state.ts
setPosition(x: number, y: number): void {
  this.snapshotSignal.update((snapshot) => ({
    ...snapshot,
    x,
    y,
  }))
}
```

- [ ] **Step 4: Register camera events through named actions**

```ts
// src/features/camera/register-event-actions.ts
import type { EventOrchestrator } from '../../core/event-orchestrator'
import type { CameraEventPayloads } from './events'
import type { CameraState } from './state'
import { panCamera } from './actions/pan-camera'
import { resizeViewport } from './actions/resize-viewport'

export function registerCameraEventActions(
  events: EventOrchestrator<CameraEventPayloads>,
  dependencies: {
    state: CameraState
    getWorldSize: () => { width: number; height: number }
  },
): () => void {
  return events.register({
    'camera.panned': ({ deltaX, deltaY }) => {
      const world = dependencies.getWorldSize()
      panCamera(dependencies.state, {
        deltaX,
        deltaY,
        worldWidth: world.width,
        worldHeight: world.height,
      })
    },
    'camera.viewportResized': ({ width, height }) => {
      const world = dependencies.getWorldSize()
      resizeViewport(dependencies.state, {
        width,
        height,
        worldWidth: world.width,
        worldHeight: world.height,
      })
    },
  })
}
```

- [ ] **Step 5: Reassemble the feature**

```ts
// src/features/camera/index.ts
export function createCameraFeature(dependencies: {
  getWorldSize: () => { width: number; height: number }
}): CameraFeature {
  const events = new EventOrchestrator<CameraEventPayloads>()
  const state = new CameraState()
  const model = createCameraModel(state.snapshot)
  const browserAdapter = new CameraBrowserAdapter(events)
  const unregister = registerCameraEventActions(events, {
    state,
    getWorldSize: dependencies.getWorldSize,
  })

  return {
    model,
    start: () => {
      browserAdapter.start()
    },
    stop: () => {
      unregister()
      browserAdapter.stop()
    },
  }
}
```

- [ ] **Step 6: Run tests to verify they pass**

Run: `npm test -- --run src/type-tests/run.ts`  
Expected: PASS with the new `camera bounds` case and no regression in existing camera consumers.

- [ ] **Step 7: Commit**

```bash
git add src/features/camera src/type-tests/run.ts TODO.md
git commit -m "refactor: clamp camera with action wiring"
```

### Task 3: Move World Bootstrap And Size Normalization Into The World Feature

**Files:**
- Create: `src/features/world-generation/actions/bootstrap-world.ts`
- Create: `src/features/world-generation/actions/resize-world-bounds.ts`
- Create: `src/features/world-generation/world-size.spec.ts`
- Create: `src/features/world-generation/bootstrap.spec.ts`
- Modify: `src/features/world-generation/index.ts`
- Modify: `src/features/world-generation/model.ts`
- Modify: `src/features/world-generation/generated-world-store.ts`
- Modify: `src/type-tests/run.ts`
- Test: `src/features/world-generation/world-size.spec.ts`
- Test: `src/features/world-generation/bootstrap.spec.ts`

- [ ] **Step 1: Write the failing world-size test**

```ts
import { assertDeepEqual } from '../../type-tests/assert'
import { normalizeWorldBounds } from './actions/resize-world-bounds'

export function runWorldSizeSpecs(): void {
  const bounds = normalizeWorldBounds({
    requestedWidthTiles: 10,
    requestedHeightTiles: 8,
    tileSize: 16,
    viewportWidth: 600,
    viewportHeight: 400,
    gap: 64,
  })

  assertDeepEqual(
    bounds,
    {
      widthTiles: 46,
      heightTiles: 33,
    },
    'world bounds grow to viewport plus gap on both sides',
  )
}
```

- [ ] **Step 2: Write the failing bootstrap test**

```ts
import { assertEqual } from '../../type-tests/assert'
import { GeneratedWorldStore } from './generated-world-store'
import { WorldGenerator } from './world-generator'
import { bootstrapWorld } from './actions/bootstrap-world'

export function runWorldBootstrapSpecs(): void {
  const store = new GeneratedWorldStore()
  const generator = new WorldGenerator()

  const seed = bootstrapWorld(store, generator, {
    seed: '',
    chunks: [{ chunkX: 0, chunkY: 0, key: '0:0' }],
  })

  assertEqual(typeof seed, 'string', 'bootstrap returns a seed')
  assertEqual(store.getChunks().length, 1, 'bootstrap stores initial chunk')
}
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npm test -- --run src/type-tests/run.ts`  
Expected: FAIL because `normalizeWorldBounds` and `bootstrapWorld` do not exist yet.

- [ ] **Step 4: Implement normalization and bootstrap actions**

```ts
// src/features/world-generation/actions/resize-world-bounds.ts
export function normalizeWorldBounds(payload: {
  requestedWidthTiles: number
  requestedHeightTiles: number
  tileSize: number
  viewportWidth: number
  viewportHeight: number
  gap: number
}): { widthTiles: number; heightTiles: number } {
  const minimumWidthTiles = Math.ceil(
    (payload.viewportWidth + payload.gap * 2) / payload.tileSize,
  )
  const minimumHeightTiles = Math.ceil(
    (payload.viewportHeight + payload.gap * 2) / payload.tileSize,
  )

  return {
    widthTiles: Math.max(payload.requestedWidthTiles, minimumWidthTiles),
    heightTiles: Math.max(payload.requestedHeightTiles, minimumHeightTiles),
  }
}
```

```ts
// src/features/world-generation/actions/bootstrap-world.ts
import type { ChunkRequest } from '../chunk-coordinates'
import type { GeneratedWorldStore } from '../generated-world-store'
import type { WorldGenerator } from '../world-generator'

export function bootstrapWorld(
  store: GeneratedWorldStore,
  generator: WorldGenerator,
  payload: {
    seed?: string
    chunks: ChunkRequest[]
  },
): string {
  const seed = payload.seed && payload.seed !== '' ? payload.seed : createSeed()
  const chunks = generator.generateChunks(seed, payload.chunks)

  store.addChunks(chunks)
  return seed
}

function createSeed(): string {
  return `${Date.now()}-${Math.round(Math.random() * 1_000_000)}`
}
```

- [ ] **Step 5: Reassemble `world-generation` as a feature**

```ts
// src/features/world-generation/index.ts
export function createWorldGenerationFeature(payload: {
  worldConfig: WorldConfig
  viewport: { width: number; height: number }
  gap: number
  seed?: string
}) {
  const store = new GeneratedWorldStore()
  const generator = new WorldGenerator()
  const bounds = normalizeWorldBounds({
    requestedWidthTiles: payload.worldConfig.widthTiles,
    requestedHeightTiles: payload.worldConfig.heightTiles,
    tileSize,
    viewportWidth: payload.viewport.width,
    viewportHeight: payload.viewport.height,
    gap: payload.gap,
  })
  const model = createWorldGenerationModel(store, {
    ...payload.worldConfig,
    widthTiles: bounds.widthTiles,
    heightTiles: bounds.heightTiles,
  })

  return {
    model,
    start: () => {
      bootstrapWorld(store, generator, {
        seed: payload.seed,
        chunks: [{ chunkX: 0, chunkY: 0, key: '0:0' }],
      })
    },
  }
}
```

- [ ] **Step 6: Run tests to verify they pass**

Run: `npm test -- --run src/type-tests/run.ts`  
Expected: PASS with `world size` and `world bootstrap` coverage.

- [ ] **Step 7: Commit**

```bash
git add src/features/world-generation src/type-tests/run.ts TODO.md
git commit -m "refactor: encapsulate world bootstrap"
```

### Task 4: Refactor Build Placement To Action Wiring

**Files:**
- Create: `src/features/build-placement/actions/toggle-selected-building.ts`
- Create: `src/features/build-placement/actions/update-pointer-position.ts`
- Create: `src/features/build-placement/actions/cancel-placement.ts`
- Create: `src/features/build-placement/actions/place-building.ts`
- Create: `src/features/build-placement/register-event-actions.ts`
- Modify: `src/features/build-placement/index.ts`
- Test: existing `src/features/build-placement/validation.spec.ts`

- [ ] **Step 1: Write a focused wiring test**

```ts
import { assertEqual } from '../../type-tests/assert'
import { EventOrchestrator } from '../../core/event-orchestrator'
import type { BuildPlacementEventPayloads } from './events'
import { BuildPlacementState } from './state'
import { registerBuildPlacementEventActions } from './register-event-actions'

export function runBuildPlacementActionSpecs(): void {
  const events = new EventOrchestrator<BuildPlacementEventPayloads>()
  const state = new BuildPlacementState()

  registerBuildPlacementEventActions(events, {
    state,
    placeBuilding: () => {},
  })

  events.dispatch('buildPlacement.buildingToggled', { definitionId: 'tower' })

  assertEqual(
    state.snapshot.get().selectedDefinitionId,
    'tower',
    'building toggle event delegates to named action',
  )
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- --run src/type-tests/run.ts`  
Expected: FAIL because `registerBuildPlacementEventActions` does not exist.

- [ ] **Step 3: Extract named actions**

```ts
// src/features/build-placement/actions/toggle-selected-building.ts
import type { BuildPlacementState } from '../state'

export function toggleSelectedBuilding(
  state: BuildPlacementState,
  definitionId: string,
): void {
  state.toggleBuilding(definitionId)
}
```

```ts
// src/features/build-placement/actions/update-pointer-position.ts
import type { Point } from '../../../core/geometry'
import type { BuildPlacementState } from '../state'

export function updatePointerPosition(
  state: BuildPlacementState,
  point: Point,
): void {
  state.setPointerScreenPosition(point)
}
```

```ts
// src/features/build-placement/actions/cancel-placement.ts
import type { BuildPlacementState } from '../state'

export function cancelPlacement(state: BuildPlacementState): void {
  state.cancel()
}
```

```ts
// src/features/build-placement/actions/place-building.ts
import { buildings } from '../../../Definitions'
import { worldPointToNearestTile } from '../../../core/geometry'
import { createBuilding, type BuildingsModel, type GameComponentMap } from '../../buildings'
import type { ReadonlySignal } from '../../../core/signal'
import type { World } from '../../../core/world'
import type { CameraModel } from '../../camera'
import type { WorldGenerationModel } from '../../world-generation'
import type { BuildPlacementState } from '../state'
import { getAnchorTileForCenteredFootprint, getFootprintTiles } from '../footprint'
import { validatePlacement } from '../validation'

export function placeBuilding(dependencies: {
  state: BuildPlacementState
  cameraModel: ReadonlySignal<CameraModel>
  worldModel: ReadonlySignal<WorldGenerationModel>
  buildingsModel: ReadonlySignal<BuildingsModel>
  world: World<GameComponentMap>
  screenPoint: { x: number; y: number }
}): void {
  const snapshot = dependencies.state.snapshot.get()
  if (snapshot.selectedDefinitionId === null) {
    return
  }

  const definition = buildings[snapshot.selectedDefinitionId]
  if (definition === undefined) {
    return
  }

  const camera = dependencies.cameraModel.get()
  const world = dependencies.worldModel.get()
  const buildingsModel = dependencies.buildingsModel.get()
  const centerTile = worldPointToNearestTile(
    camera.screenPointToWorldPoint(dependencies.screenPoint),
    world.tileSize,
  )
  const anchorTile = getAnchorTileForCenteredFootprint(
    centerTile,
    definition.footprint,
  )
  const footprintTiles = getFootprintTiles(anchorTile, definition.footprint)
  const validation = validatePlacement({
    definition,
    footprintTiles,
    bounds: world.bounds,
    getTerrainAtTile: world.getTerrainAtTile,
    isOccupied: buildingsModel.isOccupied,
  })

  if (!validation.canBuild) {
    return
  }

  createBuilding(dependencies.world, {
    definitionId: definition.key,
    anchorTile,
    footprintTiles,
  })
  dependencies.state.cancel()
}
```

- [ ] **Step 4: Register actions instead of inline closures**

```ts
// src/features/build-placement/register-event-actions.ts
import type { EventOrchestrator } from '../../core/event-orchestrator'
import type { BuildPlacementEventPayloads } from './events'
import { cancelPlacement } from './actions/cancel-placement'
import { toggleSelectedBuilding } from './actions/toggle-selected-building'
import { updatePointerPosition } from './actions/update-pointer-position'

export function registerBuildPlacementEventActions(
  events: EventOrchestrator<BuildPlacementEventPayloads>,
  dependencies: {
    state: BuildPlacementState
    placeBuilding: (point: { x: number; y: number }) => void
  },
): () => void {
  return events.register({
    'buildPlacement.buildingToggled': ({ definitionId }) => {
      toggleSelectedBuilding(dependencies.state, definitionId)
    },
    'buildPlacement.pointerMoved': (point) => {
      updatePointerPosition(dependencies.state, point)
    },
    'buildPlacement.cancelRequested': () => {
      cancelPlacement(dependencies.state)
    },
    'buildPlacement.placeRequested': (point) => {
      dependencies.placeBuilding(point)
    },
  })
}
```

- [ ] **Step 5: Reassemble the feature**

```ts
// src/features/build-placement/index.ts
export function createBuildPlacementFeature(
  dependencies: BuildPlacementFeatureDependencies,
) {
  const events = new EventOrchestrator<BuildPlacementEventPayloads>()
  const state = new BuildPlacementState()
  const htmlSlots = createBuildPlacementHtmlSlots(state.snapshot)
  const canvasLayers = createBuildPlacementCanvasLayer(
    state.snapshot,
    dependencies.cameraModel,
    dependencies.worldModel,
    dependencies.buildingsModel,
  )
  const unregister = registerBuildPlacementEventActions(events, {
    state,
    placeBuilding: (point) => {
      placeBuilding({
        ...dependencies,
        state,
        screenPoint: point,
      })
    },
  })
  const browserAdapter = new BuildPlacementBrowserAdapter(
    dependencies.target,
    events,
  )

  return {
    htmlSlots,
    canvasLayers,
    mount: () => {},
    start: () => {
      browserAdapter.start()
    },
    stop: () => {
      unregister()
      browserAdapter.stop()
    },
  }
}
```

- [ ] **Step 6: Run tests to verify they pass**

Run: `npm test -- --run src/type-tests/run.ts`  
Expected: PASS with the new build-placement action wiring case and existing placement validation coverage.

- [ ] **Step 7: Commit**

```bash
git add src/features/build-placement src/type-tests/run.ts TODO.md
git commit -m "refactor: move build placement to actions"
```

### Task 5: Simplify App Shell And Update Repository Docs

**Files:**
- Modify: `src/app-shell-module/index.ts`
- Modify: `src/type-tests/run.ts`
- Modify: `AGENT.md`
- Modify: `TODO.md`
- Test: `src/type-tests/run.ts`

- [ ] **Step 1: Update the app-shell integration test first**

```ts
{
  name: 'createAppShellModule wires feature capabilities',
  run: () => {
    const root = new TestElement('div')

    createAppShellModule(root as unknown as HTMLElement)

    assertEqual(root.children.length, 1, 'shell mounts once')
    assertEqual(root.children[0]?.className, 'app-shell', 'shell class applied')
  },
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- --run src/type-tests/run.ts`  
Expected: FAIL once `app-shell-module` stops using the old direct adapter/bootstrap wiring and the test still expects the previous shape.

- [ ] **Step 3: Rewrite the shell around optional feature capabilities**

```ts
export function createAppShellModule(root: HTMLElement): void {
  const shell = document.createElement('div')
  shell.className = 'app-shell'

  const worldFeature = createWorldGenerationFeature({
    worldConfig: defaultWorldConfig,
    viewport: {
      width: window.innerWidth,
      height: window.innerHeight,
    },
    gap: 64,
  })
  const cameraFeature = createCameraFeature({
    getWorldSize: () => {
      const world = worldFeature.model?.get()
      return {
        width: (world?.bounds.widthTiles ?? 0) * (world?.tileSize ?? 0),
        height: (world?.bounds.heightTiles ?? 0) * (world?.tileSize ?? 0),
      }
    },
  })
  const world = new World(createGameComponentStores())
  const buildingsModel = createBuildingsModel(world)
  const buildPlacement = createBuildPlacementFeature({
    target: shell,
    cameraModel: cameraFeature.model!,
    worldModel: worldFeature.model!,
    buildingsModel,
    world,
  })

  const canvasLayers = [
    createTerrainCanvasLayer(worldFeature.model!, cameraFeature.model!),
    createBuildingsCanvasLayer(buildingsModel, worldFeature.model!, cameraFeature.model!),
    ...(buildPlacement.canvasLayers ? [buildPlacement.canvasLayers] : []),
  ]
  const htmlSlots = buildPlacement.htmlSlots ? [buildPlacement.htmlSlots] : []

  const canvasSurface = new CanvasSurface(
    createCanvasViewModel(cameraFeature.model!, canvasLayers),
  )
  const htmlSurface = new HtmlSurface(createHtmlViewModel(htmlSlots))

  shell.append(canvasSurface.element, htmlSurface.element)
  root.append(shell)

  worldFeature.mount?.(shell)
  cameraFeature.mount?.(shell)
  buildPlacement.mount?.(shell)

  worldFeature.start?.()
  cameraFeature.start?.()
  buildPlacement.start?.()
}
```

- [ ] **Step 4: Update `AGENT.md` and `TODO.md`**

```md
## Feature File Roles

- Every feature exports one entry-point from `index.ts`.
- Feature outputs are optional capabilities such as `model`, `canvasLayers`, `htmlSlots`, `mount`, `start`, and `stop`.
- Event flow must be `dispatch -> register-event-actions -> action -> state/model/world`.
- `events.register(...)` uses an object map, not inline per-event wiring in feature assembly.
- `actions/*` holds domain operations with intent-revealing names.
- `browser-adapter.ts` only translates browser interaction.
- Update `TODO.md` before each commit.
```

```md
## Done

- Implemented normalized feature composition for camera, world-generation, and build-placement.
- Removed direct seed/chunk bootstrap from `app-shell-module`.
- Added camera bounds clamping and world minimum sizing.
```

- [ ] **Step 5: Run the full test suite**

Run: `npm test`  
Expected: PASS for all type-test driven specs.

- [ ] **Step 6: Commit**

```bash
git add src/app-shell-module/index.ts src/type-tests/run.ts AGENT.md TODO.md
git commit -m "refactor: normalize feature composition"
```

## Self-Review

- Spec coverage:
  - feature entry-point and optional capabilities: Tasks 2-5
  - object-style event registration: Task 1
  - named actions and register-event-actions files: Tasks 2 and 4
  - world bootstrap and default seed: Task 3
  - viewport plus gap minimum world sizing: Task 3
  - camera clamping: Task 2
  - AGENT and TODO documentation: Task 5
- Placeholder scan:
  - no `TODO`, `TBD`, or implicit “handle appropriately” directives remain in task steps.
- Type consistency:
  - feature capabilities use `model`, `canvasLayers`, `htmlSlots`, `mount`, `start`, `stop` across tasks;
  - world-size providers consistently return pixel `width` and `height`;
  - event wiring files consistently use `register...EventActions`.
