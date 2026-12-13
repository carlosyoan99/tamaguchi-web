# PHASE 5 — CLIMATE, SEASONS AND ENVIRONMENTAL ADAPTATION

Act as an environmental simulation engineer specializing in climate systems, procedural weather, seasonal ecology, and adaptive biological systems.

Develop the dynamic environmental simulation.

## 1. Climate architecture

Implement configurable regional climate systems.

Each region must track:

- Temperature.
- Humidity.
- Precipitation.
- Wind.
- Cloud coverage.
- Solar exposure.
- Soil moisture.
- Water availability.

## 2. Seasonal simulation

Implement four seasons:

- Spring.
- Summer.
- Autumn.
- Winter.

Seasonal transitions must influence environmental variables rather than simply switching visual effects.

## 3. Weather events

Implement configurable events:

- Rain.
- Snow.
- Drought.
- Heatwaves.
- Cold waves.
- Storms.
- Fog.

Events must affect environmental conditions and biological systems.

## 4. Animal adaptation

Animals must respond through:

- Changes in activity.
- Shelter seeking.
- Migration.
- Changes in food preferences.
- Changes in water consumption.
- Changes in energy requirements.
- Seasonal reproduction.
- Behavioral adaptation.

Use species-specific environmental tolerances.

## 5. Long-term adaptation

Integrate environmental pressure with genetics and natural selection.

Animals with inherited characteristics better suited to their environment should have different survival and reproductive probabilities.

Do not modify genetic traits directly just because environmental conditions change.

Environmental adaptation through evolution must occur across generations.

## 6. Regional differences

Different regions must have independent environmental states.

Weather may affect multiple neighboring regions with spatial continuity.

Avoid abrupt and unrealistic environmental transitions.

## 7. Performance

Separate environmental simulation frequency from rendering frequency.

Use regional updates and cached environmental calculations.

## 8. Testing

Test seasonal transitions, weather events, environmental effects, animal responses, migration, and long-term population adaptation.

## Acceptance criteria

Environmental changes must produce observable and biologically coherent responses in animals and ecosystems.

The system must operate independently of visual weather effects.
