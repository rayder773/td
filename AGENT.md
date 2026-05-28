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

## Feature File Roles

- Every feature exports one entry-point from `index.ts`.
- Feature assembly belongs in `index.ts`; event dispatch logic belongs in `register-event-actions.ts`.
- `actions/*` contains named domain operations that mutate state or world data.
- Browser adapters only translate browser input into feature events.
- Prefer `events.register({...})` object maps over inline per-event wiring in feature assembly.
- Update `TODO.md` before each commit.

## World And Components

Use `World` for runtime entity facts that multiple features need:

- built building definition id;
- tile position;
- footprint cells;
- navigation blocker flag;
- owner;
- health.

Components describe facts. They do not decide behavior.
