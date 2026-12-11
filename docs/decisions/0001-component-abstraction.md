---
title: Component Abstraction
type: adr
status: accepted
date: 2026-12-06
tags:
  - components
  - composition
  - performance
---

# Component Abstraction

## Context

Utility Belt provides reusable behavioral abstractions that enable composition
without coupling consumers to specific implementations.

Many behaviors can be implemented equally well as standalone functions or as
methods on objects. Requiring either representation exclusively introduces
unnecessary constraints on consumers and implementers.

Supporting multiple representations, however, can introduce unnecessary
branching when invoking component operations.

## Decision

Utility Belt defines components through behavioral contracts rather than
concrete implementations.

### Behavioral contracts

Where a behavioral contract consists of a single operation, Utility Belt must
provide three corresponding types:

- **Function type:** Defines the operation's signature and serves as the
  authoritative behavioral contract.
- **Behavioral interface:** Exposes the function type as a named operation on
  an object.
- **Component type:** A union accepting either representation.

The behavioral interface must reference the corresponding function type rather
than independently declare the operation's signature.

Consumers requiring a single operation should accept the corresponding
component type rather than requiring a particular representation.

Components with multiple required operations are not required to provide
function equivalents or component union types.

### Component resolution

Consumers must resolve dependencies supplied through component union types into
callable functions during initialization and retain the resolved functions for
subsequent invocation.

When a component is supplied as an object, resolution must bind the operation
to its owning instance.

Consumers must not repeatedly resolve components or perform
representation-dependent branching at invocation time.

## Rationale

Supporting both representations allows consumers to choose implementations
appropriate to their needs without introducing unnecessary classes, wrappers,
or adapters.

Establishing the function type as the authoritative behavioral contract
prevents the supported representations from diverging.

Resolving components during initialization moves representation-dependent
branching and method binding out of the execution path.

This architecture realizes the SEKTEK engineering decisions concerning small
composable components, minimal component interfaces, and independent
replaceability of behavior.

## Consequences

- Functions and objects can be used interchangeably where their behavioral
  contracts permit.
- Consumers remain independent of concrete implementations.
- Each operation has a single authoritative signature.
- Component resolution and method binding occur during initialization.
- Invocation does not require representation-dependent branching.
- Consumers retain the resolved function rather than the original component
  representation for invocation.

## Alternatives considered

**Require object implementations:** Introduces unnecessary wrappers around
standalone functions.

**Require function implementations:** Requires consumers to adapt object
methods and manage method binding themselves.

**Resolve components at invocation time:** Introduces repeated
representation-dependent branching and potentially repeated method binding
without providing additional flexibility for dependencies established during
initialization.

## Implementation guidance

A Provider illustrates the relationship between the three types:

```typescript
type ProviderFn<R, T = void> =
  (arg: T) => R | Promise<R>;

interface Provider<R, T = void> {
  get: ProviderFn<R, T>;
}

type ProviderComponent<R, T = void> =
  ProviderFn<R, T> | Provider<R, T>;
```

Consumers use `getComponent` to resolve the supplied representation during
initialization:

```typescript
interface ConsumerOptions {
  provider: ProviderComponent<string>;
}

class Consumer {
  private readonly getValue: ProviderFn<string>;

  constructor(opts: ConsumerOptions) {
    this.getValue = getComponent(opts.provider, 'get');
  }

  async execute() {
    return await this.getValue();
  }
}
```

The consumer invokes the resolved function without knowledge of the original
component representation.
