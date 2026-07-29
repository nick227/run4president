# UX, Page and Flow Inventory

> Version 2 — additive, overwrite-safe revision

## Navigation model

Primary authenticated navigation should remain small:

- River
- Explore
- Create
- Notifications
- Messages
- My Campaign

Secondary destinations are reached through entity links, contextual actions, search and profile sections rather than a large permanent menu.

## Traditional route inventory

These are named routes and product experiences. They map onto reusable surfaces and are not independent frontend architectures.

### Authentication

- Sign in
- Account recovery

### Core

- River
- Explore / search
- Notifications
- Messaging inbox
- Messaging conversation

### Candidate

- Candidate directory
- Candidate headquarters
- Campaign settings
- Campaign advisor

### Polling

- Poll directory
- Poll detail / participation
- Poll creation
- Question bank
- Question detail

### Parties

- Party directory
- Party detail
- Party creation
- Party election

### Debates

- Debate directory
- Debate challenge detail
- Debate scheduling
- Debate session

### Civic records

- Elections and rankings
- Topic directory
- Topic detail
- Post detail

### Administration and operations

- Admin dashboard
- Moderation queue
- River worker monitoring

## Surface mapping

- directories, River, notifications, rankings, search results, transcripts and queues -> Collection
- candidate, party, post, question, topic, challenge, scheduled debate and archived debate -> Record
- create, edit, compact composer and settings -> Form
- onboarding, campaign launch, poll taking, poll creation, party creation, scheduling, challenge creation, reports and advisor -> Flow
- live debate and direct conversation -> Session
- camera, microphone and upload acquisition -> Capture

## New-user flow

After sign-in, a new user sees question one of onboarding, not the River.

Recommended steps:

1. What should voters call you?
2. Choose your campaign handle.
3. Where are you running from?
4. Which issues matter most to you?
5. Are you joining a party or remaining independent?
6. Record your thirty-second campaign introduction.
7. Review and launch your campaign.

Flow requirements:

- one primary question per step
- progress
- Back where valid
- Skip only where policy allows
- Continue after valid completion
- autosave and resume
- conditional branching
- embedded Capture
- final review before consequential creation

## Candidate headquarters: primary composition

This is the most important page in the product and receives the highest design, product and QA scrutiny.

### First-screen objective

Immediately establish:

- the person's identity
- “Candidate for President”
- campaign status
- party or Independent status
- location and verification
- introduction media
- current rank and support
- primary Vote action
- cooldown or eligibility
- Message, Follow and Share

The page must feel like a campaign headquarters, not a social profile.

### Recommended hierarchy

1. Candidate hero and vote
2. Thirty-second introduction
3. Campaign case: statement, slogan, priorities
4. Positions and issues
5. Transparency record
6. Featured current update or poll
7. Party, backing and endorsements
8. Upcoming and archived debates
9. Candidate activity Collection
10. Final support and vote decision block

### Transparency record

Expose clearly and with timestamps:

- current and historical party affiliations
- endorsements and backing
- completed public polls and answers
- candidate-created polls
- votes and ranking performance
- debate participation and outcomes
- campaign launch, suspension, resumption and withdrawal
- material edits and moderation labels according to policy
- candidate-created versus system-measured information

Do not present a raw audit log. Use readable summaries with links to evidence and methodology.

### Owner mode

Owner mode preserves the public headquarters and adds:

- inline editing
- create update
- record media
- create poll
- pin content
- manage positions
- review messages
- accept challenges
- see private campaign analytics
- resolve moderation notices
- suspend or resume campaign

## River interaction policy

Inline interactions:

- vote or respond to one-question poll
- one-touch response
- open or add comment
- follow
- share
- report
- compact post creation

Navigate for:

- deep candidate evaluation
- multi-question polls
- complex creation
- Capture
- live debate
- detailed results

## Poll seam rule

- Dedicated poll route -> Flow shell
- Inline River or Record poll -> Vote/Response Control
- Same answer components, schema, validation and mutation

## Creation seam rule

Use Flow when:

- one step depends on another
- guidance or explanation is useful
- media is embedded
- task is intimidating
- progressive completion improves success

Use Form when:

- several fields should be visible together
- users compare or revise fields
- creation is routine
- administrators need dense control

Use compact Form for posts and other lightweight inline creation.

Every creation path calls the same domain command.

## Session seam rule

- Flow continuous mode: one active user, request-then-response, no shared presence or clock
- Session: multiple concurrent parties, presence, real-time transport and server-authoritative shared state

Campaign Advisor remains Flow. Member messaging and live debates use Session.

## Debate lifecycle composition

### Scheduled

Record with participants, rules, start time, countdown and waiting room.

### Live

Session with participant chat, presence, timers, roles, moderator actions and audience response controls.

### Archived

Record with transcript Collection, results, highlights, media and Comment Thread.

## Empty, loading and restricted behavior

Every route must intentionally design:

- first-use empty state
- no-results state
- skeleton or loading state
- partial data
- stale content
- offline or reconnecting state
- unauthorized state
- suspended or archived state
- recoverable error with retry
- permanent removal or deletion

## Candidate headquarters acceptance frame

The headquarters is acceptable only when a first-time visitor can answer these questions without opening secondary navigation:

- Is this campaign active?
- Who is the candidate and where are they running from?
- What is their central case for becoming President?
- What are their highest-priority positions?
- What party and backing relationships exist?
- What has the candidate published, answered, debated, and changed?
- How many qualified votes have they received, under what methodology?
- Can I vote now, and when can I vote again?

The first viewport must prioritize identity, campaign status, introduction media, current support context, and one primary vote action. It must not become an analytics dashboard or a grid of equal-weight modules.

## Route-to-surface contract

Each route declaration must include:

- composition name
- primary surface
- entity type or aggregate
- mode
- configuration identifier
- required capabilities
- permission resolver
- data query
- mutation commands
- real-time subscriptions, if any

A route may not own field rendering, list lifecycle, permissions, mutation validation, or entity-specific loading-state implementations.
