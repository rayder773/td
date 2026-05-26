# Tower Defence Feature Architecture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor the game into feature-owned architecture and implement schematic building placement end to end.

**Architecture:** Use feature-first modules with explicit dependencies, signal-based state, HTML slot contributions, and canvas layers. `World` remains a runtime entity database for shared facts, while gameplay behavior lives in feature folders.

**Tech Stack:** TypeScript 6, Vite 8, DOM Canvas 2D, local signal/event orchestrator/world utilities, no asset pipeline.

---

## File Structure

Create and modify these files.

Core infrastructure:

- Move: `src/html-module/dsl/dsl.ts` -> `src/core/html-dsl/dsl.ts`
- Move: `src/html-module/dsl/reconcile.ts` -> `src/core/html-dsl/reconcile.ts`
- Move: `src/html-module/dsl/event-registry.ts` -> `src/core/html-dsl/event-registry.ts`
- Create: `src/core/html-dsl/index.ts`
- Create: `src/core/events/connect-events.ts`
- Create: `src/core/events/index.ts`
- Create: `src/core/geometry/grid.ts`
- Create: `src/core/geometry/index.ts`
- Modify: `src/core/world/index.ts`

Definitions:

- Create: `src/Definitions/world.ts`
- Modify: `src/Definitions/buildings.ts`
- Modify: `src/Definitions/index.ts`

Features:

- Move existing `src/game-module/features/world-generation/*` to `src/features/world-generation/*`
- Create: `src/features/world-generation/model.ts`
- Create: `src/features/world-generation/view-model.ts`
- Create: `src/features/world-generation/index.ts`
- Create: `src/features/camera/state.ts`
- Create: `src/features/camera/model.ts`
- Create: `src/features/camera/events.ts`
- Create: `src/features/camera/browser-adapter.ts`
- Create: `src/features/camera/index.ts`
- Create: `src/features/buildings/components.ts`
- Create: `src/features/buildings/commands.ts`
- Create: `src/features/buildings/model.ts`
- Create: `src/features/buildings/canvas-view-model.ts`
- Create: `src/features/buildings/index.ts`
- Create: `src/features/build-placement/events.ts`
- Create: `src/features/build-placement/state.ts`
- Create: `src/features/build-placement/footprint.ts`
- Create: `src/features/build-placement/validation.ts`
- Create: `src/features/build-placement/html-view-model.ts`
- Create: `src/features/build-placement/canvas-view-model.ts`
- Create: `src/features/build-placement/browser-adapter.ts`
- Create: `src/features/build-placement/index.ts`

Surfaces and app shell:

- Create: `src/app-shell-module/surfaces/html/types.ts`
- Create: `src/app-shell-module/surfaces/html/html-surface.ts`
- Create: `src/app-shell-module/surfaces/canvas/types.ts`
- Create: `src/app-shell-module/surfaces/canvas/canvas-surface.ts`
- Modify: `src/app-shell-module/index.ts`
- Modify: `src/app-shell-module/styles.css`

Cleanup:

- Delete: `src/html-module/*`
- Delete: `src/game-module/*` after migrated behavior is wired through `features/*`
- Modify: `AGENT.md`

Verification:

- Create: `src/type-tests/assert.ts`
- Create: `src/type-tests/run.ts`
- Create: `src/features/build-placement/footprint.spec.ts`
- Create: `src/features/build-placement/validation.spec.ts`
- Create: `src/features/buildings/commands.spec.ts`
- Modify: `package.json`

## Task 1: Add Lightweight TypeScript Test Runner

**Files:**

- Create: `src/type-tests/assert.ts`
- Create: `src/type-tests/run.ts`
- Modify: `package.json`

- [ ] **Step 1: Create assertion helpers**

Create `src/type-tests/assert.ts`:

```ts
export function assertEqual<T>(
  actual: T,
  expected: T,
  message: string,
): void {
  if (!Object.is(actual, expected)) {
    throw new Error(`${message}: expected ${String(expected)}, got ${String(actual)}`)
  }
}

export function assertDeepEqual<T>(
  actual: T,
  expected: T,
  message: string,
): void {
  const actualJson = JSON.stringify(actual)
  const expectedJson = JSON.stringify(expected)

  if (actualJson !== expectedJson) {
    throw new Error(`${message}: expected ${expectedJson}, got ${actualJson}`)
  }
}

export function assertTrue(value: boolean, message: string): void {
  if (!value) {
    throw new Error(message)
  }
}
```

- [ ] **Step 2: Create an empty runner**

Create `src/type-tests/run.ts`:

```ts
type TestCase = {
  name: string
  run: () => void
}

const tests: TestCase[] = []

for (const test of tests) {
  test.run()
  console.log(`PASS ${test.name}`)
}
```

- [ ] **Step 3: Add test script**

Modify `package.json` scripts:

```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview",
    "test": "node --experimental-strip-types src/type-tests/run.ts"
  }
}
```

- [ ] **Step 4: Run tests and build**

Run: `npm test`

Expected: command exits successfully with no output.

Run: `npm run build`

Expected: TypeScript and Vite build succeed.

- [ ] **Step 5: Commit**

```bash
git add package.json src/type-tests/assert.ts src/type-tests/run.ts
git commit -m "test: add lightweight TypeScript test runner"
```

## Task 2: Move HTML DSL Into Core

**Files:**

- Create: `src/core/html-dsl/dsl.ts`
- Create: `src/core/html-dsl/reconcile.ts`
- Create: `src/core/html-dsl/event-registry.ts`
- Create: `src/core/html-dsl/index.ts`
- Modify imports that still point to `src/html-module/dsl/*`

- [ ] **Step 1: Move DSL files**

Move the existing files without behavior changes:

```bash
mkdir -p src/core/html-dsl
mv src/html-module/dsl/dsl.ts src/core/html-dsl/dsl.ts
mv src/html-module/dsl/reconcile.ts src/core/html-dsl/reconcile.ts
mv src/html-module/dsl/event-registry.ts src/core/html-dsl/event-registry.ts
```

- [ ] **Step 2: Add barrel export**

Create `src/core/html-dsl/index.ts`:

```ts
export { element, list } from './dsl'
export type { HtmlDslNode } from './dsl'
export { HtmlEventRegistry } from './event-registry'
export { reconcile } from './reconcile'
```

- [ ] **Step 3: Update imports**

Replace imports like:

```ts
import { element, list } from '../dsl/dsl'
import { HtmlEventRegistry } from '../dsl/event-registry'
import { reconcile } from '../dsl/reconcile'
```

with:

```ts
import {
  element,
  HtmlEventRegistry,
  list,
  reconcile,
} from '../../core/html-dsl'
```

Use relative paths that match the file location. Existing old modules can compile during migration, but all DSL imports should target `core/html-dsl`.

- [ ] **Step 4: Verify**

Run: `npm run build`

Expected: build succeeds or fails only because later tasks have not migrated deleted modules. If it fails for stale DSL import paths, fix those imports in the same task.

- [ ] **Step 5: Commit**

```bash
git add src/core/html-dsl src/html-module package.json
git commit -m "refactor: move html dsl into core"
```

## Task 3: Add Shared Events And Geometry Helpers

**Files:**

- Create: `src/core/events/connect-events.ts`
- Create: `src/core/events/index.ts`
- Create: `src/core/geometry/grid.ts`
- Create: `src/core/geometry/index.ts`

- [ ] **Step 1: Add event bridge helper**

Create `src/core/events/connect-events.ts`:

