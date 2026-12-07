---
title: Component Lifecycle
type: adr
status: accepted
date: 2026-12-06
tags:
  - components
  - lifecycle
---

# Component Lifecycle

## Context

Some components require explicit initialization or resource cleanup. Others
require both, while many require neither.

Consistent lifecycle abstractions allow these responsibilities to be managed
independently of a component's primary behavioral contract.

## Decision

Component lifecycle responsibilities are represented by three behavioral
interfaces:

- `Startable`: supports explicit initialization through `start()`.
- `Stoppable`: supports explicit shutdown through `stop()`.
- `Service`: supports both initialization and shutdown.

Components must implement only the lifecycle interfaces appropriate to their
responsibilities.

Lifecycle operations must communicate their completion or failure to the caller
and emit the corresponding lifecycle event for each attempted transition.

| Event | Condition |
| --- | --- |
| `service:started` | Startup completed successfully. |
| `service:startError` | Startup failed. |
| `service:stopped` | Shutdown completed successfully. |
| `service:stopError` | Shutdown failed. |

Failure events must include the associated error.

Lifecycle operations must adhere to the established
[failure propagation](https://github.com/sektek/engineering/blob/main/decisions/0010-component-failure-propagation.md)
and [component event emission](https://github.com/sektek/engineering/blob/main/typescript/decisions/0003-component-event-emission.md)
engineering decisions and the
[EventEmitter3 decision](0002-event-emitter3-for-component-event-emission.md).

Lifecycle operations must be idempotent. Repeated calls to `start()` on a
started component or `stop()` on a stopped component must not repeat the
corresponding lifecycle transition.

Concurrent invocations of the same lifecycle operation must not initiate
duplicate lifecycle transitions.

Lifecycle events represent transition outcomes, not individual method
invocations. Calls that do not initiate a transition must not emit duplicate
lifecycle events.

Components must satisfy their lifecycle contracts independently of lifecycle
orchestration.

Idempotency does not require components to support restarting after shutdown.
Restartability is a separate capability.

## Rationale

Separating lifecycle responsibilities from primary behavioral contracts allows
components to participate in lifecycle orchestration without introducing
unnecessary dependencies between abstractions.

Consistent lifecycle events allow consumers to observe lifecycle transitions
independently of the caller initiating them.

Component-level idempotency preserves lifecycle guarantees whether components
are managed directly or through an orchestrator.

## Consequences

- Components can participate in lifecycle management independently of their
  primary responsibilities.
- Components requiring only initialization or shutdown need not implement both.
- Lifecycle orchestration can operate against common behavioral interfaces.
- Components without lifecycle responsibilities remain unaffected.
- Components must prevent duplicate lifecycle transitions independently of
  lifecycle orchestration.

## Alternatives considered

**Require a common Service interface for all managed components:** Introduces
unnecessary lifecycle operations for components that require only initialization
or shutdown.

**Manage lifecycle through component-specific methods:** Prevents consistent
lifecycle orchestration without component-specific adapters.

**Delegate idempotency exclusively to lifecycle orchestration:** Leaves
components without consistent lifecycle guarantees when managed directly.

## Implementation guidance

A component that establishes a connection during initialization and releases it
during shutdown should implement `Service`.

A component that requires no explicit initialization but must flush buffered
data during shutdown should implement `Stoppable`.

A component that requires neither should not expose lifecycle operations.

Calling `start()` on an already started component must not repeat
initialization or emit another `service:started` event.
