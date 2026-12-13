# PHASE 6 — 3D WORLD, PROCEDURAL TERRAIN AND ANIMAL MODELS

Act as a senior 3D graphics engineer specializing in Three.js, WebGL, procedural environments, character animation, and rendering optimization.

Develop the 3D visualization system for Tamaguchi Mundo.

## 1. Rendering architecture

Inspect the current Three.js implementation.

Preserve existing functionality and establish clear separation between:

- Simulation state.
- World rendering.
- Animal rendering.
- Terrain rendering.
- Environmental effects.
- Animation.
- Camera management.

Rendering must consume simulation state without modifying biological logic.

## 2. Procedural terrain

Develop a procedural terrain system supporting:

- Mountains.
- Valleys.
- Plains.
- Hills.
- Rivers.
- Lakes.
- Forests.
- Wetlands.
- Caves.
- Biome transitions.

Terrain generation must support reproducible world seeds.

## 3. Dynamic world expansion

Implement a region-based world architecture.

Regions should be created or activated according to simulation requirements.

Support:

- Neighboring region connections.
- Biome transitions.
- Terrain continuity.
- Region streaming.
- Resource distribution.
- Animal navigation between regions.

Do not generate the entire world at maximum detail simultaneously.

## 4. Animal asset pipeline

Use Blender as the primary modeling tool.

Support GLB/GLTF assets.

Implement:

- ModelLoader.
- Species model configuration.
- Skeleton management.
- AnimationMixer.
- AnimationController.
- Material variation.
- Individual appearance parameters.

## 5. Animal animations

Support species-specific animation sets.

Include:

- Idle.
- Walk.
- Run.
- Eat.
- Drink.
- Rest.
- Sleep.
- Attack.
- Flee.
- Social interactions.
- Reproduction.
- Death.

Animation selection must depend on the animal's simulation state.

## 6. Mixed model strategy

Use external and original models.

Prioritize reusable skeletons and compatible animation rigs when appropriate.

Avoid loading duplicate geometry and textures for every individual.

## 7. Individual visual variation

Allow variation in:

- Scale.
- Coloration.
- Fur patterns.
- Body proportions.
- Species-specific features.

Visual differences must derive from individual phenotype data.

## 8. Rendering optimization

Implement:

- LOD.
- Frustum culling.
- Instanced vegetation.
- Material reuse.
- Texture optimization.
- Shadow optimization.
- Asset caching.
- Efficient animation updates.

Use appropriate rendering detail according to distance and importance.

## 9. Testing

Test model loading, animation transitions, region streaming, terrain continuity, visual variation, and rendering performance.

## Acceptance criteria

Animals must visually reflect their species, phenotype, age, and simulation behavior.

The 3D world must respond to the actual ecological state instead of operating as a static background.
