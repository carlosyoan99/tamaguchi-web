# PHASE 8 — PERFORMANCE, STABILITY AND SIMULATION LABORATORY

Act as a senior performance engineer specializing in real-time simulations, JavaScript runtime optimization, WebGL, computational profiling, and deterministic testing.

Your task is to validate and optimize Tamaguchi Mundo as an integrated simulation.

## 1. Full-system audit

Inspect all implemented systems:

- Simulation engine.
- Neural networks.
- Learning.
- Animal biology.
- Genetics.
- Reproduction.
- Ecosystems.
- Climate.
- Procedural terrain.
- Rendering.
- Persistence.
- User interface.

Identify CPU, GPU, memory, and storage bottlenecks.

## 2. Performance benchmarks

Create reproducible benchmarks for:

- 50 animals.
- 100 animals.
- 200 animals.
- 500 animals.
- 1,000 animals as an experimental stress test.

Measure:

- Simulation tick duration.
- Render FPS.
- Neural inference time.
- Learning update time.
- Spatial query time.
- Memory usage.
- GPU rendering cost.
- Persistence cost.

Record the hardware and browser used.

## 3. Optimization

Evaluate and implement where justified:

- Web Worker distribution.
- Spatial partitioning.
- Typed arrays.
- Object pooling.
- Instanced rendering.
- LOD.
- Reduced update frequencies.
- Cached calculations.
- Incremental persistence.
- Region-based simulation.
- Neural training scheduling.

Avoid optimization that compromises simulation correctness.

## 4. Stability

Test:

- Long-running simulations.
- Save and restore.
- Application restarts.
- Large population changes.
- Animal extinction.
- Resource depletion.
- Neural network stability.
- Memory leaks.
- Worker failures.
- Corrupted or incompatible save data.

## 5. Deterministic simulation

Implement reproducible experiments using controlled random seeds.

Ensure that equivalent simulation inputs produce reproducible outcomes where the architecture permits it.

Document sources of nondeterminism.

## 6. Persistence

Validate complete local persistence.

Store:

- World configuration.
- Regional states.
- Animal identities.
- Genomes.
- Neural weights.
- Relevant memories.
- Population history.
- Simulation time.
- Random generator state.
- Versioned save metadata.

Implement schema migrations and recovery mechanisms.

## 7. Simulation laboratory

Create an interface for monitoring:

- Population by species.
- Births and deaths.
- Resource availability.
- Biome conditions.
- Neural learning statistics.
- Genetic diversity.
- Generational evolution.
- Performance metrics.

Allow the user to accelerate, pause, resume, save, and restore simulations.

## 8. Final validation

Create a comprehensive test suite.

Distinguish between:

- Functional correctness.
- Biological plausibility.
- Statistical stability.
- Performance.
- Visual quality.

Do not claim success based only on FPS or visual appearance.

## Acceptance criteria

The integrated application must run locally, preserve simulation state, demonstrate stable long-term behavior, and meet documented performance targets on the tested hardware.

Provide a final technical report with benchmark results, unresolved limitations, and recommended future improvements.