```ts
import type {
  EventListener,
  EventOrchestrator,
  EventType,
} from '../event-orchestrator'
import type { Unsubscribe } from '../signal'

export type EventBridge<
  SourceEvents extends object,
  TargetEvents extends object,
  SourceType extends EventType<SourceEvents>,
  TargetType extends EventType<TargetEvents>,
> = {
  source: SourceType
  target: TargetType
  map: (
    payload: SourceEvents[SourceType],
  ) => TargetEvents[TargetType]
}

export function connectEvents<
  SourceEvents extends object,
  TargetEvents extends object,
>(
  sourceEvents: EventOrchestrator<SourceEvents>,
  targetEvents: EventOrchestrator<TargetEvents>,
  bridges: EventBridge<
    SourceEvents,
    TargetEvents,
    EventType<SourceEvents>,
    EventType<TargetEvents>
  >[],
): Unsubscribe {
  const unsubscribers = bridges.map((bridge) =>
    sourceEvents.register(
      bridge.source,
      ((payload: SourceEvents[typeof bridge.source]) => {
        targetEvents.dispatch(bridge.target, bridge.map(payload))
      }) as EventListener<SourceEvents, typeof bridge.source>,
    ),
  )

  return () => {
    for (const unsubscribe of unsubscribers) {
      unsubscribe()
    }
  }
}
```

- [ ] **Step 2: Add events barrel**

Create `src/core/events/index.ts`:

```ts
export { connectEvents } from './connect-events'
export type { EventBridge } from './connect-events'
```

- [ ] **Step 3: Add grid helpers**

Create `src/core/geometry/grid.ts`:

```ts
export type Point = {
  x: number
  y: number
}

export type TilePoint = {
  x: number
  y: number
}

export type WorldBounds = {
  widthTiles: number
  heightTiles: number
}

export function worldPointToNearestTile(
  point: Point,
  tileSize: number,
): TilePoint {
  return {
    x: Math.round(point.x / tileSize),
    y: Math.round(point.y / tileSize),
  }
}

export function isTileInsideBounds(
  tile: TilePoint,
  bounds: WorldBounds,
): boolean {
  return (
    tile.x >= 0 &&
    tile.y >= 0 &&
    tile.x < bounds.widthTiles &&
    tile.y < bounds.heightTiles
  )
}
```

- [ ] **Step 4: Add geometry barrel**

Create `src/core/geometry/index.ts`:

```ts
export {
  isTileInsideBounds,
  worldPointToNearestTile,
} from './grid'
export type { Point, TilePoint, WorldBounds } from './grid'
```

- [ ] **Step 5: Verify and commit**

Run: `npm run build`

Expected: build succeeds.

```bash
git add src/core/events src/core/geometry
git commit -m "feat: add event bridge and grid helpers"
```

## Task 4: Extend Definitions For World And Buildings

**Files:**

- Create: `src/Definitions/world.ts`
- Modify: `src/Definitions/buildings.ts`
- Modify: `src/Definitions/index.ts`

- [ ] **Step 1: Add default world config**

Create `src/Definitions/world.ts`:

```ts
export type WorldConfig = {
  widthTiles: number
  heightTiles: number
}

export const defaultWorldConfig: WorldConfig = {
  widthTiles: 256,
  heightTiles: 256,
}
```

- [ ] **Step 2: Extend building definitions**

Replace `src/Definitions/buildings.ts` with:

```ts
import type { TerrainType } from './terrain'

export type BuildingFootprintCell = {
  x: number
  y: number
}

export type BuildingDefinition = {
  key: string
  name: string
  buildableTerrain: TerrainType[]
  footprint: BuildingFootprintCell[]
  color: string
}

export const buildings: Record<string, BuildingDefinition> = {
  tower: {
    key: 'tower',
    name: 'Башня',
    buildableTerrain: ['grass', 'forest', 'sand', 'path'],
    footprint: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
    color: '#4f8cff',
  },
  wall: {
    key: 'wall',
    name: 'Стена',
    buildableTerrain: ['grass', 'forest', 'sand', 'path'],
    footprint: [{ x: 0, y: 0 }],
    color: '#8f9aa8',
  },
  barracks: {
    key: 'barracks',
    name: 'Казарма',
    buildableTerrain: ['grass', 'forest', 'sand'],
    footprint: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
    ],
    color: '#c27a39',
  },
  farm: {
    key: 'farm',
    name: 'Ферма',
    buildableTerrain: ['grass'],
    footprint: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 0, y: 2 },
      { x: 1, y: 2 },
    ],
    color: '#64a84a',
  },
}
```

- [ ] **Step 3: Export world config**

Add to `src/Definitions/index.ts`:

```ts
export { defaultWorldConfig } from './world'
export type { WorldConfig } from './world'
```

- [ ] **Step 4: Verify and commit**

Run: `npm run build`

Expected: build succeeds.

```bash
git add src/Definitions
git commit -m "feat: extend world and building definitions"
```

## Task 5: Create Camera Feature

**Files:**

- Create: `src/features/camera/state.ts`
- Create: `src/features/camera/model.ts`
- Create: `src/features/camera/events.ts`
- Create: `src/features/camera/browser-adapter.ts`
- Create: `src/features/camera/index.ts`

- [ ] **Step 1: Add camera events**

Create `src/features/camera/events.ts`:

```ts
export type CameraPannedPayload = {
  deltaX: number
  deltaY: number
}

export type ViewportResizedPayload = {
  width: number
  height: number
}

export type CameraEventPayloads = {
  'camera.panned': CameraPannedPayload
  'camera.viewportResized': ViewportResizedPayload
}
```

- [ ] **Step 2: Add camera state**

Create `src/features/camera/state.ts`:

```ts
import { Signal, type ReadonlySignal } from '../../core/signal'

export type CameraStateSnapshot = {
  x: number
  y: number
  viewportWidth: number
  viewportHeight: number
}

export class CameraState {
  private readonly snapshotSignal = new Signal<CameraStateSnapshot>({
    x: 0,
    y: 0,
    viewportWidth: 0,
    viewportHeight: 0,
  })

  readonly snapshot: ReadonlySignal<CameraStateSnapshot> = this.snapshotSignal

  setViewport(width: number, height: number): void {
    this.snapshotSignal.update((snapshot) => ({
      ...snapshot,
      viewportWidth: width,
      viewportHeight: height,
    }))
  }

  pan(deltaX: number, deltaY: number): void {
    this.snapshotSignal.update((snapshot) => ({
      ...snapshot,
      x: Math.max(0, snapshot.x + deltaX),
      y: Math.max(0, snapshot.y + deltaY),
    }))
  }
}
```

- [ ] **Step 3: Add camera model**

Create `src/features/camera/model.ts`:

```ts
import { computed, type ReadonlySignal } from '../../core/signal'
import type { Point } from '../../core/geometry'
import type { CameraStateSnapshot } from './state'

export type CameraModel = CameraStateSnapshot & {
  screenPointToWorldPoint: (point: Point) => Point
}

export function createCameraModel(
  snapshot: ReadonlySignal<CameraStateSnapshot>,
): ReadonlySignal<CameraModel> {
  return computed([snapshot], () => {
    const value = snapshot.get()

    return {
      ...value,
      screenPointToWorldPoint: (point) => ({
        x: point.x + value.x,
        y: point.y + value.y,
      }),
    }
  })
}
```

- [ ] **Step 4: Add browser adapter**

Create `src/features/camera/browser-adapter.ts`:

```ts
import type { EventOrchestrator } from '../../core/event-orchestrator'
import type { CameraEventPayloads } from './events'

export class CameraBrowserAdapter {
  private pendingDeltaX = 0
  private pendingDeltaY = 0
  private animationFrameId: number | null = null

  constructor(
    private readonly events: EventOrchestrator<CameraEventPayloads>,
  ) {}

  start(): void {
    this.events.dispatch('camera.viewportResized', {
      width: window.innerWidth,
      height: window.innerHeight,
    })
    window.addEventListener('wheel', this.handleWheel, { passive: false })
    window.addEventListener('resize', this.handleResize)
  }

  stop(): void {
    window.removeEventListener('wheel', this.handleWheel)
    window.removeEventListener('resize', this.handleResize)
  }

  private readonly handleResize = (): void => {
    this.events.dispatch('camera.viewportResized', {
      width: window.innerWidth,
      height: window.innerHeight,
    })
  }

  private readonly handleWheel = (event: WheelEvent): void => {
    event.preventDefault()
    this.pendingDeltaX += event.deltaX
    this.pendingDeltaY += event.deltaY

    if (this.animationFrameId !== null) {
      return
    }

    this.animationFrameId = window.requestAnimationFrame(() => {
      const deltaX = this.pendingDeltaX
      const deltaY = this.pendingDeltaY
      this.pendingDeltaX = 0
      this.pendingDeltaY = 0
      this.animationFrameId = null

      if (deltaX !== 0 || deltaY !== 0) {
        this.events.dispatch('camera.panned', { deltaX, deltaY })
      }
    })
  }
}
```

