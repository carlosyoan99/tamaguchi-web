# PHASE 1 — SIMULATION ENGINE FOUNDATION

Act as a senior software architect specializing in simulation engines, TypeScript, computational systems, and performance optimization.

Your task is to consolidate and improve the existing Tamaguchi Mundo simulation engine.

## 1. Initial audit

Inspect the existing source code and identify:

- Current simulation architecture.
- Animal entity implementation.
- Biological needs.
- Genetics and reproduction.
- Existing neural networks.
- Decision-making systems.
- Navigation and spatial interactions.
- Simulation timing.
- Web Workers.
- Zustand stores.
- Existing tests.

Create a dependency map and identify architectural problems.

Do not replace existing implementations without first evaluating them.

## 2. Simulation architecture

Implement or improve:

- SimulationEngine.
- SimulationClock.
- SimulationScheduler.
- Animal lifecycle management.
- Entity identification.
- Simulation events.
- SpatialHashGrid.
- Independent simulation ticks.

Simulation logic must be independent of rendering FPS.

Use a fixed simulation timestep where appropriate, with an accumulator and controlled catch-up steps.

## 3. Spatial optimization

Implement a spatial partitioning system to efficiently locate:

- Nearby animals.
- Food sources.
- Water sources.
- Predators.
- Potential mates.
- Social groups.

Avoid comparing every animal against every other animal unnecessarily.

Support efficient updates when animals change position.

## 4. Biological entity contracts

Define consistent TypeScript interfaces for:

- Animal.
- SpeciesDefinition.
- AnimalGenome.
- AnimalNeeds.
- AnimalState.
- AnimalIdentity.
- AnimalLifecycle.
- SimulationEvent.

Keep species-level characteristics separate from individual characteristics.

## 5. Execution architecture

Separate simulation processing from rendering.

Evaluate the existing Web Worker implementation and improve it if necessary.

Avoid transferring complex class instances between workers. Prefer serializable state, typed arrays, and explicit message contracts.

## 6. Performance

Initial target: 50–200 animals.

Measure:

- Simulation tick duration.
- Spatial query cost.
- Memory consumption.
- Entity update cost.
- Event processing cost.

Avoid premature optimization.

## 7. Testing

Implement tests for:

- Entity creation and removal.
- Simulation time progression.
- Spatial queries.
- Animal state updates.
- Reproducibility with a fixed random seed.
- Pause and resume.
- Population changes.
- Worker communication.

## Acceptance criteria

The phase is complete only when:

1. Simulation operates independently of rendering.
2. Animals maintain consistent biological states.
3. Spatial queries work correctly.
4. Simulation can handle 200 animals under a documented test environment.
5. Existing functionality remains operational.
6. No critical TypeScript or runtime errors remain.

## Deliverables

Provide a complete technical report with modified files, new modules, tests, benchmarks, architectural decisions, and remaining limitations.

Do not begin Phase 2 until Phase 1 is validated.
