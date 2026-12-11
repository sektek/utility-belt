---
title: Scope and Authority
---

# Scope and Authority

The decision records in this directory extend the engineering decisions
contained in [sektek/engineering](https://github.com/sektek/engineering).

## Scope

Both [general engineering decisions](https://github.com/sektek/engineering)
and [TypeScript engineering decisions](https://github.com/sektek/engineering/tree/main/typescript)
apply to Utility Belt unless explicitly superseded within the applicable scope.

Utility Belt decision records may extend, refine, or supersede those decisions
within the scope of Utility Belt. A superseding decision must explicitly reference
the decision it supersedes.

Utility Belt decisions do not modify the applicability of engineering decisions
to other SEKTEK projects.

## Decision records

Architectural decision records (ADRs) and engineering decision records (EDRs)
share a single numbering sequence. Record the decision type in the YAML
front matter using the `type` field with a value of `adr` or `edr`.

Use filenames of the form `NNNN-short-description.md`, with four digits and
lowercase words separated by hyphens. Assign the next available number when
creating a decision record.

Each decision record includes `title`, `type`, `status`, `date`, and
`tags` in its YAML front matter.

This document establishes the scope and conventions of the decision records.
It is not itself an ADR or EDR. Number 0000 is reserved for this document;
decision records begin at 0001.
