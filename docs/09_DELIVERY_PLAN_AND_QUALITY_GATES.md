# Delivery Plan and Quality Gates

> Version 2 — additive, overwrite-safe revision

## Delivery strategy

Build vertical slices through reusable surfaces rather than completing all backend entities first or designing all routes separately.

## Phase 0 - Foundations

Deliver:

- domain and application boundaries
- entity and capability registries
- authentication
- shared permissions resolution
- shared mutation and event pattern
- draft contract
- real-time transport skeleton
- design tokens and UI primitives
- six surface shells with standard async states
- import-boundary lint rules

Exit criteria:

- one sample entity renders through Collection, Record and Form
- one Flow persists and resumes
- one Session connects, reconnects and orders messages
- one Capture flow handles permission denial and upload retry
- no entity config imported by generic surfaces

## Phase 1 - Candidate core

Deliver:

- onboarding Flow
- campaign launch
- Candidate entity and lifecycle
- candidate headquarters first production composition
- compact post composer
- media Capture for thirty-second introduction
- Candidate directory
- campaign owner mode

Exit criteria:

- a new member can sign in, complete onboarding, record video, launch and share headquarters
- suspended campaign disables voting and shows correct state
- headquarters passes mobile, desktop and accessibility review

## Phase 2 - River and content

Deliver:

- domain outbox
- RiverItem projection and worker
- River Collection adapter
- posts, media and topics
- inline comments, one-touch responses, share and report
- search indexing basics
- notifications basics

Exit criteria:

- River reads only projection data plus bounded referenced hydration
- worker is idempotent, observable and rebuildable
- moderation and deletion propagate correctly
- live insertion preserves scroll and deduplicates

## Phase 3 - Voting and rankings

Deliver:

- CandidateVote
- cooldown and eligibility
- shared trust decision service
- day, month, year and all-time ranking Collections
- historical snapshots
- methodology pages or panels

Exit criteria:

- concurrency tests prove no duplicate acceptance inside cooldown
- suspended campaigns cannot receive votes
- next eligibility is consistent across devices
- fraud adjustment is auditable and snapshot-safe

## Phase 4 - Polling

Deliver:

- Question bank
- Poll and version-pinned PollQuestion
- dedicated poll Flow
- inline Vote/Response Control
- poll creation Flow
- admin Form
- public candidate polling record

Exit criteria:

- dedicated and inline answers use identical validation and mutations
- question edits do not alter historical poll wording
- resume and partial-completion rules work
- result visibility and anonymity are enforced server-side

## Phase 5 - Parties and party elections

Deliver:

- Party, membership and roles
- party pages and internal views
- party creation Flow
- party polls
- leadership elections and Results composition
- affiliation history on candidate headquarters

Exit criteria:

- membership and internal content permissions are tested
- election eligibility is frozen according to policy
- leader assignment is atomic and audited

## Phase 6 - Messaging and debates

Deliver:

- conversation inbox Collection
- direct messaging Session
- chat capability
- debate challenges
- group participant state
- scheduling Flow
- scheduled, live and archived Debate compositions
- transcript Collection
- presence, timers and moderation controls

Exit criteria:

- messaging and debate reuse transport and chat components
- reconnect preserves order and avoids duplicates
- server-authoritative debate transitions withstand client clock drift
- group withdrawals and quorum rules are tested
- archived transcript is durable and paginated

## Phase 7 - Administration and operations

Deliver:

- moderation queue
- admin dashboard
- reports and appeals
- River worker monitoring
- trust review tooling
- audit exploration

Exit criteria:

- admin uses shared surfaces, not bespoke CRUD
- every consequential action records actor, reason and timestamp
- operations can trace River item to source event

## Engineering quality gates

### Architecture

- New surfaces require architecture review and a distinct reusable behavioral contract.
- No route-specific duplicate state machine.
- No presentation import into domain or application.
- Generic surfaces do not import entity configs.
- Shared mutations used by all creation paths.

### Testing

Required layers:

- domain invariant tests
- application command and permission tests
- database concurrency and idempotency tests
- worker projection tests
- real-time reconnect/order tests
- surface contract tests
- composition integration tests
- accessibility tests
- end-to-end critical journeys

Critical end-to-end journeys:

1. sign in -> onboarding -> video -> launch campaign
2. River -> candidate headquarters -> vote -> cooldown
3. create poll -> publish -> inline response -> dedicated completion
4. join party -> vote in leadership election
5. challenge -> accept -> schedule -> live debate -> archive
6. message member -> request accepted -> exchange messages -> block/report
7. report content -> moderation action -> River removal -> appeal

### Performance

- Candidate headquarters and River have explicit mobile performance budgets.
- Cursor pagination for unbounded Collections.
- Avoid N+1 hydration from River items.
- Media uses responsive variants and deferred loading.
- Real-time reconnect and background tabs do not create duplicate subscriptions.

### Security and privacy

- Server-side authorization for every mutation and private read.
- Rate limiting and trust policy on influence-bearing actions.
- CSRF/session protections according to auth architecture.
- Attachment validation and malware scanning.
- Sensitive logs redacted.
- Message and moderation access logged.

### Accessibility

- Automated accessibility checks in CI.
- Keyboard walkthrough for every dominant composition.
- Screen-reader review for Flow, voting, Candidate headquarters, messaging and debate.
- Captions/transcripts verified.

### Design QA

Every dominant composition is reviewed with:

- phone and desktop
- empty and dense data
- long content
- public, owner and moderator modes
- loading, error, offline and suspended states
- keyboard and large text
- realistic media failure

## Observability

Track:

- command success/failure and latency
- vote rejection reasons by policy category
- poll completion and abandonment by step
- Flow resume rate
- River projection lag and dead letters
- WebSocket connection and reconnect rates
- message delivery failures
- debate state transition failures
- media processing failures
- moderation queue age
- accessibility error regressions

Do not log private message bodies or sensitive poll responses into general telemetry.

## Launch readiness checklist

- Candidate headquarters meets product, design and accessibility sign-off.
- Voting concurrency, cooldown and trust controls are independently reviewed.
- Ranking and poll methodology are published.
- Moderation policies and appeal process are operational.
- River projection rebuild has been exercised in staging.
- Messaging blocking/reporting works.
- Debate can recover from disconnects and moderator pause.
- Media failures are recoverable.
- Backup, migration and rollback procedures are tested.
- Terms, privacy, community rules and political-content governance are approved.
- Support and incident ownership are assigned.

## Workstream ownership

Each deliverable has one accountable owner and named reviewers across:

- product management
- product design
- frontend
- backend/application
- trust and safety
- security/privacy
- data/analytics
- operations

Cross-cutting capabilities such as permissions, drafts, real-time, audit, accessibility and Sybil resistance are owned as platform workstreams, not recreated inside feature phases.

## Definition of ready

A feature may enter implementation only when it has:

- scoped user outcome
- P0/P1/P2 priority
- route and surface mapping
- entity and capability ownership
- permissions and audience policy
- primary and failure interactions
- event and analytics contract
- trust and moderation assessment
- accessibility notes
- acceptance tests

## Release safety

High-risk capabilities launch behind server-controlled policy or feature flags. Flags must not fork domain models or validation paths. Rollback plans must preserve accepted votes, messages, poll responses and audit records even when presentation access is disabled.
