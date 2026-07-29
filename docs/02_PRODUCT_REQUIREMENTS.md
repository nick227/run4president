# Product Requirements

> Version 2 — additive, overwrite-safe revision

## 1. Authentication and identity

- Support sign-in, account recovery, session management, and account deletion.
- New users enter onboarding Flow immediately after authentication.
- One account may operate one active personal campaign unless an administrator explicitly grants otherwise.
- Public identity, campaign identity, and verification status must be distinct fields.
- Sensitive changes require reauthentication.
- Blocking must affect direct messages, mentions, invitations, and relevant visibility.

## 2. Campaign lifecycle

Campaign states:

- draft
- active
- suspended by owner
- suspended by platform
- withdrawn
- archived

Requirements:

- Campaign launch requires minimum identity fields and a thirty-second introduction video, unless an explicit skip policy is enabled.
- Owner suspension disables campaign voting and new campaign activity while preserving the public record.
- Platform suspension visibly explains the restricted state according to moderation policy.
- Historical affiliations, completed polls, debates, and vote totals must not be silently rewritten.
- Owner mode enhances the public headquarters; it must not replace it with a private dashboard.

## 3. Candidate headquarters

The page must answer:

1. Who is this candidate?
2. Why are they running?
3. What do they believe?
4. What have they said and done?
5. Who supports or affiliates with them?
6. How are they performing?
7. Should the viewer vote for them?

Required sections:

- candidate hero with name, candidate status, portrait or introduction video, party, location, verification, rank and vote action
- campaign statement, slogan and top priorities
- issue positions and related evidence
- transparent public record
- mixed candidate activity Collection
- created and completed polls
- party affiliation and affiliation history
- backing and endorsements
- upcoming, open and archived debates
- daily, monthly, yearly and all-time vote performance
- message, follow, share, challenge and report actions

Voting must be prominent in the hero and again in a deliberate decision section. Mobile may use a compact sticky vote action.

## 4. River

- River is a Collection configuration backed by a dedicated `river` projection table.
- The read path must not dynamically assemble the feed by joining every source table.
- A worker populates, updates and removes River rows from domain events.
- River supports mixed entity types, cursor pagination, ranking, filters, live insertion, deduplication and scroll restoration.
- Cards support inline voting, poll responses, comments, reactions, sharing and reporting where applicable.
- Candidate-created content and system-generated records must be clearly distinguished.
- Moderated, private, deleted or unauthorized content must be removed or hidden consistently.
- Projection rebuilds must be safe, idempotent and observable.

## 5. Posts and content

Supported content:

- text
- image
- audio
- short-form video
- polls
- debate announcements and archives
- party updates
- system-generated milestones and records

Creation modes:

- compact Form composer inline in River or profile
- full Form for complex posts
- Flow when advisor guidance is active
- Capture embedded for media acquisition

All modes call the same mutation and validation path.

## 6. Media capture

- Campaign launch prioritizes a TikTok-like, phone-first thirty-second video recorder.
- Support countdown, record, pause where supported, restart, playback, trim, retake, caption and upload.
- General Capture supports video, audio, image and file upload.
- Capture must handle permission denial, device selection, upload progress, retries, processing status and failed-upload recovery.
- Media processing includes transcoding, thumbnail generation, captions or transcripts, moderation scanning and durable attachment records.
- Media controls must be keyboard and screen-reader accessible.

## 7. Polls and question bank

- Dedicated poll participation uses Flow.
- Inline single-question participation uses Vote/Response Control.
- Both reuse the same answer components, response schema and validation.
- Poll creation normally uses Flow; administrators and power users may use Form.
- Polls are composed primarily from stock questions.
- Question bank supports tens of thousands of versioned questions with search, taxonomy, answer type, framing metadata, status and localization readiness.
- Polls define audience, visibility, schedule, anonymity, response eligibility, result visibility and completion rules.
- Poll summaries link back to original questions and methodology.

## 8. Voting and rankings

- Members may vote for candidates repeatedly.
- Default same-candidate cooldown is once per twenty-four hours; policy must be configurable.
- Ordinary users should almost never encounter platform-level abuse ceilings.
- Suspended or withdrawn campaigns cannot receive new votes.
- Vote acceptance is atomic and produces an immutable audit record.
- The interface shows acceptance, cooldown status and next eligible time.
- Rankings exist for day, month, year and all time.
- Historical ranking snapshots must be retained.
- Methodology, exclusions, fraud adjustments and tie rules must be public.

## 9. Parties

- Members may join a party or remain independent.
- Party pages expose identity, platform, leader, membership, public content, polls, debates and election summaries.
- Member mode exposes internal content and elections according to permissions.
- Party leaders can manage membership, roles, content and leadership elections.
- Party affiliation history is public on candidate headquarters unless policy explicitly protects a record.
- Party leadership elections define candidate eligibility, voter eligibility, ballot rules, timing, certification and dispute handling.

