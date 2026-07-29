# API, Event and Data Contracts

> Version 2 — additive supplement

## Purpose

Define stable seams between presentation, application, domain, infrastructure, workers and analytics. The contract prevents each UI path from inventing its own endpoint, payload or event semantics.

## Application command contract

Every state change is an application command with:

- command name and version
- actor and runtime context
- target entity or creation key
- validated input
- idempotency key where repetition is possible
- expected entity version for concurrency-sensitive edits
- policy version
- structured result
- emitted domain events
- audit classification

Question Flow, Form, compact composers, admin tools and workers invoke the same command for the same business operation.

## Query contract

Queries declare:

- audience and permission scope
- entity or projection version
- cursor format
- sort and filter vocabulary
- included relationships
- stale/fresh semantics
- cache policy
- redaction behavior

Collection sources should return a shared envelope while allowing typed item payloads.

```ts
interface CollectionPage<T> {
  items: T[];
  nextCursor?: string;
  snapshot?: string;
  generatedAt: string;
}
```

## Error contract

Errors use stable machine codes and safe user messages. At minimum:

- validation failed
- unauthenticated
- unauthorized
- not found
- conflict / stale version
- cooldown active
- eligibility failed
- rate limited
- under review
- temporarily unavailable
- dependency failed

Internal risk, moderation and anti-abuse reasoning must not be leaked through public error detail.

## Domain event envelope

```ts
interface DomainEvent<T> {
  eventId: string;
  eventType: string;
  eventVersion: number;
  occurredAt: string;
  actorId?: string;
  entityType: string;
  entityId: string;
  entityVersion: number;
  policyVersion?: string;
  correlationId: string;
  causationId?: string;
  payload: T;
}
```

Consumers must be idempotent. Events are facts, not commands; consumer failure cannot roll back the committed domain mutation.

## Core event families

- campaign created, launched, suspended, resumed, withdrawn
- post published, edited, removed
- media uploaded, processed, failed
- candidate vote accepted, rejected, adjusted
- poll created, published, answered, closed
- election opened, ballot accepted, certified
- party membership requested, approved, ended
- debate challenged, accepted, scheduled, started, completed
- conversation requested, accepted, message created
- report created, moderation action applied

## Projection contracts

River, search, rankings, notifications and analytics are projections. Each stores:

- source event identifier
- projection version
- source entity version
- idempotency marker
- projected timestamp

Projection rebuilds must be deterministic for a fixed policy and projection version.

## File and media references

API payloads reference media entities, never raw local paths. Upload, processing and attachment are separate states. Authorization applies when issuing upload credentials, attaching media, reading media and exporting content.

## Compatibility

- Additive response fields are allowed.
- Removing or reinterpreting fields requires a new contract version.
- Events are versioned independently from entities.
- Old consumers must ignore unknown additive fields.
- Database schema does not define the public API automatically.
