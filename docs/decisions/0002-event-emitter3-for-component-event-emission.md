---
title: EventEmitter3 for Component Event Emission
type: edr
status: accepted
date: 2026-12-06
tags:
  - event-emission
  - browser-compatibility
  - dependencies
---

# EventEmitter3 for Component Event Emission

## Context

[Component Event Emission](https://github.com/sektek/engineering/blob/main/typescript/decisions/0003-component-event-emission.md) establishes
Node.js-compatible event emission as the mechanism for observing component
activities and outcomes.

Utility Belt components must support event emission in both browser and Node.js
environments without requiring Node.js-specific runtime APIs.

## Decision

Utility Belt components and components implementing or extending its
abstractions that require event emission must use EventEmitter3.

Components must not depend on the native Node.js EventEmitter or introduce
alternative event emitter implementations for component event emission.

EventEmitter3 provides a Node.js-compatible event emission API, but does
not reproduce every behavior of the native Node.js EventEmitter.
Components must not assume unsupported native EventEmitter semantics.

## Rationale

Using EventEmitter3 provides a consistent event emission implementation
across browser and Node.js environments without requiring the native Node.js EventEmitter API at runtime.

Standardizing the implementation avoids unnecessary variation between
components and preserves a consistent consumer-facing API.

## Consequences

- Component event emission remains portable across browser and Node.js
  environments.
- Components share a consistent event emission implementation.
- EventEmitter3 is a dependency of components requiring event emission.
- Native EventEmitter behaviors not supported by EventEmitter3 cannot be
  assumed.