- [ ] **Step 5: Add feature factory**

Create `src/features/camera/index.ts`:

```ts
import { EventOrchestrator } from '../../core/event-orchestrator'
import { CameraBrowserAdapter } from './browser-adapter'
import type { CameraEventPayloads } from './events'
import { createCameraModel } from './model'
import { CameraState } from './state'

export function createCameraFeature() {
  const events = new EventOrchestrator<CameraEventPayloads>()
  const state = new CameraState()
  const model = createCameraModel(state.snapshot)
  const browserAdapter = new CameraBrowserAdapter(events)

  events.register('camera.viewportResized', (payload) => {
    state.setViewport(payload.width, payload.height)
  })
  events.register('camera.panned', (payload) => {
    state.pan(payload.deltaX, payload.deltaY)
  })

  return {
    events,
    model,
    start: () => browserAdapter.start(),
    stop: () => browserAdapter.stop(),
  }
}

export type { CameraModel } from './model'
```

- [ ] **Step 6: Verify and commit**

Run: `npm run build`

Expected: build succeeds.

```bash
git add src/features/camera
git commit -m "feat: add camera feature"
```

## Task 6: Move World Generation Into Feature

**Files:**

- Move: `src/game-module/features/world-generation/*` -> `src/features/world-generation/*`
- Create: `src/features/world-generation/model.ts`
- Create: `src/features/world-generation/view-model.ts`
- Modify: `src/features/world-generation/index.ts`

- [ ] **Step 1: Move existing world-generation files**

```bash
mkdir -p src/features/world-generation
mv src/game-module/features/world-generation/chunk-coordinates.ts src/features/world-generation/chunk-coordinates.ts
mv src/game-module/features/world-generation/chunk-generation.ts src/features/world-generation/chunk-generation.ts
mv src/game-module/features/world-generation/generated-world-store.ts src/features/world-generation/generated-world-store.ts
mv src/game-module/features/world-generation/terrain-noise.ts src/features/world-generation/terrain-noise.ts
mv src/game-module/features/world-generation/world-generator.ts src/features/world-generation/world-generator.ts
```

Update moved imports from `../../../core` and `../../../Definitions` to `../../core` and `../../Definitions` where needed.

- [ ] **Step 2: Add world-generation model**

Create `src/features/world-generation/model.ts`:

```ts
import { computed, type ReadonlySignal } from '../../core/signal'
import type { WorldBounds } from '../../core/geometry'
import type {
  GeneratedWorldChunk,
  TerrainColors,
  TerrainGenerationConfig,
  TerrainRule,
} from '../../Definitions'
import {
  chunkSize,
  generationMarginChunks,
  terrainColors,
  terrainGenerationConfig,
  terrainRules,
  tileSize,
} from '../../Definitions'
import type { WorldConfig } from '../../Definitions'
import type { GeneratedWorldStore } from './generated-world-store'

export type WorldGenerationModel = {
  tileSize: number
  chunkSize: number
  generationMarginChunks: number
  bounds: WorldBounds
  renderConfig: {
    terrainColors: TerrainColors
  }
  terrainConfig: {
    terrainRules: TerrainRule[]
    generationConfig: TerrainGenerationConfig
  }
  chunks: GeneratedWorldChunk[]
  getTerrainAtTile: (x: number, y: number) => GeneratedWorldChunk['tiles'][number]['terrain'] | null
}

export function createWorldGenerationModel(
  store: GeneratedWorldStore,
  worldConfig: WorldConfig,
): ReadonlySignal<WorldGenerationModel> {
  return computed([store.version], () => {
    const chunks = store.getChunks()

    return {
      tileSize,
      chunkSize,
      generationMarginChunks,
      bounds: {
        widthTiles: worldConfig.widthTiles,
        heightTiles: worldConfig.heightTiles,
      },
      renderConfig: {
        terrainColors,
      },
      terrainConfig: {
        terrainRules,
        generationConfig: terrainGenerationConfig,
      },
      chunks,
      getTerrainAtTile: (x, y) => {
        for (const chunk of chunks) {
          const tile = chunk.tiles.find((candidate) => candidate.x === x && candidate.y === y)

          if (tile !== undefined) {
            return tile.terrain
          }
        }

        return null
      },
    }
  })
}
```

- [ ] **Step 3: Add world-generation factory**

Create `src/features/world-generation/index.ts`:

```ts
export { createChunkKey } from './chunk-coordinates'
export type { ChunkRequest } from './chunk-coordinates'
export { GeneratedWorldStore } from './generated-world-store'
export type { GeneratedWorldSnapshot } from './generated-world-store'
export { createWorldGenerationModel } from './model'
export type { WorldGenerationModel } from './model'
export { WorldGenerator } from './world-generator'
```

- [ ] **Step 4: Verify and commit**

Run: `npm run build`

Expected: build succeeds.

```bash
git add src/features/world-generation src/game-module/features/world-generation
git commit -m "refactor: move world generation into features"
```

## Task 7: Add Surface Types And Adapters

**Files:**

- Create: `src/app-shell-module/surfaces/canvas/types.ts`
- Create: `src/app-shell-module/surfaces/canvas/canvas-surface.ts`
- Create: `src/app-shell-module/surfaces/html/types.ts`
- Create: `src/app-shell-module/surfaces/html/html-surface.ts`
- Create: `src/features/world-generation/view-model.ts`
- Modify: `src/features/world-generation/index.ts`

- [ ] **Step 1: Add canvas layer types**

Create `src/app-shell-module/surfaces/canvas/types.ts`:

```ts
export type CanvasRectangleViewModel = {
  x: number
  y: number
  width: number
  height: number
  color: string
}

export type CanvasLayerViewModel = {
  id: string
  zIndex: number
  rectangles: CanvasRectangleViewModel[]
}

export type CanvasViewModel = {
  width: number
  height: number
  layers: CanvasLayerViewModel[]
}
```

- [ ] **Step 2: Add terrain canvas view model**

Create `src/features/world-generation/view-model.ts`:

```ts
import { computed, type ReadonlySignal } from '../../core/signal'
import type { CanvasLayerViewModel } from '../../app-shell-module/surfaces/canvas/types'
import type { CameraModel } from '../camera'
import type { WorldGenerationModel } from './model'

export function createTerrainCanvasLayer(
  worldModel: ReadonlySignal<WorldGenerationModel>,
  cameraModel: ReadonlySignal<CameraModel>,
): ReadonlySignal<CanvasLayerViewModel[]> {
  return computed([worldModel, cameraModel], () => {
    const world = worldModel.get()
    const camera = cameraModel.get()
    const viewportLeft = camera.x
    const viewportTop = camera.y
    const viewportRight = camera.x + camera.viewportWidth
    const viewportBottom = camera.y + camera.viewportHeight
    const chunkWorldSize = world.tileSize * world.chunkSize
    const rectangles: CanvasLayerViewModel['rectangles'] = []

    for (const chunk of world.chunks) {
      const chunkLeft = chunk.chunkX * chunkWorldSize
      const chunkTop = chunk.chunkY * chunkWorldSize
      const chunkRight = chunkLeft + chunkWorldSize
      const chunkBottom = chunkTop + chunkWorldSize

      if (
        chunkRight < viewportLeft ||
        chunkLeft > viewportRight ||
        chunkBottom < viewportTop ||
        chunkTop > viewportBottom
      ) {
        continue
      }

      for (const tile of chunk.tiles) {
        const worldX = tile.x * world.tileSize
        const worldY = tile.y * world.tileSize

        if (
          worldX + world.tileSize < viewportLeft ||
          worldX > viewportRight ||
          worldY + world.tileSize < viewportTop ||
          worldY > viewportBottom
        ) {
          continue
        }

        rectangles.push({
          x: worldX - camera.x,
          y: worldY - camera.y,
          width: world.tileSize,
          height: world.tileSize,
          color: world.renderConfig.terrainColors[tile.terrain],
        })
      }
    }

    return [
      {
        id: 'terrain',
        zIndex: 0,
        rectangles,
      },
    ]
  })
}
```