## 10. Debates

- Users can challenge individuals or groups.
- Challenge states include draft, sent, accepted, declined, countered, expired, withdrawn and converted.
- Scheduling Flow creates the Debate entity; Debate Session Scheduled mode takes over afterward.
- Group debates track invitations per participant, minimum and maximum participants, confirmation, withdrawal, replacements, quorum and lock time.
- Debate lifecycle: scheduled, live, interrupted, completed, archived, canceled.
- Scheduled mode is a Record composition with rules, participants, countdown and waiting room.
- Live mode is a Session configuration using chat, presence, timers, moderation and audience controls.
- Archived mode is a Record composition embedding a transcript Collection, results, highlights and post-event comments.
- Server state is authoritative for start, pause, completion and archive transitions.

## 11. Direct messaging

- Conversation inbox is a Collection.
- Conversation thread is a Session configuration.
- Support one-to-one messaging at launch and leave room for groups.
- Support requests from non-connections, unread counts, delivery state, read receipts if enabled, attachments, blocking and reporting.
- Debate chat and direct messaging share transport, message ordering, composer, delivery and pagination infrastructure.
- Debate-specific timers, roles, event states and audience controls must not leak into direct messaging.

## 12. Comments and responses

- Comment Thread is durable, threaded, paginated and moderated.
- One-Touch Response Bar offers context-specific quick responses with undo and anti-spam controls.
- The same comment entity model is reused across posts, candidates, polls, parties, media and archived debates.
- Live debate participant chat is not implemented as comments; post-event discussion is.

## 13. Search, discovery and notifications

- Global search supports candidates, parties, polls, debates, topics, questions and content.
- Entity Picker is Collection plus a selection capability.
- Notifications use Collection in overlay or full-page mode.
- Notifications support read state, grouping, deep links, bulk actions, preferences and real-time delivery.
- Search ranking, recommendations and trending logic require documented, auditable neutrality safeguards.

## 14. Moderation and administration

- Reports create Moderation Case entities.
- Moderation Queue is Collection in moderation mode.
- Per-item decisions use moderation capabilities and shared application commands.
- Admin Dashboard is a composition, not a parallel CRUD framework.
- Admin entity management reuses Collection, Record, Form and Flow with permissions and variants.
- Sensitive actions require reason, actor, timestamp and audit record.

## 15. Cross-cutting requirements

### Trust, identity and Sybil resistance

Every vote-like or influence-bearing action declares:

- eligibility
- assurance level
- cooldown and rate limits
- account age or verification requirements
- device, session and behavior risk checks
- duplicate-account policy
- enforcement and appeal behavior

Applies to candidate votes, polls, party elections, debate audience votes, challenges, reports, reactions and question contributions.

### Accessibility

Target WCAG 2.2 AA. Include keyboard navigation, screen-reader semantics, focus management, captions, transcripts, contrast, reduced motion, live-region behavior, error announcement and accessible real-time updates.

### Drafts and autosave

Flow, Form, compact composer and Capture share a draft contract: revision ID, autosave, resume, conflict resolution, expiration and publish-from-draft semantics.

### Real-time infrastructure

River, notifications, messaging, debates, presence, timers and moderation consume one authenticated transport layer with common event envelopes, reconnection, ordering identifiers, deduplication and fallback.

### Surface states

Every reusable surface supports loading, empty, partial, stale, error, unauthorized, deleted, suspended, retrying and offline states.

### Schema lifecycle

Entities and projections use schema versions, backward-compatible readers, migrations, deprecation rules, rebuild procedures and version-aware events.

## 16. Requirement priority and acceptance

Every requirement must be labeled before implementation:

- **P0** — required for launch, safety, legal compliance, data integrity, or the primary civic loop
- **P1** — required shortly after launch or needed to prevent expensive rework
- **P2** — valuable enhancement with no launch dependency

A requirement is implementation-ready only when it identifies:

- owning domain entity or capability
- consuming composition and surface
- permission and visibility rules
- success and failure states
- analytics event
- audit requirement, if consequential
- accessibility behavior
- acceptance test

No route-level requirement may bypass the shared surface, mutation, permission, event, or audit contracts.

## 17. Privacy and audience boundaries

Every persisted entity must declare an audience policy rather than relying on page-level hiding:

- public
- authenticated members
- party members
- named conversation participants
- moderators
- administrators
- system only

Authorization is enforced on reads, writes, subscriptions, exports, search indexing, River projection, notifications, and attachments. A hidden control is never an authorization boundary.
