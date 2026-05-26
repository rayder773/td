# Tower Defence Feature Architecture Design

Date: 2026-05-26

## Purpose

This project is a modernized tower defence game. The game has a finite generated map, randomized starting positions for the player base and monster portals, fog of war, buildings that reveal territory, monsters with navigation around obstacles, and win/loss conditions based on survival time or main building destruction.

This design defines the project architecture and the first gameplay feature to implement: selecting a building from UI, previewing its placement on the map, validating the footprint, and creating the building.

## Architecture Direction

The project will use a feature-first hybrid architecture.

The project will not use full ECS as the main architecture. `World` and components remain as runtime storage for facts about entities, not as the organizing principle for all behavior.

Feature folders own gameplay behavior. Shared infrastructure remains in `core`. Static game rules remain in `Definitions`.

## Target Structure

```text
src/
  app-shell-module/
    index.ts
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

The current `html-module` and `game-module` should stop being business boundaries. HTML and canvas become output surfaces. Gameplay logic moves into feature modules.

## Core Rules

- `Definitions` stores static rules and data: terrain, biomes, players, buildings, world defaults, and similar configuration.
- `core` stores reusable infrastructure only. It must not know about buildings, monsters, terrain rules, or gameplay features.
- `features/*` stores gameplay behavior. A feature owns its state, events, pure logic, model/view-model output, and any UI fragments it contributes.
- `app-shell-module` composes the application. It creates shared infrastructure, wires features together, and mounts output surfaces.
- Browser adapters convert browser input into events. They do not own gameplay rules.
- Surface adapters render output. They do not know business rules.

## World And Components

`World` is a runtime entity database. It stores facts that multiple features may need to query.

Examples:

```text
building: { definitionId: 'tower' }
tilePosition: { x: 10, y: 15 }
footprint: { cells: [...] }
blocksNavigation: true
owner: { playerId: 'player' }
health: { current: 100, max: 100 }
```

Components describe facts. They do not decide behavior.

Feature code decides behavior by reading models and applying changes to state or `World`.

## Signals

Feature data should be built on signals. Derived data should be expressed through computed signals where practical.

Models and view models should be read-only signals for consumers.

Pure calculations should remain pure functions so they can be tested without DOM, canvas, or browser APIs.

## Feature Outputs

Features may contribute HTML and canvas output.

HTML output:

- Features return HTML DSL fragments.
- Each fragment targets a named slot such as `bottomPanel`, `hud`, or `leftPanel`.
- App shell owns the layout and inserts feature fragments into slots.
- Features do not directly mutate DOM.

Canvas output:

- Features return canvas layer view models.
- Layers have `zIndex`.
- App shell merges layers.
- Canvas surface renders the merged layers.
- Features do not draw directly into `CanvasRenderingContext2D`.

## Feature Dependencies

Features should receive dependencies explicitly.

Example:

```ts
createBuildPlacementFeature({
  camera,
  terrain,
  buildings,
  rootEvents,
})
```

This keeps features testable and makes dependencies visible. A larger `GameContext` can be introduced later if explicit parameters become too noisy.

## Event Architecture

There is a root event orchestrator for the application.

Large features may also have local event orchestrators. Local orchestrators are useful for isolated tests and standalone feature execution.

Features expose an explicit event bridge or registration function to connect to the root orchestrator. App code should avoid one-off manual event forwarding.

Event naming:

- Feature interaction events use feature namespaces, such as `buildPlacement.pointerMoved`.
- Domain fact events may use domain namespaces later, such as `building.created`, `monster.spawned`, or `wave.started`.

The first implementation should include a small helper for connecting feature events instead of repeating `register -> dispatch` glue.

## World Bounds

The map is finite.

Coordinates:

- Tile coordinate `(0, 0)` is the top-left tile.
- `x` grows to the right.
- `y` grows downward.
- Valid tiles satisfy `0 <= x < widthTiles` and `0 <= y < heightTiles`.

World size:

- `Definitions/world.ts` stores default map size.
- Game creation can receive a world config override before start.
- Once a game starts, map size is immutable for that run.
- World-generation exposes bounds through its model.
- Validation reads bounds from world-generation model, not directly from `Definitions`.

## Feature: Buildings

The `buildings` feature owns runtime built buildings.

Responsibilities:

- Define game building components for `World`.
- Create building entities after a valid build request.
- Track occupied cells through World queries or derived signals.
- Provide a canvas layer for already built buildings.
- Keep future building facts close together: health, owner, upgrades, repair state, and navigation blocking.

The `buildings` feature does not own placement preview or placement mode.

## Feature: Build Placement

The `build-placement` feature owns choosing and placing buildings.

Responsibilities:

- Render the building catalog into an HTML slot, initially `bottomPanel`.
- Track selected building definition.
- Enter placement mode when a building is selected.
- Cancel placement mode on `Escape`, right click, or repeated click on the selected building.
- Switch selected building if another building is clicked while placement mode is active.
- Track pointer screen position.
- Convert pointer position to world position through the camera dependency.
- Move preview freely with the mouse.
- Snap actual placement to the nearest tile.
- Treat the pointer as the center of the building footprint.
- Validate footprint against world bounds, generated terrain, buildable terrain, and occupied cells.
- Keep placement mode active after invalid placement attempts.
- On valid placement, call the `buildings` command to create the building, then exit placement mode.

## Building Definitions

`BuildingDefinition` should include footprint and color.

```ts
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
```

The footprint is relative to an anchor tile. The pointer selects the center tile, and build-placement calculates the anchor tile so the footprint is centered around the pointer.

For even-sized footprints, anchor calculation should be stable and biased left/up by using `Math.floor(size / 2)`.

If a terrain type is listed in `buildableTerrain`, the building can be built on that terrain.

## Placement Validation

Validation returns per-cell results, not only a boolean.

```ts
type PlacementCellPreview = {
  tileX: number
  tileY: number
  isValid: boolean
  reason?: 'terrain' | 'occupied' | 'outside-world' | 'missing-terrain'
}
```

Invalid if:

- A footprint cell is outside world bounds.
- A footprint cell does not have generated/available terrain data.
- A footprint cell terrain is not listed in `buildableTerrain`.
- A footprint cell is already occupied by a built building.

World-generation should not generate new chunks as a side effect of placement validation.

## Canvas Rendering

Schematic rendering is enough for now. No assets are needed.

Rendering rules:

- Terrain layer comes from world-generation.
- Built buildings layer comes from buildings.
- Placement preview layer comes from build-placement.
- Built buildings use `BuildingDefinition.color`.
- Valid preview cells use the selected building color with transparency.
- Invalid preview cells use an error color for the conflicting cells.

## HTML Rendering

The building list belongs to build-placement, not to a separate HTML module.

Build-placement contributes HTML DSL nodes to `bottomPanel`.

The HTML DSL should remain a testable view-model contract. The surface adapter reconciles it into DOM.

## First Implementation Scope

The first implementation should:

- Move DSL infrastructure from `html-module/dsl` into `core/html-dsl`.
- Move the canvas adapter concept into `app-shell-module/surfaces/canvas`.
- Move world generation into `features/world-generation`.
- Introduce `features/camera`.
- Introduce `features/buildings`.
- Introduce `features/build-placement`.
- Update `AGENT.md` to describe the new architecture.
- Implement schematic building placement end to end.
- Keep the app buildable with `npm run build`.

The first implementation should not add monsters, fog of war, navigation, base spawning, portals, combat, resources, or win/loss timers.

## Testing Strategy

Tests should focus on pure rules first:

- Footprint centering and anchor calculation.
- Placement validation by terrain.
- Placement validation by occupied cells.
- Placement validation by world bounds.
- Building creation command writes expected components.
- Build-placement view models produce expected HTML slots and canvas preview cells.

Adapter tests can be lighter unless the rendering contract changes significantly.

## Open Decisions For Later

- Monster navigation implementation.
- Fog of war data model.
- Base and portal spawn rules.
- Resource costs and build time.
- Building upgrades and repair.
- Exact UI layout beyond the initial bottom building panel.