Add this export to `src/features/world-generation/index.ts`:

```ts
export { createTerrainCanvasLayer } from './view-model'
```

- [ ] **Step 3: Add canvas surface**

Create `src/app-shell-module/surfaces/canvas/canvas-surface.ts`:

```ts
import { computed, type ReadonlySignal } from '../../../core/signal'
import type { CameraModel } from '../../../features/camera'
import type { CanvasLayerViewModel, CanvasViewModel } from './types'

export class CanvasSurface {
  readonly element: HTMLCanvasElement
  private readonly context: CanvasRenderingContext2D

  constructor(viewModel: ReadonlySignal<CanvasViewModel>) {
    this.element = document.createElement('canvas')
    this.element.setAttribute('aria-label', 'Generated terrain map')
    const context = this.element.getContext('2d')

    if (context === null) {
      throw new Error('Canvas 2D context is not available')
    }

    this.context = context
    viewModel.subscribe((value) => this.render(value))
  }

  private render(viewModel: CanvasViewModel): void {
    if (viewModel.width === 0 || viewModel.height === 0) {
      return
    }

    const pixelRatio = window.devicePixelRatio || 1
    this.element.width = Math.round(viewModel.width * pixelRatio)
    this.element.height = Math.round(viewModel.height * pixelRatio)
    this.element.style.width = `${viewModel.width}px`
    this.element.style.height = `${viewModel.height}px`
    this.context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    this.context.clearRect(0, 0, viewModel.width, viewModel.height)

    for (const layer of [...viewModel.layers].sort((a, b) => a.zIndex - b.zIndex)) {
      for (const rectangle of layer.rectangles) {
        this.context.fillStyle = rectangle.color
        this.context.fillRect(rectangle.x, rectangle.y, rectangle.width, rectangle.height)
      }
    }
  }
}

export function createCanvasViewModel(
  cameraModel: ReadonlySignal<CameraModel>,
  layerSignals: ReadonlySignal<CanvasLayerViewModel[]>[],
): ReadonlySignal<CanvasViewModel> {
  return computed([cameraModel, ...layerSignals], () => {
    const camera = cameraModel.get()

    return {
      width: camera.viewportWidth,
      height: camera.viewportHeight,
      layers: layerSignals.flatMap((layerSignal) => layerSignal.get()),
    }
  })
}
```

- [ ] **Step 4: Add HTML slot types**

Create `src/app-shell-module/surfaces/html/types.ts`:

```ts
import type { HtmlDslNode } from '../../../core/html-dsl'

export type HtmlSlotName = 'hud' | 'leftPanel' | 'rightPanel' | 'bottomPanel'

export type HtmlEventDeclaration = {
  type: string
  payload: unknown
}

export type HtmlElementViewModel = {
  key: string
  tag: keyof HTMLElementTagNameMap
  text?: string
  className?: string
  attributes?: Record<string, string>
  events?: Partial<Record<'click', HtmlEventDeclaration>>
}

export type HtmlViewModelValue = HtmlElementViewModel | HtmlElementViewModel[]
export type HtmlViewModel = Record<string, HtmlViewModelValue>

export type HtmlSlotContribution = {
  slot: HtmlSlotName
  nodes: HtmlDslNode[]
  viewModel: HtmlViewModel
}
```

- [ ] **Step 5: Add HTML surface**

Create `src/app-shell-module/surfaces/html/html-surface.ts`:

```ts
import { computed, type ReadonlySignal } from '../../../core/signal'
import {
  element,
  HtmlEventRegistry,
  list,
  reconcile,
  type HtmlDslNode,
} from '../../../core/html-dsl'
import type {
  HtmlSlotContribution,
  HtmlSlotName,
  HtmlViewModel,
} from './types'

const slots: HtmlSlotName[] = ['hud', 'leftPanel', 'rightPanel', 'bottomPanel']

const layout: HtmlDslNode[] = [
  element('appShellHtml', [
    element('hudSlot', [list('hud')]),
    element('leftPanelSlot', [list('leftPanel')]),
    element('rightPanelSlot', [list('rightPanel')]),
    element('bottomPanelSlot', [list('bottomPanel')]),
  ]),
]

export class HtmlSurface {
  readonly element: HTMLElement
  readonly eventRegistry = new HtmlEventRegistry()

  constructor(viewModel: ReadonlySignal<HtmlViewModel>) {
    this.element = document.createElement('div')
    this.element.className = 'html-surface'
    viewModel.subscribe((value) => {
      reconcile(this.element, layout, value, this.eventRegistry)
    })
  }
}

export function createHtmlViewModel(
  contributionSignals: ReadonlySignal<HtmlSlotContribution[]>[],
): ReadonlySignal<HtmlViewModel> {
  return computed(contributionSignals, () => {
    const viewModel: HtmlViewModel = {
      appShellHtml: {
        key: 'appShellHtml',
        tag: 'div',
        className: 'app-shell__html',
      },
      hudSlot: { key: 'hudSlot', tag: 'section', className: 'app-shell__hud' },
      leftPanelSlot: { key: 'leftPanelSlot', tag: 'aside', className: 'app-shell__left' },
      rightPanelSlot: { key: 'rightPanelSlot', tag: 'aside', className: 'app-shell__right' },
      bottomPanelSlot: { key: 'bottomPanelSlot', tag: 'section', className: 'app-shell__bottom' },
    }

    for (const slot of slots) {
      viewModel[slot] = []
    }

    const slotLayouts: Record<HtmlSlotName, HtmlDslNode[]> = {
      hud: [],
      leftPanel: [],
      rightPanel: [],
      bottomPanel: [],
    }

    for (const signal of contributionSignals) {
      for (const contribution of signal.get()) {
        slotLayouts[contribution.slot].push(...contribution.nodes)
        Object.assign(viewModel, contribution.viewModel)
      }
    }

    for (const slot of slots) {
      viewModel[slot] = slotLayouts[slot].flatMap((node) => {
        const value = viewModel[node.key]

        if (value === undefined || Array.isArray(value)) {
          return []
        }

        return [value]
      })
    }

    return viewModel
  })
}
```

- [ ] **Step 6: Verify**

Run: `npm run build`

Expected: fix type errors in surface imports before moving to gameplay features.

- [ ] **Step 7: Commit**

```bash
git add src/app-shell-module/surfaces
git commit -m "feat: add html and canvas surfaces"
```

## Task 8: Add Buildings Feature

**Files:**

- Create: `src/features/buildings/components.ts`
- Create: `src/features/buildings/commands.ts`
- Create: `src/features/buildings/model.ts`
- Create: `src/features/buildings/canvas-view-model.ts`
- Create: `src/features/buildings/index.ts`
- Create: `src/features/buildings/commands.spec.ts`
- Modify: `src/type-tests/run.ts`

- [ ] **Step 1: Add building components**

Create `src/features/buildings/components.ts`:

```ts
import type { ComponentStore } from '../../core/world'
import type { TilePoint } from '../../core/geometry'

export type BuildingComponent = {
  definitionId: string
}

export type TilePositionComponent = TilePoint

export type FootprintComponent = {
  cells: TilePoint[]
}

export type NavigationBlockerComponent = {
  blocks: true
}

export type GameComponentMap = {
  building: BuildingComponent
  tilePosition: TilePositionComponent
  footprint: FootprintComponent
  navigationBlocker: NavigationBlockerComponent
}

export function createGameComponentStores(): ComponentStore<GameComponentMap> {
  return {
    building: new Map(),
    tilePosition: new Map(),
    footprint: new Map(),
    navigationBlocker: new Map(),
  }
}
```

