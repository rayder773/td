# TODO

## Done

- Reviewed current `app-shell-module`, `camera`, `world-generation`, and `build-placement` architecture after the recent building-placement changes.
- Identified the main refactor targets:
  - feature entry-point normalization;
  - object-style event registration;
  - moving event logic into named domain actions;
  - encapsulating world bootstrap inside the world feature;
  - world-size normalization and camera bounds clamping.
- Wrote the current design spec in `docs/superpowers/specs/2026-05-27-feature-architecture-and-world-bounds-design.md`.
- Moved world bootstrap and world-size normalization into `world-generation`, with coverage for bounds normalization and bootstrap chunk storage.

## Next

- Refactor `EventOrchestrator` to support object-style registration.
- Refactor `camera` and `build-placement` to the normalized feature pattern.
- Fix camera clamping to map bounds.
- Update `AGENT.md` with feature file-role rules and TODO maintenance rule.

## Rule

- Update this file before each commit so the repository always records current progress and remaining work.
