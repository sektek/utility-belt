---
title: Lifecycle Orchestration
type: adr
status: accepted
date: 2026-12-06
tags:
  - components
  - lifecycle
  - orchestration
---

# Lifecycle Orchestration

## Context

Applications and composite components may depend on multiple components with
independent lifecycle responsibilities.

Managing these responsibilities individually introduces repetitive orchestration
logic and couples consumers to the lifecycle requirements of their dependencies.

## Decision

`ProcessManager` provides centralized lifecycle orchestration for components
implementing `Startable`, `Stoppable`, or `Service`.

ProcessManager must:

- Implement the `Service` contract itself, allowing hierarchical lifecycle
  orchestration.
- Invoke only the lifecycle operations supported by each registered component.
- Delegate lifecycle execution to configurable execution strategies.
- Support independently configurable startup and shutdown ordering.
- Support configurable startup and shutdown timeouts for individual components.
- Support configurable rollback of successfully started components when startup
  fails.
- Preserve the original startup failure when rollback encounters additional
  failures.
- Emit lifecycle events representing its own orchestration outcomes rather
  than forwarding the lifecycle events of registered components.

ProcessManager must satisfy the [component lifecycle requirements](0003-component-lifecycle.md),
including idempotency.

Registered components remain responsible for satisfying their own lifecycle
contracts. ProcessManager must not be a prerequisite for managing an
individual component.

### Ordering and execution

Startup and shutdown must independently support registration order and reverse
registration order, defaulting to registration order.

Startup and shutdown execution strategies must be independently configurable,
defaulting to a shared execution strategy. The shared execution strategy must
default to serial execution.

Ordering determines the sequence of lifecycle operations supplied to the
execution strategy. Actual execution ordering and concurrency are governed by
the selected execution strategy.

### Startup rollback

Startup rollback must be disabled by default.

When startup rollback is enabled, ProcessManager must perform shutdown
operations on successfully started components using the configured shutdown
ordering and execution strategy.

Failures encountered during rollback must be communicated without replacing
the original startup failure.

### Process signals

ProcessManager retains responsibility for initiating shutdown in response to
SIGTERM and SIGINT in environments that support those signals.

Signal handling belongs to the root ProcessManager. Nested ProcessManager
instances must not independently register process signal handlers.

Lifecycle orchestration must remain usable in environments without process
signal support.

## Rationale

Centralizing lifecycle orchestration separates application composition from
lifecycle management.

Implementing the `Service` contract allows ProcessManager instances to be
composed hierarchically without introducing additional orchestration
abstractions.

Independent ordering and execution strategies allow consumers to accommodate
different dependency, ordering, and performance requirements during startup
and shutdown.

Process signal handling provides a centralized mechanism for initiating
graceful shutdown.

## Consequences

- Lifecycle orchestration can be composed hierarchically.
- Components remain independently manageable.
- Startup and shutdown policies can be configured independently.
- ProcessManager owns orchestration policy, not individual component
  lifecycle behavior.
- Consumers are responsible for selecting ordering and execution strategies
  appropriate to their components' dependencies.

## Alternatives considered

**Require components to manage their dependencies directly:** Couples
lifecycle orchestration to individual component implementations.

**Provide fixed ordering and execution strategies:** Prevents consumers from
adapting orchestration to their lifecycle requirements.

**Automatically determine dependency ordering:** Requires ProcessManager to
understand relationships between registered components, introducing additional
complexity and coupling.

## Implementation guidance

A composite component may delegate lifecycle orchestration of its dependencies
to an internal ProcessManager.

An application may register multiple ProcessManager instances with a root
ProcessManager, allowing each subsystem to manage its own dependencies.

A subsystem may configure parallel startup and serial shutdown, allowing
independent components to initialize concurrently while preserving shutdown
ordering requirements.

Independent startup and shutdown ordering and execution strategies are tracked
in [SEK-440](https://linear.app/sektek/issue/SEK-440).