- [ ] **Step 2: Add command**

Create `src/features/buildings/commands.ts`:

```ts
import type { World } from '../../core/world'
import type { TilePoint } from '../../core/geometry'
import type { GameComponentMap } from './components'

export type CreateBuildingPayload = {
  definitionId: string
  anchorTile: TilePoint
  footprintTiles: TilePoint[]
}

export function createBuilding(
  world: World<GameComponentMap>,
  payload: CreateBuildingPayload,
): void {
  world.applyPatch({
    createEntities: [
      {
        building: { definitionId: payload.definitionId },
        tilePosition: payload.anchorTile,
        footprint: { cells: payload.footprintTiles },
        navigationBlocker: { blocks: true },
      },
    ],
  })
}
```

- [ ] **Step 3: Add model**

Create `src/features/buildings/model.ts`:

```ts
import { computed, type ReadonlySignal } from '../../core/signal'
import type { TilePoint } from '../../core/geometry'
import type { World } from '../../core/world'
import type { GameComponentMap } from './components'

export type BuiltBuilding = {
  definitionId: string
  anchorTile: TilePoint
  footprintTiles: TilePoint[]
}

export type BuildingsModel = {
  buildings: BuiltBuilding[]
  occupiedCells: Set<string>
  isOccupied: (tile: TilePoint) => boolean
}

export function createBuildingsModel(
  world: World<GameComponentMap>,
): ReadonlySignal<BuildingsModel> {
  return computed([world.version], () => {
    const buildings = world
      .queryComponents('building', 'tilePosition', 'footprint')
      .map(({ components }) => {
        const [building, tilePosition, footprint] = components

        return {
          definitionId: building.definitionId,
          anchorTile: tilePosition,
          footprintTiles: footprint.cells,
        }
      })
    const occupiedCells = new Set<string>()

    for (const building of buildings) {
      for (const cell of building.footprintTiles) {
        occupiedCells.add(`${cell.x}:${cell.y}`)
      }
    }

    return {
      buildings,
      occupiedCells,
      isOccupied: (tile) => occupiedCells.has(`${tile.x}:${tile.y}`),
    }
  })
}
```

- [ ] **Step 4: Add command spec**

Create `src/features/buildings/commands.spec.ts`:

```ts
import { assertDeepEqual, assertEqual } from '../../type-tests/assert'
import { World } from '../../core/world'
import { createBuilding } from './commands'
import { createGameComponentStores, type GameComponentMap } from './components'

export function runBuildingsCommandSpecs(): void {
  const world = new World<GameComponentMap>(createGameComponentStores())

  createBuilding(world, {
    definitionId: 'tower',
    anchorTile: { x: 2, y: 3 },
    footprintTiles: [
      { x: 2, y: 3 },
      { x: 3, y: 3 },
    ],
  })

  const snapshot = world.snapshot()
  assertEqual(snapshot.entities.length, 1, 'creates one building entity')
  assertDeepEqual(
    snapshot.components.building[0]?.value,
    { definitionId: 'tower' },
    'stores building definition id',
  )
  assertDeepEqual(
    snapshot.components.footprint[0]?.value,
    {
      cells: [
        { x: 2, y: 3 },
        { x: 3, y: 3 },
      ],
    },
    'stores footprint cells',
  )
}
```

- [ ] **Step 5: Register spec**

Modify `src/type-tests/run.ts`:

```ts
import { runBuildingsCommandSpecs } from '../features/buildings/commands.spec'

type TestCase = {
  name: string
  run: () => void
}

const tests: TestCase[] = [
  {
    name: 'buildings commands',
    run: runBuildingsCommandSpecs,
  },
]

for (const test of tests) {
  test.run()
  console.log(`PASS ${test.name}`)
}
```

- [ ] **Step 6: Add canvas view model and barrel**

Create `src/features/buildings/canvas-view-model.ts`:

```ts
import { computed, type ReadonlySignal } from '../../core/signal'
import type { CanvasLayerViewModel } from '../../app-shell-module/surfaces/canvas/types'
import { buildings } from '../../Definitions'
import type { CameraModel } from '../camera'
import type { WorldGenerationModel } from '../world-generation'
import type { BuildingsModel } from './model'

export function createBuildingsCanvasLayer(
  buildingsModel: ReadonlySignal<BuildingsModel>,
  worldModel: ReadonlySignal<WorldGenerationModel>,
  cameraModel: ReadonlySignal<CameraModel>,
): ReadonlySignal<CanvasLayerViewModel[]> {
  return computed([buildingsModel, worldModel, cameraModel], () => {
    const model = buildingsModel.get()
    const world = worldModel.get()
    const camera = cameraModel.get()

    return [
      {
        id: 'built-buildings',
        zIndex: 20,
        rectangles: model.buildings.flatMap((building) => {
          const definition = buildings[building.definitionId]

          if (definition === undefined) {
            return []
          }

          return building.footprintTiles.map((tile) => ({
            x: tile.x * world.tileSize - camera.x,
            y: tile.y * world.tileSize - camera.y,
            width: world.tileSize,
            height: world.tileSize,
            color: definition.color,
          }))
        }),
      },
    ]
  })
}
```

Create `src/features/buildings/index.ts`:

```ts
export { createBuilding } from './commands'
export type { CreateBuildingPayload } from './commands'
export {
  createGameComponentStores,
} from './components'
export type {
  BuildingComponent,
  FootprintComponent,
  GameComponentMap,
  NavigationBlockerComponent,
  TilePositionComponent,
} from './components'
export { createBuildingsCanvasLayer } from './canvas-view-model'
export { createBuildingsModel } from './model'
export type { BuildingsModel, BuiltBuilding } from './model'
```

- [ ] **Step 7: Verify and commit**

Run: `npm test`

Expected:

```text
PASS buildings commands
```

Run: `npm run build`

Expected: build succeeds.

```bash
git add src/features/buildings src/type-tests/run.ts
git commit -m "feat: add buildings feature"
```

## Task 9: Add Build Placement Pure Rules

**Files:**

- Create: `src/features/build-placement/footprint.ts`
- Create: `src/features/build-placement/validation.ts`
- Create: `src/features/build-placement/footprint.spec.ts`
- Create: `src/features/build-placement/validation.spec.ts`
- Modify: `src/type-tests/run.ts`

- [ ] **Step 1: Add footprint helpers**

Create `src/features/build-placement/footprint.ts`:

```ts
import type { BuildingFootprintCell } from '../../Definitions'
import type { TilePoint } from '../../core/geometry'

export function getFootprintSize(cells: BuildingFootprintCell[]): {
  width: number
  height: number
} {
  const maxX = Math.max(...cells.map((cell) => cell.x))
  const maxY = Math.max(...cells.map((cell) => cell.y))

  return {
    width: maxX + 1,
    height: maxY + 1,
  }
}

export function getAnchorTileForCenteredFootprint(
  centerTile: TilePoint,
  cells: BuildingFootprintCell[],
): TilePoint {
  const size = getFootprintSize(cells)

  return {
    x: centerTile.x - Math.floor(size.width / 2),
    y: centerTile.y - Math.floor(size.height / 2),
  }
}

export function getFootprintTiles(
  anchorTile: TilePoint,
  cells: BuildingFootprintCell[],
): TilePoint[] {
  return cells.map((cell) => ({
    x: anchorTile.x + cell.x,
    y: anchorTile.y + cell.y,
  }))
}
```

- [ ] **Step 2: Add validation**

Create `src/features/build-placement/validation.ts`:

