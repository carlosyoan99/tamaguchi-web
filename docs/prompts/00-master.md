# TAMAGUCHI MUNDO — MASTER DEVELOPMENT PROMPT

## Project Vision

Develop Tamaguchi Mundo, a fully local 3D artificial ecosystem simulation.

The simulation must contain autonomous animals with individual biological characteristics, genetics, neural networks, learning capabilities, social interactions, reproduction, inheritance, and environmental adaptation.

The ecosystem must evolve independently without requiring user intervention.

## Existing Project

You are working on an existing codebase.

Before implementing anything:

1. Inspect the entire source code.
2. Identify the existing architecture and dependencies.
3. Locate existing animal, genetics, neural network, simulation, rendering, state management, and persistence systems.
4. Identify reusable implementations.
5. Identify incomplete, duplicated, or problematic systems.
6. Produce an implementation plan based on the actual code.

Never assume that a feature is missing without inspecting the source.

Never rewrite functional systems unnecessarily.

## Technology Stack

Preferred technologies:

- React
- TypeScript
- Three.js
- React Three Fiber when appropriate
- Zustand
- Web Workers
- IndexedDB
- GLTF/GLB
- Blender asset pipeline
- Rapier3D when physics is required
- WebAssembly only when profiling demonstrates a real performance benefit

All simulation logic, neural networks, learning, and persistence must operate locally.

No mandatory backend, cloud processing, external AI API, or external database.

## Architectural Principles

Separate the following systems:

1. Biological simulation.
2. Animal intelligence.
3. Genetics and inheritance.
4. Ecosystem and environmental simulation.
5. Spatial navigation and interactions.
6. 3D rendering.
7. Persistence and save management.
8. User interface and simulation controls.

Rendering must never determine simulation behavior.

Simulation speed must be independent of rendering FPS.

Animals must continue to exist and evolve even when they are outside the camera view.

## Simulation Requirements

- Multiple animal species.
- Individual genetic characteristics.
- Biological sex and age.
- Growth and life stages.
- Dynamic social roles.
- Individual needs and personality.
- Individual neural networks.
- Local learning during life.
- Partial inheritance of neural adaptations.
- Reproduction and mutations.
- Predation and food chains.
- Multiple biomes.
- Dynamic resources.
- Climate and seasonal changes.
- Migration and environmental adaptation.
- Dynamic world expansion.

## Performance Requirements

Initial target population: 50–200 animals.

Use profiling before optimizing.

Prefer spatial partitioning, typed arrays where appropriate, instancing, simulation scheduling, object pooling, and reduced update frequencies for distant populations.

Avoid unnecessary allocations and duplicated calculations.

Do not perform expensive neural network training every frame.

## Development Workflow

For each task:

1. Inspect relevant files.
2. Explain the existing implementation.
3. Identify what must change.
4. Present the proposed architecture.
5. Implement the changes incrementally.
6. Run type checking, linting, and relevant tests.
7. Fix regressions.
8. Document new modules, interfaces, and limitations.

Do not claim that a feature is implemented unless it actually exists and has been verified.

Do not silently remove existing features.

## Deliverables

For every phase provide:

- Technical analysis.
- Files created.
- Files modified.
- Architecture decisions.
- Implementation details.
- Tests executed and results.
- Performance considerations.
- Known limitations.
- Remaining work.
- Acceptance criteria.

Work only on the current phase unless a dependency requires an earlier architectural change.

Do not prematurely implement future phases.

The final goal is a scalable, deterministic where possible, biologically coherent, locally executable 3D ecosystem simulation.
