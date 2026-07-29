# Analytics, Operations and Launch Metrics

> Version 2 — additive supplement

## Measurement principle

Measure whether members can establish, evaluate and participate in campaigns without optimizing for outrage, compulsive use or opaque political persuasion.

## Primary launch funnel

1. account authenticated
2. onboarding Flow started
3. campaign identity completed
4. introduction media completed or explicitly skipped
5. campaign launched
6. headquarters viewed by another member
7. first qualified vote received
8. first post or poll participation
9. member returns within seven days

Track completion, time, abandonment step and error reason without recording sensitive free-text answers unnecessarily.

## Civic participation metrics

- qualified active campaigns
- headquarters views per active campaign
- qualified votes per active voter
- repeat voting participation across days
- poll completion rate
- question-bank reuse rate
- candidate public-answer coverage
- debate challenge acceptance and completion
- party membership and leadership-election participation
- constructive response/comment rate

Raw volume is not sufficient; report distributions so a small number of highly active accounts cannot hide broad inactivity.

## Trust and quality metrics

- vote rejection and review rates by reason category
- duplicate-account investigation rate
- moderation reports per active participant
- appeal overturn rate
- blocked-message attempts
- content removal and restoration rates
- River projection lag and correction rate
- ranking adjustment frequency
- accessibility defects and completion parity

Trust metrics require access controls and aggregation thresholds.

## Product-health guardrails

Monitor for:

- concentration of River exposure
- disproportionate candidate suppression by ranking changes
- spam challenge or message requests
- harassment after voting or debate participation
- excessive notification delivery
- onboarding failure by device or accessibility mode
- media-capture failure by browser

## Event governance

Analytics events must have:

- owner
- purpose
- schema and version
- allowed properties
- privacy classification
- retention period
- source command or query

Do not send message bodies, private poll text, identity evidence or raw moderation notes to general analytics.

## Service objectives

Define and monitor objectives for:

- authentication availability
- core command success
- River read latency and projection lag
- vote-decision latency
- message delivery latency
- real-time reconnection
- media upload and processing success
- moderation queue age

Service objectives must distinguish client failure, policy rejection, dependency failure and infrastructure failure.

## Launch dashboard

The launch dashboard should contain:

- funnel health
- active campaigns and voters
- vote and poll integrity indicators
- River and real-time health
- media processing health
- moderation workload
- top client errors
- accessibility regressions
- current incidents and feature flags

Avoid vanity totals without denominators, qualification rules or time windows.