```ts
import type { BuildingDefinition, TerrainType } from '../../Definitions'
import type { TilePoint, WorldBounds } from '../../core/geometry'
import { isTileInsideBounds } from '../../core/geometry'

export type PlacementInvalidReason =
  | 'terrain'
  | 'occupied'
  | 'outside-world'
  | 'missing-terrain'

export type PlacementCellPreview = TilePoint & {
  isValid: boolean
  reason?: PlacementInvalidReason
}

export type PlacementValidation = {
  canBuild: boolean
  cells: PlacementCellPreview[]
}

export type PlacementValidationInput = {
  definition: BuildingDefinition
  footprintTiles: TilePoint[]
  bounds: WorldBounds
  getTerrainAtTile: (x: number, y: number) => TerrainType | null
  isOccupied: (tile: TilePoint) => boolean
}

export function validatePlacement(
  input: PlacementValidationInput,
): PlacementValidation {
  const cells = input.footprintTiles.map((tile): PlacementCellPreview => {
    if (!isTileInsideBounds(tile, input.bounds)) {
      return { ...tile, isValid: false, reason: 'outside-world' }
    }

    const terrain = input.getTerrainAtTile(tile.x, tile.y)

    if (terrain === null) {
      return { ...tile, isValid: false, reason: 'missing-terrain' }
    }

    if (!input.definition.buildableTerrain.includes(terrain)) {
      return { ...tile, isValid: false, reason: 'terrain' }
    }

    if (input.isOccupied(tile)) {
      return { ...tile, isValid: false, reason: 'occupied' }
    }

    return { ...tile, isValid: true }
  })

  return {
    canBuild: cells.every((cell) => cell.isValid),
    cells,
  }
}
```

- [ ] **Step 3: Add footprint specs**

Create `src/features/build-placement/footprint.spec.ts`:

```ts
import { assertDeepEqual } from '../../type-tests/assert'
import {
  getAnchorTileForCenteredFootprint,
  getFootprintTiles,
} from './footprint'

export function runFootprintSpecs(): void {
  const footprint = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: 1, y: 1 },
  ]

  assertDeepEqual(
    getAnchorTileForCenteredFootprint({ x: 10, y: 12 }, footprint),
    { x: 9, y: 11 },
    'centers even footprint with left/up bias',
  )
  assertDeepEqual(
    getFootprintTiles({ x: 9, y: 11 }, footprint),
    [
      { x: 9, y: 11 },
      { x: 10, y: 11 },
      { x: 9, y: 12 },
      { x: 10, y: 12 },
    ],
    'expands relative footprint into world tiles',
  )
}
```

- [ ] **Step 4: Add validation specs**

Create `src/features/build-placement/validation.spec.ts`:

```ts
import { assertDeepEqual, assertEqual } from '../../type-tests/assert'
import type { BuildingDefinition, TerrainType } from '../../Definitions'
import { validatePlacement } from './validation'

const definition: BuildingDefinition = {
  key: 'tower',
  name: 'Башня',
  buildableTerrain: ['grass'],
  footprint: [{ x: 0, y: 0 }],
  color: '#4f8cff',
}

export function runPlacementValidationSpecs(): void {
  const valid = validatePlacement({
    definition,
    footprintTiles: [{ x: 1, y: 1 }],
    bounds: { widthTiles: 4, heightTiles: 4 },
    getTerrainAtTile: () => 'grass',
    isOccupied: () => false,
  })
  assertEqual(valid.canBuild, true, 'valid grass cell can build')

  const outside = validatePlacement({
    definition,
    footprintTiles: [{ x: 4, y: 1 }],
    bounds: { widthTiles: 4, heightTiles: 4 },
    getTerrainAtTile: () => 'grass',
    isOccupied: () => false,
  })
  assertDeepEqual(
    outside.cells[0],
    { x: 4, y: 1, isValid: false, reason: 'outside-world' },
    'outside bounds is invalid',
  )

  const missingTerrain = validatePlacement({
    definition,
    footprintTiles: [{ x: 1, y: 1 }],
    bounds: { widthTiles: 4, heightTiles: 4 },
    getTerrainAtTile: () => null,
    isOccupied: () => false,
  })
  assertDeepEqual(
    missingTerrain.cells[0],
    { x: 1, y: 1, isValid: false, reason: 'missing-terrain' },
    'missing terrain is invalid',
  )

  const badTerrain = validatePlacement({
    definition,
    footprintTiles: [{ x: 1, y: 1 }],
    bounds: { widthTiles: 4, heightTiles: 4 },
    getTerrainAtTile: (): TerrainType => 'water',
    isOccupied: () => false,
  })
  assertDeepEqual(
    badTerrain.cells[0],
    { x: 1, y: 1, isValid: false, reason: 'terrain' },
    'unlisted terrain is invalid',
  )

  const occupied = validatePlacement({
    definition,
    footprintTiles: [{ x: 1, y: 1 }],
    bounds: { widthTiles: 4, heightTiles: 4 },
    getTerrainAtTile: () => 'grass',
    isOccupied: () => true,
  })
  assertDeepEqual(
    occupied.cells[0],
    { x: 1, y: 1, isValid: false, reason: 'occupied' },
    'occupied cell is invalid',
  )
}
```

- [ ] **Step 5: Register specs**

Modify `src/type-tests/run.ts`:

```ts
import { runFootprintSpecs } from '../features/build-placement/footprint.spec'
import { runPlacementValidationSpecs } from '../features/build-placement/validation.spec'
import { runBuildingsCommandSpecs } from '../features/buildings/commands.spec'

type TestCase = {
  name: string
  run: () => void
}

const tests: TestCase[] = [
  { name: 'build-placement footprint', run: runFootprintSpecs },
  { name: 'build-placement validation', run: runPlacementValidationSpecs },
  { name: 'buildings commands', run: runBuildingsCommandSpecs },
]

for (const test of tests) {
  test.run()
  console.log(`PASS ${test.name}`)
}
```

- [ ] **Step 6: Verify and commit**

Run: `npm test`

Expected:

```text
PASS build-placement footprint
PASS build-placement validation
PASS buildings commands
```

Run: `npm run build`

Expected: build succeeds.

```bash
git add src/features/build-placement src/type-tests/run.ts
git commit -m "feat: add build placement rules"
```

## Task 10: Add Build Placement Feature Outputs

**Files:**

- Create: `src/features/build-placement/events.ts`
- Create: `src/features/build-placement/state.ts`
- Create: `src/features/build-placement/html-view-model.ts`
- Create: `src/features/build-placement/canvas-view-model.ts`
- Create: `src/features/build-placement/browser-adapter.ts`
- Create: `src/features/build-placement/index.ts`

- [ ] **Step 1: Add events and state**

Create `src/features/build-placement/events.ts`:

```ts
import type { Point } from '../../core/geometry'

export type BuildPlacementEventPayloads = {
  'buildPlacement.buildingToggled': { definitionId: string }
  'buildPlacement.pointerMoved': Point
  'buildPlacement.placeRequested': Point
  'buildPlacement.cancelRequested': { reason: 'escape' | 'right-click' | 'toggle' }
}
```

Create `src/features/build-placement/state.ts`:

```ts
import { Signal, type ReadonlySignal } from '../../core/signal'
import type { Point } from '../../core/geometry'

export type BuildPlacementStateSnapshot = {
  selectedDefinitionId: string | null
  pointerScreenPosition: Point | null
}

export class BuildPlacementState {
  private readonly snapshotSignal = new Signal<BuildPlacementStateSnapshot>({
    selectedDefinitionId: null,
    pointerScreenPosition: null,
  })

  readonly snapshot: ReadonlySignal<BuildPlacementStateSnapshot> = this.snapshotSignal

  toggleBuilding(definitionId: string): void {
    this.snapshotSignal.update((snapshot) => ({
      ...snapshot,
      selectedDefinitionId:
        snapshot.selectedDefinitionId === definitionId ? null : definitionId,
    }))
  }

  setPointerScreenPosition(position: Point): void {
    this.snapshotSignal.update((snapshot) => ({
      ...snapshot,
      pointerScreenPosition: position,
    }))
  }

  cancel(): void {
    this.snapshotSignal.update((snapshot) => ({
      ...snapshot,
      selectedDefinitionId: null,
    }))
  }
}
```

- [ ] **Step 2: Add HTML view model**

