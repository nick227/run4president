# Voting, Polling and Elections

> Version 2 — additive, overwrite-safe revision

## Continuous presidential voting

### Default rule

A voter may vote for the same active candidate once every twenty-four hours.

The cooldown is configurable by policy version. Historical votes retain the policy version under which they were accepted.

### Vote scopes

Do not conflate:

- continuous presidential candidate vote
- party leadership election vote
- poll answer
- debate audience vote
- one-touch response

Each scope has separate eligibility, rate limits, privacy, result and audit rules.

### Atomic acceptance

Candidate vote acceptance must atomically:

1. resolve voter and candidate eligibility
2. check campaign status
3. check cooldown
4. evaluate trust/risk policy
5. write immutable accepted or rejected decision metadata
6. emit ranking and analytics events
7. return next eligible time

A client-side disabled button is never the enforcement mechanism.

### Ranking windows

Support:

- President of the Day
- President of the Month
- President of the Year
- All-Time President

Define exact boundaries, timezone, late-arriving events, fraud adjustments, tie handling and snapshot finalization.

Live rankings and finalized historical snapshots must be visually distinct.

## Trust and Sybil resistance

Create one shared trust policy framework for influence-bearing actions.

Signals may include:

- account age
- verified email or phone
- session history
- device and network risk
- abnormal velocity
- repeated coordinated patterns
- duplicate identity evidence
- automation indicators
- moderation history

Requirements:

- Risk signals produce a policy decision; product services do not implement custom heuristics independently.
- Normal users rarely hit hard ceilings.
- Enforcement supports allow, delay, challenge, limit, quarantine or reject.
- Appeals and admin overrides are audited.
- Do not expose detailed detection rules that make evasion trivial.
- Never imply legal identity verification unless actually performed.

## Poll model

A Poll consists of ordered, version-pinned PollQuestions. PollQuestions generally reference stock Questions; custom wording is permission-controlled.

Poll configuration includes:

- owner: platform, campaign, party or approved context
- audience and eligibility
- public, party-only, invite-only or private visibility
- start and end behavior
- anonymous, pseudonymous or identified response
- whether partial completion is allowed
- whether answers may be revised
- result visibility timing
- aggregation and weighting method
- minimum sample display threshold
- methodology version

## Question bank

The bank is a first-class product and data asset.

Required metadata:

- stable question identity
- immutable version identity
- wording
- answer type
- options and ordering policy
- topic and subject taxonomy
- framing/neutrality review
- reading level
- intended audience
- source and author
- status: draft, active, under review, deprecated
- locale
- related and duplicate questions
- usage counts

Poll answers always retain the exact Question version shown to the respondent.

## Answer types

Initial set:

- single choice
- multiple choice
- yes/no
- scale
- ranking
- short text
- long text
- numeric
- candidate picker
- party picker
- topic picker

The same AnswerControl implementations are used by Flow and inline Vote/Response Control.

## Poll participation

### Dedicated route

Use Flow with context, progress, Back, Skip policy, autosave, resume and completion summary.

### Inline

Use compact Vote/Response Control for one-question polls or quick responses. Multi-question polls open the dedicated Flow.

### Public candidate record

When a candidate's answer is public:

- show original question wording and version
- show answer timestamp
- show whether answer changed
- preserve original response history
- allow a separate explanation without overwriting the answer
- distinguish incomplete from complete polls

## Poll creation

Normal-user Flow:

1. purpose and owner context
2. audience and visibility
3. choose questions from bank
4. configure answer and result rules
5. order questions
6. schedule
7. preview
8. publish

Admin Form may expose dense configuration, but both use the same Poll commands and validation.

## Party elections

Define:

- party membership cutoff
- candidate nomination and qualification
- ballot type
- start and end time
- result visibility
- quorum if any
- tie resolution
- certification authority
- withdrawal and replacement
- dispute and appeal process
- leader role assignment

## Debate audience voting

Audience votes may measure:

- who made the stronger case
- agreement by topic
- moderation quality
- question priority

These are Poll or election-like records associated with a Debate, not candidate presidential votes.

## Methodology transparency

Publish human-readable methodology for:

- continuous rankings
- poll samples and aggregation
- party elections
- debate audience results
- fraud adjustments

Version methodology and retain the version associated with each result.

## Eligibility tiers

Vote-like actions must declare an assurance tier rather than sharing one global trust threshold:

- **Low assurance** — reactions and non-consequential preference signals
- **Standard assurance** — public polls and debate audience responses
- **Elevated assurance** — continuous presidential votes and party membership decisions
- **High assurance** — binding party leadership elections or platform-certified contests

Each tier defines account age, verification, membership tenure, rate limits, risk review, privacy, audit retention and appeal behavior.

## Result states

Results must distinguish:

- live provisional
- delayed provisional
- under review
- adjusted
- certified
- archived

The UI must never present provisional totals as certified outcomes. Adjustments require reason codes, audit events and methodology disclosure at the appropriate level.

## Question-bank governance

Stock questions require lifecycle ownership:

- draft
- editorial review
- active
- revised
- deprecated
- restricted

Material wording changes create a new version. Existing poll responses remain attached to the exact version answered. Similarity detection should flag near-duplicates without automatically merging questions with meaningfully different framing.
