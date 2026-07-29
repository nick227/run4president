# Real-Time, River, Messaging and Debates

> Version 2 — additive, overwrite-safe revision

## Shared real-time platform

One authenticated transport supports:

- direct messages
- debate participant chat
- presence
- typing indicators
- delivery and read state
- River live updates
- notifications
- moderation interventions
- timers and event state

### Transport responsibilities

Infrastructure owns:

- connection establishment
- authentication refresh
- heartbeat
- reconnect and exponential backoff
- raw message framing
- subscription multiplexing
- transport-level sequence identifiers

Application owns:

- typed events
- entity cache updates
- event deduplication
- optimistic reconciliation
- presence and unread stores
- offline/reconnecting state
- hooks used by presentation

### Event envelope

Every event should include:

- event ID
- event type and version
- actor where applicable
- subject entity and ID
- context or channel
- server timestamp
- sequence or ordering key where required
- authorization scope
- payload

## River projection

The River read model is a dedicated table populated from domain events.

Suggested RiverItem fields:

- ID
- source entity type and ID
- creator campaign or system actor
- publication timestamp
- update timestamp
- visibility scope
- topic IDs
- party ID where relevant
- ranking score inputs or resolved score
- render kind
- moderation state
- schema version
- deduplication key

### Worker requirements

- transactional outbox or equivalent reliable event source
- idempotent upsert and removal
- retry with bounded backoff
- dead-letter handling
- projection lag metrics
- per-item traceability from source event to River row
- full and scoped rebuild
- safe schema migration
- deletion and moderation propagation

### Collection adapter

River adapter owns mixed-type mapping, ranking parameters, cursor semantics and live insertion. Generic Collection owns rendering lifecycle and interaction placement.

## Direct messaging

### Inbox

Collection of Conversation records with:

- participant identity
- latest message
- unread count
- request state
- timestamp
- blocked or restricted state

### Conversation Session

Uses chat capability and shared transport.

Requirements:

- durable ordered messages
- optimistic sending with client IDs
- server acknowledgement
- delivery failure and retry
- read state if enabled
- typing indicators
- attachments
- message requests
- blocking
- reporting
- pagination and history
- reconnect without duplicates

One-to-one is launch scope. Data model should not prevent future group conversations.

## Chat capability

Owns:

- MessageList
- MessageItem
- MessageComposer
- optimistic state
- delivery presentation
- reply and mention UI
- pagination
- typing presentation

Does not own:

- participant eligibility
- debate lifecycle
- message retention policy
- moderation policy
- shared clock
- archive state

## Debate formation

### Challenge

A challenge identifies initiator, invitees, topic, proposed time, format and expiry.

For group debates, each DebateParticipant tracks:

- invited
- accepted
- declined
- withdrawn
- removed
- replacement pending
- confirmed

Debate policy defines minimum and maximum participants, lock time, quorum and behavior when someone withdraws.

### Handoff

- Challenge creation Flow creates DebateChallenge.
- Challenge Record handles accept, reject and counter.
- Accepted terms create or link Debate.
- Scheduling Flow completes missing details.
- Debate Session opens in Scheduled mode.

## Debate Session

Debate Session is a named composition of existing surfaces and capabilities.

### Scheduled mode

Record composition:

- participants and confirmation state
- topic and format
- start time and countdown
- rules
- moderators
- audience access
- related questions or polls
- waiting-room state
- cancel or reschedule actions

Participant chat remains locked until server-authoritative start unless rules allow pre-event discussion.

### Live mode

Session configuration:

- participant chat
- roles and channel permissions
- server-authoritative start, pause and end
- shared timers
- presence and connection state
- moderator controls
- audience reactions and polls
- audience commentary if enabled
- report controls
- reconnect and catch-up

### Archived mode

Record composition:

- transcript Collection
- participant and event metadata
- results and audience polls
- highlights
- related media
- post-event Comment Thread
- share and report controls

The transcript is the same message Collection implementation used by Session history, rendered read-only and permanently paginated.

## Message ordering and durability

- Client creates temporary message ID.
- Server assigns durable ID, timestamp and channel sequence.
- Client reconciles optimistic item.
- Reconnect requests messages after last confirmed sequence.
- Duplicate event IDs are ignored.
- Gaps trigger bounded backfill.
- Moderation removal produces a tombstone or policy-approved placeholder rather than silently corrupting sequence.

## Presence and timers

Presence is advisory; authorization never depends solely on a presence signal.

Debate timing is server-authoritative. Clients display synchronized state and recover from drift using periodic server timestamps.

## Moderation

Real-time moderation supports:

- mute
- remove participant where policy permits
- hide or remove message
- pause debate
- lock audience commentary
- slow mode
- terminate event
- create Moderation Case

Every intervention records actor, reason, timestamp and affected state.

## Real-time consistency contract

Real-time events accelerate visibility but never replace authoritative reads.

- Every event references a durable entity version or sequence.
- Clients may optimistically render local actions but reconcile against server results.
- Reconnect performs a bounded catch-up or invalidates affected queries.
- Missing sequence ranges trigger refetch rather than guessed reconstruction.
- Access revocation removes subscriptions and invalidates cached restricted content.

## Messaging privacy boundary

Conversation participants may read durable conversation content according to membership state. Presence, typing, delivery and read indicators are separate ephemeral or bounded-retention signals and require independent privacy settings.

Blocking must prevent new messages and invitations immediately. Existing conversation history follows the documented retention and visibility policy rather than being silently destroyed.

## River provenance

Every River item must expose enough internal provenance to explain:

- source entity and version
- producing domain event
- projection rule and version
- visibility decision
- ranking inputs
- insertion and last-refresh timestamps

Operators must be able to trace a displayed item back to its source without reconstructing the decision from logs alone.
