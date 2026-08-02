# Lean Frontend Architecture

> Version 2 — additive, overwrite-safe revision

## Objective

Support the full product with a small number of durable frontend architectures. Product breadth is expressed through domain configuration, presentation capabilities and named compositions, not route-specific pages or copied components.

## Extensible surface system

A surface is a reusable interaction shell with its own behavioral contract. It may be full-page, embedded, modal, overlay, or composed into a larger workspace. The vocabulary is intentionally extensible: a new surface requires a distinct reusable contract, not a route or a fixed numeric slot.

### Collection

Renders ordered or grouped records from a source.

Variants:

- directory
- feed
- River
- search
- picker
- notification list
- moderation queue
- ranking
- transcript
- overlay
- admin table

Owns pagination, filtering, sorting, live insertion, empty/error states, item lifecycle and scroll restoration. River-specific projection and ranking logic remain in a River adapter, not in Collection core.

### Record

Renders one entity or aggregate.

Variants:

- public
- owner
- member
- moderator
- scheduled
- archived
- summary
- overlay

Owns section composition, actions, field presentation and entity state display.

### Form

Creates or edits structured data with several fields visible.

Modes:

- create
- edit
- compact composer
- inline edit
- grouped settings
- admin
- overlay

Create and edit are modes, not separate implementations.

### Flow

Runs a guided sequence of steps, usually one primary answer or task at a time.

Modes:

- finite
- branching
- resumable
- continuous single-user

Used for onboarding, launch, poll taking, poll creation, party creation, debate scheduling, challenges, reports and advisor prompts.

### Session

Runs a stateful, time-aware interaction among concurrent participants.

Used for direct messaging and live debate. Owns lifecycle integration, real-time state consumption and participant-aware composition. Chat is a capability used by Session, not its own surface.

### Capture

Owns device media acquisition: permissions, camera, microphone, recording, playback, trimming, upload and recovery.

### Vote/Response Overlay

Owns a focused lightweight response and its confirmation, submission, error, permission, and completion behavior. It is appropriate for a simple single-choice ballot or similarly bounded response; multi-step or branching participation remains a Flow.

## Named compositions

Compositions are product experiences assembled from surfaces and capabilities. The list is open-ended.

Examples:

- candidate-headquarters
- river
- messaging-inbox
- messaging-session
- debate-session
- campaign-home
- poll-participation
- party-election
- moderation-queue
- notifications
- admin-dashboard
- authentication
- river-worker-monitoring

A route may deserve a product name without becoming a new generic surface.

## Shared navigation context

The application shell owns site-wide breadcrumbs. A metadata-only route manifest provides stable `RouteId`, `SectionId`, canonical patterns, access baselines, and static breadcrumb ancestry; compositions contribute loaded names and intermediate context through `usePageBreadcrumbs`. Directories register active categories or filters; Records register their parent collection, category where applicable, and immutable item label; nested Forms and Flows append their action such as Manage, Vote, or My response. Compatibility aliases are kept in a separate redirect registry and never participate in navigation, breadcrumbs, or canonical link generation.

Category discovery uses durable routes rather than scroll targets or opaque query-only navigation when a category has an independently useful Collection. For example, election categories resolve at `/elections/categories/:categorySlug`, and election Records link their category crumb back to that Collection.

Public link generation uses `routePath(RouteId, params)` rather than route literals. The canonical Vote resources are `/vote`, `/elections`, `/community-votes`, `/polls`, and `/results`; internal `/contests/*` terminology remains an API and persistence concern only.

Global navigation is organized around five stable user goals rather than entity types: Home, Discover, Vote, Inbox, and Me. Stories are a Home feed format; candidates, parties, and debates live under Discover; presidential voting, elections, polls, and results live under Vote. Entity types remain separate Collections and Records beneath those parents. Desktop exposes creation as a secondary menu, while mobile reserves the bottom bar for the same five goals. Section navigation and breadcrumbs carry the hierarchy below the global level.

## Folder structure

```text
src/
├─ app/
│  ├─ bootstrap/
│  ├─ providers/
│  ├─ routing/
│  └─ shell/
├─ domain/
│  ├─ entities/
│  ├─ capabilities/
│  └─ registry/
├─ application/
│  ├─ commands/
│  ├─ queries/
│  ├─ drafts/
│  ├─ permissions/
│  ├─ realtime/
│  └─ state/
├─ infrastructure/
│  ├─ api/
│  ├─ media/
│  ├─ realtime/
│  ├─ storage/
│  └─ analytics/
└─ presentation/
   ├─ surfaces/
   │  ├─ collection/
   │  ├─ record/
   │  ├─ form/
   │  ├─ flow/
   │  ├─ session/
   │  └─ capture/
   ├─ entity-configs/
   ├─ capabilities/
   ├─ compositions/
   └─ ui/
```

## Domain entity module

Example:

```text
domain/entities/candidate/
├─ candidate.model.ts
├─ candidate.schema.ts
├─ candidate.commands.ts
├─ candidate.permissions.ts
├─ candidate.events.ts
└─ candidate.lifecycle.ts
```

The domain module owns meaning, invariants, lifecycle, authorization rules and events. It does not own visual layout.

## Presentation entity configuration

Example:

