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
- Refactored `build-placement` event handling to named actions plus `register-event-actions`.
- Removed direct world bootstrap from `app-shell-module` and switched it to `createWorldGenerationFeature`.
- Moved `build-placement` browser and html event wiring behind feature-level `mount/start/stop` capabilities.
- Unified `mount/start/stop` capability shape across `camera`, `world-generation`, and `build-placement`.
- Added `app-shell-module` teardown so feature `stop` capabilities are used symmetrically and listeners are removed on destroy.

## Next

- Decide whether to push feature composition further toward data-driven aggregation of visual capabilities.
- Review whether any remaining feature should expose additional optional capabilities beyond the current normalized set.

## Rule

- Update this file before each commit so the repository always records current progress and remaining work.
