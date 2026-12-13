# PHASE 2 — INDIVIDUAL ANIMAL INTELLIGENCE

Act as a specialist in artificial intelligence, reinforcement learning, neural networks, evolutionary computation, and biologically inspired autonomous agents.

Develop the individual intelligence system for Tamaguchi Mundo.

## 1. Audit the existing neural network

Inspect the current implementation.

Determine:

- Network architecture.
- Input and output dimensions.
- Activation functions.
- Weight initialization.
- Existing mutation mechanisms.
- Existing inheritance.
- Decision integration.
- Current learning capabilities.

Preserve reusable code.

Do not assume that existing mutation or weight modification constitutes reinforcement learning.

## 2. Individual brain architecture

Each animal must own an independent neural network.

Define:

- Brain architecture.
- Individual weights and biases.
- Neural state.
- Learning parameters.
- Memory.
- Experience history.
- Training statistics.
- Genetic predispositions.

The architecture must support different configurations by species and cognitive complexity.

## 3. Perception system

Implement structured sensory inputs.

Include:

- Nearby animals.
- Species identification.
- Distance and direction.
- Food availability.
- Water availability.
- Environmental conditions.
- Threat detection.
- Social relationships.
- Internal biological needs.
- Previous experiences.

Avoid passing unnecessary raw environmental data to the network.

## 4. Decision system

Implement a hybrid decision architecture.

Combine:

- Neural network predictions.
- Biological priorities.
- Species-specific behavioral constraints.
- Contextual decision-making.
- Individual personality.

The neural network should influence decisions without being able to override critical survival constraints.

Support actions such as:

- Explore.
- Eat.
- Drink.
- Rest.
- Sleep.
- Flee.
- Hunt.
- Socialize.
- Protect offspring.
- Reproduce.
- Migrate.

## 5. Learning system

Implement lightweight reinforcement learning.

Each animal should learn from meaningful experiences.

Include:

- State representation.
- Action evaluation.
- Reward calculation.
- Experience storage.
- Training scheduling.
- Learning rate.
- Discount factor.
- Exploration strategy.
- Training stability.

Use an appropriate algorithm based on the actual network architecture.

Evaluate small-scale approaches such as policy-gradient methods or lightweight actor-critic learning.

Do not introduce a heavyweight ML framework unless justified by profiling and implementation requirements.

## 6. Reward design

Rewards must represent biological and social outcomes.

Examples:

- Successful feeding.
- Successful hydration.
- Avoiding danger.
- Finding shelter.
- Successful hunting.
- Maintaining social relationships.
- Caring for offspring.
- Discovering resources.

Avoid reward exploitation and behaviors that maximize artificial rewards without improving survival or biological outcomes.

## 7. Developmental learning

Adapt learning parameters to life stages.

Juveniles should generally have greater behavioral plasticity than mature individuals.

Include configurable developmental learning curves.

## 8. Performance

Training must not occur on every simulation frame.

Schedule learning updates using meaningful events and computational budgets.

Support deferred updates for distant animals without stopping their learning.

## 9. Testing

Test:

- Independent brains.
- Stable inference.
- Reward processing.
- Learning convergence in controlled scenarios.
- Learning without reward exploitation.
- Memory limits.
- Deterministic experiments.
- CPU and memory consumption.

## Acceptance criteria

Animals must demonstrate measurable behavioral improvement through repeated experiences in controlled scenarios.

Provide before-and-after behavioral metrics, not merely evidence that network weights changed.

Document limitations and avoid claiming biological intelligence or human-level cognition.
