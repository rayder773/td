# Feature Architecture And World Bounds Design

## Context

The recent building-placement work exposed two architectural problems:

1. `app-shell-module` knows too much about feature internals and manually wires adapters, startup behavior, and world bootstrapping.
2. Event-driven feature logic is registered inline, which makes intent and file responsibilities harder to read.

There are also two gameplay bugs:

1. Configurable map size can end up smaller than the viewport.
2. Camera panning can move beyond world bounds and reveal empty space.

## Goals

- Normalize feature structure around a single feature entry-point.
- Keep feature capabilities optional instead of forcing one rigid interface.
- Move event logic from inline callbacks to named domain actions.
- Encapsulate world seed generation, initial chunk generation, and world-store bootstrapping inside the world feature.
- Enforce minimum world size based on viewport plus configurable pixel gap on each side.
- Clamp camera movement to actual world bounds.
- Document allowed file roles in `AGENT.md`.
- Add a persistent TODO document describing completed work and remaining work, and require updating it before commits.

## Selected Approach

Use a normalized feature pattern for the affected modules (`camera`, `world-generation`, `build-placement`) without attempting a full project-wide rewrite.

This keeps the refactor focused on current pain points while establishing a concrete template for future features.

## Feature Contract

Each feature exports one public constructor:

- `createXFeature(dependencies)`

Each feature returns a capability object. Capabilities are optional unless that feature needs them:

- `model?`
- `canvasLayers?`
- `htmlSlots?`
- `mount?(target)`
- `start?()`
- `stop?()`

`app-shell-module` should only:

- create features;
- compose surface view models from available feature capabilities;
- call available lifecycle methods.

It should not know about internal browser adapters, event registration internals, seed generation, chunk requests, or direct feature store mutations.

## Event And Action Flow

Feature event flow becomes:

`input adapter -> events.dispatch -> registerEventActions(...) -> action -> state/model/world`

Rules:

- `events.register(...)` accepts an object map instead of one call per event.
- Inline callbacks are not passed into `register`.
- Domain behavior lives in named action functions.
- Event registration files only map event names to actions.

For example, `buildPlacement.placeRequested` should map to an action like `placeBuilding`, not to an inline closure.

## File Responsibilities

Feature folders should use explicit file names that describe role. Not every feature needs every file.

- `index.ts`: assemble the feature and export the public API.
- `events.ts`: event payload types for the feature.
- `actions/*.ts`: domain operations with explicit intent names.
- `register-event-actions.ts`: connect event names to action functions.
- `browser-adapter.ts`: browser input/output bridge only.
- `state.ts`: mutable state holder.
- `model.ts`: readonly derived model.
- `canvas-view-model.ts`: projection for canvas rendering.
- `html-view-model.ts`: projection for HTML rendering.
- `commands.ts`: use only for a reusable domain command that is intentionally shared as a standalone operation; otherwise prefer a specifically named action.

`AGENT.md` should document these roles and the rule that features expose one entry-point and optional capabilities.

## World Generation Refactor

`world-generation` should absorb startup world bootstrapping:

- default seed generation when no seed is provided;
- optional external seed override;
- initial chunk request creation;
- chunk generation;
- storing generated chunks.

The shell should not call `WorldGenerator.generateChunks(...)` or `GeneratedWorldStore.addChunks(...)` directly.

## World Size Normalization

World size should be normalized from:

- requested map size in tiles;
- current viewport size in pixels;
- configurable `gap` in pixels on each side.

Rule:

- minimum world pixel width = `viewportWidth + gap * 2`
- minimum world pixel height = `viewportHeight + gap * 2`

Those pixel minimums should be converted to tile counts using upward rounding so that world bounds always cover the viewport plus the requested gap.

The normalized bounds become the source of truth for the rest of the app.

## Camera Bounds

Camera panning should be clamped against normalized world bounds:

- `maxX = max(0, worldPixelWidth - viewportWidth)`
- `maxY = max(0, worldPixelHeight - viewportHeight)`
- `x` is clamped to `[0, maxX]`
- `y` is clamped to `[0, maxY]`

This clamp should run even if upstream world sizing is correct, so the camera remains safe under resize or future integration changes.

## Testing

Add focused tests for:

- object-style event registration;
- build-placement event-to-action wiring behavior;
- world size normalization against viewport and gap;
- camera clamping to world bounds;
- world feature bootstrapping defaults where risk is concentrated.

Type tests should continue covering app-shell wiring at the integration seam.

## Documentation

Add a repository TODO document that records:

- what is already done;
- what changed in the current refactor;
- what remains next.

`AGENT.md` should point to that TODO document and require updating it before each commit so the next agent has current context.