Create `src/features/build-placement/html-view-model.ts`:

```ts
import { computed, type ReadonlySignal } from '../../core/signal'
import type {
  HtmlElementViewModel,
  HtmlSlotContribution,
  HtmlViewModel,
} from '../../app-shell-module/surfaces/html/types'
import { element } from '../../core/html-dsl'
import { buildings } from '../../Definitions'
import type { BuildPlacementStateSnapshot } from './state'

export function createBuildPlacementHtmlSlots(
  state: ReadonlySignal<BuildPlacementStateSnapshot>,
): ReadonlySignal<HtmlSlotContribution[]> {
  return computed([state], () => {
    const snapshot = state.get()
    const items: HtmlElementViewModel[] = Object.values(buildings).map((building) => ({
      key: `build-placement:building:${building.key}`,
      tag: 'button',
      text: building.name,
      className:
        snapshot.selectedDefinitionId === building.key
          ? 'build-panel__item build-panel__item--selected'
          : 'build-panel__item',
      attributes: {
        type: 'button',
      },
      events: {
        click: {
          type: 'buildPlacement.buildingToggled',
          payload: { definitionId: building.key },
        },
      },
    }))
    const viewModel: HtmlViewModel = Object.fromEntries(
      items.map((item) => [item.key, item]),
    )

    return [
      {
        slot: 'bottomPanel',
        nodes: items.map((item) => element(item.key)),
        viewModel,
      },
    ]
  })
}
```

- [ ] **Step 3: Add canvas preview layer**

Create `src/features/build-placement/canvas-view-model.ts`:

```ts
import { computed, type ReadonlySignal } from '../../core/signal'
import type { CanvasLayerViewModel } from '../../app-shell-module/surfaces/canvas/types'
import { buildings } from '../../Definitions'
import { worldPointToNearestTile } from '../../core/geometry'
import type { CameraModel } from '../camera'
import type { BuildingsModel } from '../buildings'
import type { WorldGenerationModel } from '../world-generation'
import {
  getAnchorTileForCenteredFootprint,
  getFootprintTiles,
} from './footprint'
import type { BuildPlacementStateSnapshot } from './state'
import { validatePlacement } from './validation'

export function createBuildPlacementCanvasLayer(
  state: ReadonlySignal<BuildPlacementStateSnapshot>,
  cameraModel: ReadonlySignal<CameraModel>,
  worldModel: ReadonlySignal<WorldGenerationModel>,
  buildingsModel: ReadonlySignal<BuildingsModel>,
): ReadonlySignal<CanvasLayerViewModel[]> {
  return computed([state, cameraModel, worldModel, buildingsModel], () => {
    const snapshot = state.get()

    if (
      snapshot.selectedDefinitionId === null ||
      snapshot.pointerScreenPosition === null
    ) {
      return []
    }

    const definition = buildings[snapshot.selectedDefinitionId]

    if (definition === undefined) {
      return []
    }

    const camera = cameraModel.get()
    const world = worldModel.get()
    const buildingState = buildingsModel.get()
    const pointerWorld = camera.screenPointToWorldPoint(snapshot.pointerScreenPosition)
    const centerTile = worldPointToNearestTile(pointerWorld, world.tileSize)
    const anchorTile = getAnchorTileForCenteredFootprint(centerTile, definition.footprint)
    const footprintTiles = getFootprintTiles(anchorTile, definition.footprint)
    const validation = validatePlacement({
      definition,
      footprintTiles,
      bounds: world.bounds,
      getTerrainAtTile: world.getTerrainAtTile,
      isOccupied: buildingState.isOccupied,
    })

    return [
      {
        id: 'build-placement-preview',
        zIndex: 30,
        rectangles: validation.cells.map((cell) => ({
          x: cell.x * world.tileSize - camera.x,
          y: cell.y * world.tileSize - camera.y,
          width: world.tileSize,
          height: world.tileSize,
          color: cell.isValid ? `${definition.color}88` : '#ff334488',
        })),
      },
    ]
  })
}
```

- [ ] **Step 4: Add browser adapter and factory**

Create `src/features/build-placement/browser-adapter.ts`:

```ts
import type { EventOrchestrator } from '../../core/event-orchestrator'
import type { BuildPlacementEventPayloads } from './events'

export class BuildPlacementBrowserAdapter {
  constructor(
    private readonly target: HTMLElement,
    private readonly events: EventOrchestrator<BuildPlacementEventPayloads>,
  ) {}

  start(): void {
    this.target.addEventListener('pointermove', this.handlePointerMove)
    this.target.addEventListener('click', this.handleClick)
    this.target.addEventListener('contextmenu', this.handleContextMenu)
    window.addEventListener('keydown', this.handleKeyDown)
  }

  stop(): void {
    this.target.removeEventListener('pointermove', this.handlePointerMove)
    this.target.removeEventListener('click', this.handleClick)
    this.target.removeEventListener('contextmenu', this.handleContextMenu)
    window.removeEventListener('keydown', this.handleKeyDown)
  }

  private readonly handlePointerMove = (event: PointerEvent): void => {
    this.events.dispatch('buildPlacement.pointerMoved', {
      x: event.clientX,
      y: event.clientY,
    })
  }

  private readonly handleClick = (event: MouseEvent): void => {
    this.events.dispatch('buildPlacement.placeRequested', {
      x: event.clientX,
      y: event.clientY,
    })
  }

  private readonly handleContextMenu = (event: MouseEvent): void => {
    event.preventDefault()
    this.events.dispatch('buildPlacement.cancelRequested', {
      reason: 'right-click',
    })
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      this.events.dispatch('buildPlacement.cancelRequested', {
        reason: 'escape',
      })
    }
  }
}
```

Create `src/features/build-placement/index.ts`:

```ts
import { EventOrchestrator } from '../../core/event-orchestrator'
import { buildings } from '../../Definitions'
import { worldPointToNearestTile } from '../../core/geometry'
import type { CameraModel } from '../camera'
import { createBuilding, type BuildingsModel } from '../buildings'
import type { GameComponentMap } from '../buildings'
import type { WorldGenerationModel } from '../world-generation'
import type { World } from '../../core/world'
import { createBuildPlacementCanvasLayer } from './canvas-view-model'
import type { BuildPlacementEventPayloads } from './events'
import {
  getAnchorTileForCenteredFootprint,
  getFootprintTiles,
} from './footprint'
import { createBuildPlacementHtmlSlots } from './html-view-model'
import { BuildPlacementState } from './state'
import { validatePlacement } from './validation'
import type { ReadonlySignal } from '../../core/signal'

export type BuildPlacementFeatureDependencies = {
  cameraModel: ReadonlySignal<CameraModel>
  worldModel: ReadonlySignal<WorldGenerationModel>
  buildingsModel: ReadonlySignal<BuildingsModel>
  world: World<GameComponentMap>
}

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

  events.register('buildPlacement.buildingToggled', (payload) => {
    state.toggleBuilding(payload.definitionId)
  })
  events.register('buildPlacement.pointerMoved', (payload) => {
    state.setPointerScreenPosition(payload)
  })
  events.register('buildPlacement.cancelRequested', () => {
    state.cancel()
  })
  events.register('buildPlacement.placeRequested', (payload) => {
    const snapshot = state.snapshot.get()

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
      camera.screenPointToWorldPoint(payload),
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
    state.cancel()
  })

  return {
    events,
    htmlSlots,
    canvasLayers,
  }
}
```

- [ ] **Step 5: Verify and commit**

Run: `npm test`

Expected: all specs pass.

Run: `npm run build`

Expected: build succeeds.

```bash
git add src/features/build-placement
git commit -m "feat: add build placement feature"
```

## Task 11: Wire App Shell To Features

**Files:**

- Modify: `src/app-shell-module/index.ts`
- Modify: `src/app-shell-module/styles.css`
- Modify: `src/style.css`

- [ ] **Step 1: Replace app-shell composition**

Replace `src/app-shell-module/index.ts` with:

