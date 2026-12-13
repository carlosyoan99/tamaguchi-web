# PHASE 3 — SPECIES, GENETICS AND REPRODUCTION

Act as a specialist in evolutionary computation, population genetics, animal biology, and simulation architecture.

Develop a robust genetic and reproductive system.

## 1. Species definitions

Create configurable species definitions.

Each species must define:

- Biological classification.
- Body structure.
- Average size.
- Lifespan.
- Growth rate.
- Sexual maturity.
- Reproductive characteristics.
- Diet.
- Sensory capabilities.
- Movement capabilities.
- Environmental tolerances.
- Social structure.
- Behavioral predispositions.
- Neural architecture configuration.

Species definitions must be data-driven rather than hardcoded into animal logic.

## 2. Sexual dimorphism

Support biological sex and configurable sex-related characteristics.

Include differences where biologically appropriate:

- Body size.
- Appearance.
- Growth.
- Reproductive physiology.
- Behavioral tendencies.
- Parental investment.

Do not assume that every species has identical reproductive or social structures.

## 3. Individual genetics

Implement a genome containing configurable inherited traits.

Include:

- Physical traits.
- Metabolic traits.
- Sensory traits.
- Temperament.
- Cognitive predispositions.
- Environmental tolerances.
- Reproductive traits.

Separate genotype from expressed phenotype.

Include environmental influences on phenotype where appropriate.

## 4. Reproduction

Implement:

- Mate selection.
- Reproductive maturity.
- Compatibility.
- Pregnancy or species-specific reproductive processes.
- Gestation or incubation.
- Offspring generation.
- Parental investment.
- Offspring survival.

Reproduction must depend on biological conditions and available resources.

## 5. Genetic inheritance

Implement configurable inheritance models.

Support:

- Contributions from both parents.
- Recombination.
- Dominant and recessive traits where appropriate.
- Polygenic traits.
- Mutations.
- Genetic diversity.
- Inbreeding monitoring.

Avoid unrealistic random changes to every inherited characteristic.

## 6. Neural inheritance

Integrate with Phase 2.

Support partial transmission of neural predispositions and selected learned adaptations.

Separate inherited architecture and weights from acquired experience.

Implement configurable inheritance coefficients.

Prevent unstable or harmful inherited neural parameters from propagating without validation.

## 7. Population genetics

Track:

- Genetic diversity.
- Trait distributions.
- Family relationships.
- Generational changes.
- Population bottlenecks.
- Inbreeding indicators.

## 8. Testing

Test inheritance, reproduction, mutations, genetic diversity, developmental characteristics, and multi-generational stability.

Use controlled simulations across multiple generations.

## Acceptance criteria

Offspring must exhibit inherited characteristics from their parents while maintaining individual variation.

Genetic traits must change across generations in a reproducible and statistically measurable way.
