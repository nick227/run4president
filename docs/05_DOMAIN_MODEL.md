# Domain Model and Entity Catalog

> Version 2 — additive, overwrite-safe revision

## Core entities

### User

Authentication identity and platform account. A User owns one primary Campaign under normal policy.

Key relationships:

- campaign
- memberships
- votes
- poll responses
- conversations
- messages
- reports
- moderation history

### Campaign

The public candidate identity and campaign lifecycle. This is the principal profile entity.

Key fields:

- owner user
- public name and handle
- portrait and introduction media
- location
- campaign statement and slogan
- status
- verification state
- party affiliation
- launch and lifecycle timestamps

### Post

Candidate or system-published content. Supports text and attached media, topics, visibility, edit state and moderation state.

### Media

Durable uploaded or captured asset with ownership, processing state, variants, captions/transcripts and attachments.

### Topic

Hierarchical taxonomy used by posts, questions, polls, positions, debates, discovery and recommendations.

### Position

Candidate's current position on a Topic, with revision history and supporting content links.

### Question

Reusable stock question definition.

Key fields:

- wording and version
- answer type and options
- topic and subject taxonomy
- framing or neutrality metadata
- language
- status
- source and revision history

### Poll

A composed survey or vote-like instrument with owner context, audience, schedule, visibility, anonymity, result policy and ordered questions.

### PollQuestion

Version-pinned use of a Question inside a Poll, including ordering and poll-specific configuration.

### PollResponse

One respondent's poll session and completion state.

### PollAnswer

Answer to one PollQuestion, retaining the exact question version used.

### CandidateVote

A continuous vote for a Campaign, with voter, accepted time, scope, risk decision and immutable audit metadata.

### Election

A bounded or continuously calculated election definition. Includes presidential ranking windows and party leadership elections.

### ElectionBallot / ElectionVote

Eligibility-controlled ballot and immutable vote records for fixed election contexts.

### RankingSnapshot

Materialized result for a period, scope and methodology version.

### Party

Political group with public identity, platform, governance and moderation settings.

### PartyMembership

Member, role, status, join time, leave time and historical record.

### PartyAffiliationHistory

Public campaign affiliation history, distinct from current membership state.

### Endorsement / Backing

Explicit support relationship between a candidate and a member, party or approved organization type.

### DebateChallenge

Proposal from a candidate or group to another candidate or group.

### Debate

Scheduled event definition, participant rules, topic, timing, lifecycle and audience settings.

### DebateParticipant

Per-participant invitation and confirmation state. Supports group debates and withdrawals.

### Conversation

Direct messaging container. Includes participants, request status, privacy and unread metadata.

### Message

Ordered durable message used by direct messaging and debate participant chat through distinct parent contexts.

### Comment

Durable threaded public discussion attached polymorphically to supported entities.

### Response

One-touch reaction or compact response, separate from comments and votes.

### Follow

Member follows campaign, party, topic, poll or debate where supported.

### Notification

Durable notification record with type, target, read state and grouping key.

### Report

User-submitted report against content, user, campaign, message or event.

### ModerationCase

Case aggregating reports, evidence, assignment, actions, appeals and resolution.

### RiverItem

Read-optimized projection row referencing a source entity, creator, topics, visibility, score, timestamps and render metadata.

### Draft

Shared resumable state for Flow, Form, compact composers and Capture.

### AuditEvent

Immutable record for consequential domain and administrative actions.

## Capability domains

- voting
- polling
- ranking
- commenting
- moderation
- membership
- publishing
- messaging
- scheduling
- media processing
- search indexing
- notifications
- trust and risk

Capabilities should own rules spanning multiple entities. Avoid placing all behavior inside entity services.

## Lifecycle examples

### Campaign

```text
draft -> active -> suspended-owner -> active
               -> suspended-platform -> active or archived
               -> withdrawn -> archived
```

### Poll

```text
draft -> scheduled -> active -> closed -> archived
                   -> canceled
```

### Debate Challenge

```text
draft -> sent -> accepted -> converted
              -> declined
              -> countered -> accepted/declined
              -> expired
              -> withdrawn
```

### Debate

```text
scheduled -> live -> completed -> archived
          -> canceled
live -> interrupted -> live/completed/canceled
```

### Conversation request

```text
requested -> accepted -> active -> blocked/closed
          -> declined
```

## Shared entity contract

Every entity definition declares, where applicable:

- stable identifier and schema version
- lifecycle and status values
- create and update commands
- validation
- permissions
- audit requirements
- domain events
- list and search eligibility
- River publication behavior
- notification behavior
- moderation behavior
- draft support
- deletion and archival policy
- privacy and visibility
- migration strategy

## Mutation guarantees

Consequential mutations must support:

- idempotency key where retries are plausible
- atomic state transition
- authorization at application boundary and invariant enforcement in domain
- immutable audit event
- outbox or equivalent reliable domain-event publication
- optimistic concurrency or revision checks for editable records
- stable error codes

## Event consumers

Domain events feed:

- River projection
- notifications
- search index
- rankings
- analytics
- moderation signals
- audit storage

Page handlers must not duplicate those projection rules.

## Transparency model

Public transparency data must distinguish:

- candidate-authored claim
- member-authored content
- system-measured fact
- inferred or calculated result
- moderated or disputed record

Historical records should be append-only or versioned where changes are politically material.

## Identity, campaign and person boundary

Do not collapse authentication identity, public campaign identity, and human-assurance evidence into one record.

- `User` owns credentials, sessions and private account settings.
- `Campaign` owns the public candidate identity and political record.
- `IdentityAssurance` stores verification state, method, review status and risk signals under restricted access.

Public verification badges expose only approved status and scope, never raw evidence or internal risk data.

## Policy-versioned decisions

Consequential records must store the policy version used when the decision was made. This includes:

- candidate vote acceptance or rejection
- election ballot eligibility
- poll response eligibility
- campaign suspension
- moderation action
- ranking adjustment
- identity assurance decision

Policy changes affect future decisions unless a documented remediation process explicitly recalculates prior results.

## Deletion and historical integrity

Hard deletion is limited to legally required or non-persisted transient data. Public civic records generally use tombstones, withdrawal states, redaction markers, or detached personal identifiers so historical totals and audit trails remain coherent.
