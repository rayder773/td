# Agent Architecture

## Overview

This architecture describes a modular flow for managing application state, derived data, rendering adapters, events, and side effects.

The key idea is that the application is split into clear layers:

- **Systems** handle business logic and reactions to events.
- **Internal Data** stores the internal mutable state of a module.
- **Model** represents structured domain data derived from internal data.
- **View Model** prepares data for presentation, rendering, adapters, and tests.
- **Adapters** connect the architecture to concrete environments such as HTML, Canvas, browser APIs, or physics engines.
- **Event Orchestrator** receives events and routes them to the appropriate systems.
- **API / Network** represents external asynchronous requests.
- **Tests** can consume the View Model directly.

The architecture is modular. This diagram does not necessarily describe one global application-wide structure. The same structure can exist inside different modules. A module can have its own Internal Data, Model, View Model, Systems, adapters, and event flow. Such a module can later be extracted, embedded into another module, or reused in another context.

## Diagram

```mermaid
flowchart TD
  Systems["Systems"]
  InternalData["Internal Data"]
  Model["Model"]
  ViewModel["View Model"]
  EventOrchestrator["Event Orchestrator"]

  HTMLAdapter["HTML Adapter"]
  CanvasAdapter["Canvas Adapter"]
  PhysicsAdapter["Physics Adapter"]
  BrowserAdapter["Browser Adapter"]

  Tests["Tests"]
  APINetwork["API / Network"]

  Systems --> InternalData
  InternalData --> Model
  Model --> ViewModel

  Model -- "data changed" --> EventOrchestrator
  EventOrchestrator --> Systems

  ViewModel --> HTMLAdapter
  ViewModel --> CanvasAdapter
  ViewModel --> PhysicsAdapter
  ViewModel --> Tests

  BrowserAdapter --> EventOrchestrator
  PhysicsAdapter --> EventOrchestrator

  Systems -. "request" .-> APINetwork
  APINetwork -. "response" .-> Systems

  classDef main fill:#eef6ff,stroke:#1f5fbf,stroke-width:2px,color:#111;
  classDef test fill:#eefbea,stroke:#4b8f3a,stroke-width:2px,color:#111;
  classDef external fill:#ffffff,stroke:#1f5fbf,stroke-width:2px,stroke-dasharray: 6 4,color:#111;

  class Systems,InternalData,Model,ViewModel,EventOrchestrator,HTMLAdapter,CanvasAdapter,PhysicsAdapter,BrowserAdapter main;
  class Tests test;
  class APINetwork external;
```

## Components

### Systems

**Systems** contain the logic that reacts to events and changes application data.

A system can:

- handle events from the Event Orchestrator;
- update Internal Data;
- start asynchronous operations;
- process API responses;
- trigger changes that later propagate through the Model and View Model.

Systems should not be tightly coupled to a specific renderer or platform implementation.

### Internal Data

**Internal Data** is the internal state of a module.

It is not necessarily global application state. Each module may have its own Internal Data.

Internal Data can be updated by Systems after handling events or after receiving results from asynchronous requests.

### Model

**Model** is a structured representation of the current module state.

It is derived from Internal Data and is used as a stable domain-level layer before presentation-specific transformation.

When the Model changes, it can notify the Event Orchestrator using a `data changed` event.

### View Model

**View Model** prepares data for consumers that need a presentation-ready or adapter-ready representation.

The View Model can provide data to:

- HTML Adapter;
- Canvas Adapter;
- Physics Adapter;
- Tests.

Tests can read the View Model directly, without going through the rendering adapters.

### HTML Adapter

**HTML Adapter** receives data from the View Model and renders or updates HTML-based UI.

It should be treated as an output adapter.

### Canvas Adapter

**Canvas Adapter** receives data from the View Model and renders or updates canvas-based UI.

It should be treated as an output adapter.

### Browser Adapter

**Browser Adapter** listens to browser-level events and sends them to the Event Orchestrator.

Examples of browser-level responsibilities may include:

- pointer events;
- keyboard events;
- window events;
- document events;
- title or browser API interactions.

In this structure, Browser Adapter sends events into the Event Orchestrator. It does not receive data from the Event Orchestrator.

### Physics Adapter

**Physics Adapter** has two responsibilities:

1. It receives data from the View Model when the physics layer needs state or configuration.
2. It sends physics-related events back into the Event Orchestrator.

For example, the Physics Adapter may receive object state from the View Model and later emit collision or movement events into the Event Orchestrator.

### Event Orchestrator

**Event Orchestrator** receives events from adapters and model changes, then routes those events to the appropriate Systems.

It receives events from:

- Model;
- Browser Adapter;
- Physics Adapter.

It then triggers Systems.

The Event Orchestrator does not directly update adapters. Adapters are updated through the View Model flow.

### API / Network

**API / Network** represents external asynchronous communication.

A typical flow:

1. A user action produces an event.
2. The Event Orchestrator routes the event to a System.
3. The System starts a request to API / Network.
4. The response returns to the System.
5. The System updates Internal Data.
6. Internal Data flows into Model.
7. Model flows into View Model.
8. View Model updates adapters and tests.

This keeps network side effects inside Systems instead of mixing them with rendering adapters.

### Tests

**Tests** can consume the View Model directly.

This allows testing the module output without depending on a concrete renderer such as HTML or Canvas.

## Data and Event Flow

The architecture separates two main flows.

### Data Flow

Data moves downward:

```text
Systems
  ↓
Internal Data
  ↓
Model
  ↓
View Model
  ↓
Adapters / Tests
```

This is the flow of state and derived state.

### Event Flow

Events move back into the orchestration layer:

```text
Browser Adapter
  ↓
Event Orchestrator
  ↓
Systems
```

```text
Physics Adapter
  ↓
Event Orchestrator
  ↓
Systems
```

Model changes can also notify the Event Orchestrator:

```text
Model
  ↓ data changed
Event Orchestrator
  ↓
Systems
```

## Modularity

This structure is modular by design.

The diagram can describe:

- a whole application;
- a feature module;
- a game module;
- a UI module;
- a canvas module;
- a nested module inside another module.

There is no requirement to have one single global Internal Data object for the entire application.

Each module may own its own data, systems, model, view model, adapters, and event orchestration.

A module can be extracted, embedded into another module, or reused elsewhere as long as its inputs and outputs remain clear.