```text
presentation/entity-configs/candidate/
├─ candidate.collection.ts
├─ candidate.record.ts
├─ candidate.form.ts
├─ candidate.flow.ts
└─ candidate.actions.ts
```

Configuration owns fields, sections, card policy, action placement and presentation variants. Avoid one monolithic `candidate.config.ts`.

## Capability pairing

When business logic and UI both exist, align namespaces:

```text
domain/capabilities/voting/
presentation/capabilities/voting/
```

Examples:

- voting
- polling
- commenting
- moderation
- membership
- ranking
- publishing
- scheduling

Presentation-only mechanics may have no domain twin:

- share
- entity-picker
- overlay
- countdown
- presence display
- async-state

## Chat and messaging classification

Live Chat is a presentation capability. It owns message rendering, composer interaction, optimistic sending, typing indicators, reply/mention UI, delivery state and pagination.

Session configuration owns participant eligibility, event lifecycle, presence policy, shared timing, moderation policy and archive behavior.

## Archived debate transcript

The transcript is one Collection implementation. Archived Debate Record embeds that Collection as a section beside results, highlights, media and comments.

## Dependency rules

Allowed imports:

```text
presentation -> application
presentation -> domain
application -> domain
infrastructure -> application ports
infrastructure -> domain transport types when required
domain -> domain only
```

Enforce:

- `domain/` never imports application, infrastructure or presentation.
- `application/` never imports presentation.
- `presentation/surfaces/` never imports entity configs.
- `presentation/entity-configs/` may import surface config types, not surface implementations.
- routes and compositions select config and pass it to surfaces.
- UI primitives never import domain entities or application services.
- surfaces receive all entity-specific behavior through typed props or registries at composition boundaries.

Correct:

```tsx
<CollectionSurface config={candidateCollectionConfig} />
```

Prohibited inside `CollectionSurface`:

```ts
import { candidateCollectionConfig } from '../../entity-configs/candidate';
```

Use linted import boundaries.

## Real-time split

`infrastructure/realtime` owns:

- WebSocket or SSE connection
- authentication
- heartbeat
- backoff and reconnect
- raw framing
- transport subscriptions

`application/realtime` owns:

- typed event subscriptions
- cache integration
- presence state
- optimistic reconciliation
- event deduplication
- hooks and stores consumed by presentation

Surfaces never call raw transport code.

## Permissions split

Domain permissions define rules, such as “owner may edit” or “suspended candidate cannot receive votes.”

Application permissions resolve those rules against current user, roles, memberships, ownership, flags and server grants.

Presentation consumes resolved capabilities such as `canVote`, `canEdit`, or `canSuspend`; it does not reproduce policy.

## Shared mutation rule

Flow, Form, compact Form, inline edit, imports, admin tools and workers are alternate frontends to the same application commands.

They share:

- schema
- validation
- authorization
- idempotency
- events
- moderation behavior
- audit behavior

No surface-specific create endpoint is allowed for the same domain operation.

## Minimum component philosophy

Prefer a small set of substantial, well-bounded components over many route-specific wrappers.

Likely generic surface roots:

- `CollectionSurface`
- `RecordSurface`
- `FormSurface`
- `FlowSurface`
- `SessionSurface`
- `CaptureSurface`
- `VoteResponseOverlay`

Supporting application capabilities should be organized by behavior rather than in a flat components folder.

## Review gate for new UI

Before adding a component or surface, answer:

1. Can an existing surface express this through configuration?
2. Is this a domain capability, presentation capability, composition, or UI primitive?
3. Does it introduce a new state machine or only new content?
4. Will another route need the same behavior?
5. Does it duplicate authorization, validation, loading, draft, or real-time handling?

A new surface requires architecture review demonstrating a distinct reusable behavioral contract. A new route, entity, or visual arrangement alone is not sufficient.

## Configuration boundaries

Configuration is split by concern; no single entity configuration object may own all presentation behavior.

Recommended boundaries:

- collection configuration: sources, item renderer mapping, sorting, filtering and pagination
- record configuration: sections, fields, actions and embedded collections
- form configuration: fields, grouping, validation presentation and save behavior
- flow configuration: ordered or conditional steps, completion policy and resume behavior
- session configuration: participant roles, lifecycle, capabilities and state transitions
- capture configuration: media constraints, duration, processing and attachment target

Configurations contain declarative presentation policy. Business invariants remain in domain code; query orchestration remains in application code; transport details remain in infrastructure.

## Component ownership test

Before adding a React component, classify it:

1. **Surface internal** — generic layout or lifecycle used only by one surface architecture.
2. **Presentation capability** — reusable product interaction such as voting, messaging, commenting or moderation.
3. **Composition component** — intentional assembly unique to a named product experience, without duplicating capability logic.
4. **UI primitive** — domain-ignorant control or visual building block.

A component that does not fit one category usually contains mixed responsibilities and must be split or moved.

## Architectural conformance tests

Automated checks should verify:

- domain imports nothing outside domain
- UI primitives import no domain or application modules
- generic surfaces import no entity configurations or route modules
- compositions may import configurations and surfaces
- presentation capabilities call application ports, not infrastructure clients
- all mutations pass through application commands
- raw WebSocket, storage, camera and API clients remain in infrastructure adapters
- no route-specific CSS token values bypass the design system