```ts
import { World } from '../core/world'
import { defaultWorldConfig } from '../Definitions'
import { createCameraFeature } from '../features/camera'
import {
  createGameComponentStores,
  createBuildingsCanvasLayer,
  createBuildingsModel,
} from '../features/buildings'
import { createBuildPlacementFeature } from '../features/build-placement'
import {
  createTerrainCanvasLayer,
  createWorldGenerationModel,
  GeneratedWorldStore,
  WorldGenerator,
} from '../features/world-generation'
import { CanvasSurface, createCanvasViewModel } from './surfaces/canvas/canvas-surface'
import { HtmlSurface, createHtmlViewModel } from './surfaces/html/html-surface'
import './styles.css'

export function createAppShellModule(root: HTMLElement): void {
  const shell = document.createElement('div')
  shell.className = 'app-shell'
  const camera = createCameraFeature()
  const world = new World(createGameComponentStores())
  const generatedWorldStore = new GeneratedWorldStore()
  const worldGenerator = new WorldGenerator()
  const worldModel = createWorldGenerationModel(
    generatedWorldStore,
    defaultWorldConfig,
  )
  const buildingsModel = createBuildingsModel(world)
  const terrainLayer = createTerrainCanvasLayer(worldModel, camera.model)
  const buildingsLayer = createBuildingsCanvasLayer(
    buildingsModel,
    worldModel,
    camera.model,
  )
  const buildPlacement = createBuildPlacementFeature({
    cameraModel: camera.model,
    worldModel,
    buildingsModel,
    world,
  })
  const canvasViewModel = createCanvasViewModel(camera.model, [
    terrainLayer,
    buildingsLayer,
    buildPlacement.canvasLayers,
  ])
  const htmlViewModel = createHtmlViewModel([buildPlacement.htmlSlots])
  const canvasSurface = new CanvasSurface(canvasViewModel)
  const htmlSurface = new HtmlSurface(htmlViewModel)

  shell.append(canvasSurface.element, htmlSurface.element)
  root.append(shell)
  camera.start()

  const seed = `${Date.now()}-${Math.round(Math.random() * 1_000_000)}`
  const chunks = worldGenerator.generateChunks(seed, [
    { chunkX: 0, chunkY: 0, key: '0:0' },
  ])
  generatedWorldStore.addChunks(chunks)
}
```

During implementation, replace the one-chunk generation with the existing visible-chunk request logic from `ModelEventAdapter` once world-generation has feature-owned chunk request events. For this task, the code above is enough to prove the new feature architecture and building placement loop.

- [ ] **Step 2: Add app shell styles**

Replace `src/app-shell-module/styles.css` with:

```css
.app-shell {
  position: relative;
  min-height: 100vh;
  overflow: hidden;
  background: #101820;
}

.app-shell canvas {
  display: block;
}

.html-surface {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.app-shell__bottom {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: 16px;
  display: flex;
  gap: 8px;
  align-items: center;
  min-height: 56px;
  padding: 8px;
  background: rgba(18, 24, 31, 0.82);
  border: 1px solid rgba(255, 255, 255, 0.14);
}

.build-panel__item {
  pointer-events: auto;
  height: 40px;
  padding: 0 14px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: #f4f7fb;
  color: #111827;
  font: inherit;
  cursor: pointer;
}

.build-panel__item--selected {
  background: #4f8cff;
  color: #ffffff;
}
```

- [ ] **Step 3: Verify and commit**

Run: `npm run build`

Expected: build succeeds.

```bash
git add src/app-shell-module src/style.css
git commit -m "feat: wire app shell to feature surfaces"
```

## Task 12: Remove Old Modules And Update Architecture Instructions

**Files:**

- Delete: `src/html-module`
- Delete: `src/game-module`
- Modify: `AGENT.md`

- [ ] **Step 1: Delete old modules**

Remove files under:

```text
src/html-module/
src/game-module/
```

Only delete after `npm run build` succeeds through new `features/*` and `app-shell-module/surfaces/*` imports.

- [ ] **Step 2: Replace AGENT.md**

Replace `AGENT.md` with:

```md
# Agent Architecture

## Direction

This project uses feature-first hybrid architecture.

Do not use full ECS as the organizing principle. `World` and components are runtime storage for shared entity facts. Gameplay behavior lives in feature folders.

## Structure

```text
src/
  app-shell-module/
    surfaces/
      html/
      canvas/
  core/
    signal.ts
    event-orchestrator.ts
    world/
    html-dsl/
  features/
    world-generation/
    camera/
    buildings/
    build-placement/
  Definitions/
```

## Rules

- `Definitions` contains static game data and rules.
- `core` contains reusable infrastructure and must not import gameplay features.
- `features/*` owns gameplay behavior, state, pure functions, events, and view-model outputs.
- `app-shell-module` composes features and surfaces.
- HTML is produced by features as DSL fragments for named slots.
- Canvas is produced by features as layer view models with `zIndex`.
- Surface adapters render outputs and do not contain gameplay rules.
- Browser adapters convert browser input into events and do not contain gameplay rules.
- Feature dependencies should be explicit.
- Feature data should be signal-based.
- Pure calculations should be pure functions and covered by focused tests.

## World And Components

Use `World` for runtime entity facts that multiple features need:

- built building definition id;
- tile position;
- footprint cells;
- navigation blocker flag;
- owner;
- health.

Components describe facts. They do not decide behavior.
```

- [ ] **Step 3: Verify and commit**

Run: `npm test`

Expected: all specs pass.

Run: `npm run build`

Expected: build succeeds.

```bash
git add AGENT.md src/html-module src/game-module
git commit -m "refactor: remove old module boundaries"
```

## Task 13: Manual Browser Verification

**Files:**

- No planned source edits.

- [ ] **Step 1: Start dev server**

Run: `npm run dev -- --host 127.0.0.1`

Expected: Vite prints a local URL.

- [ ] **Step 2: Verify initial render**

Open the local URL.

Expected:

- Terrain is visible.
- Bottom panel is visible.
- Building buttons are visible in Russian.
- Wheel panning still moves the camera.

- [ ] **Step 3: Verify placement behavior**

Use the app:

- Click `Башня`.
- Move mouse over terrain.
- Preview follows mouse.
- Valid cells use the selected building color with transparency.
- Invalid cells use red.
- Click a valid place.
- Building appears permanently.
- Placement mode exits.
- Click the same button twice.
- Second click cancels placement.
- Press `Escape`.
- Placement cancels.
- Right click.
- Placement cancels.

- [ ] **Step 4: Capture final verification**

Run: `npm test`

Expected: all specs pass.

Run: `npm run build`

Expected: build succeeds.

- [ ] **Step 5: Commit any browser-fix changes**

If manual verification required CSS or behavior fixes, commit them:

```bash
git add src
git commit -m "fix: polish schematic building placement"
```

If no fixes were needed, do not create an empty commit.

## Self-Review Notes

Spec coverage:

- Feature-first architecture is covered by Tasks 2, 3, 7, 11, and 12.
- `Definitions/world.ts`, building footprint, and building color are covered by Task 4.
- Camera feature is covered by Task 5.
- World-generation migration is covered by Task 6.
- Buildings runtime feature is covered by Task 8.
- Build placement rules and UI/canvas outputs are covered by Tasks 9 and 10.
- App-shell composition is covered by Task 11.
- AGENT.md architecture update is covered by Task 12.
- Verification is covered by Tasks 1, 8, 9, 11, 12, and 13.

Type consistency:

- `TilePoint`, `WorldBounds`, and `Point` come from `src/core/geometry`.
- Building runtime components are centralized in `src/features/buildings/components.ts`.
- `CanvasLayerViewModel` comes from `src/app-shell-module/surfaces/canvas/types.ts`.
- HTML slot contributions come from `src/app-shell-module/surfaces/html/types.ts`.

Risk:

- World-generation visible chunk requests are intentionally kept simple in this plan so the architecture migration and build-placement feature remain one coherent implementation. After this plan, chunk requests can be moved from the old model event adapter into a world-generation feature event bridge.
