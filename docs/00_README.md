# Run for President - Product and Engineering Documentation

> Version 2 — additive, overwrite-safe revision

This bundle is the launch handoff for product management, design, frontend, backend, trust and safety, and operations.

## Product premise

Every member is both a voter and a candidate for President. A member's public profile is their campaign headquarters: the primary destination for understanding, evaluating, following, messaging, debating, polling, and voting for that candidate.

The product has three pillars:

1. Elections and continuous voting
2. Polling and structured public opinion
3. Candidate content and public political participation

Parties, debates, direct messaging, media capture, comments, reactions, transparency, moderation, and discovery support those pillars.

## Architectural premise

The frontend uses an extensible set of reusable interaction surfaces, currently:

1. Collection
2. Record
3. Form
4. Flow
5. Session
6. Capture
7. Vote/Response Overlay

A surface is defined by a reusable behavioral contract, not by whether it owns a route. Admin Dashboard is an operational composition of surfaces and commands, not a primitive surface.

Routes select named compositions. Compositions select configuration and capabilities. Configurations are passed into generic surfaces. Surfaces never import entity-specific configuration.

## Documents

- `01_PRODUCT_BRIEF.md` - purpose, users, value proposition, principles, scope
- `02_PRODUCT_REQUIREMENTS.md` - functional and cross-cutting requirements
- `03_UX_PAGE_AND_FLOW_INVENTORY.md` - pages, flows, candidate headquarters, navigation
- `04_FRONTEND_ARCHITECTURE.md` - extensible surface model, folders, dependencies, config contracts
- `05_DOMAIN_MODEL.md` - entities, relationships, lifecycle and mutation rules
- `06_VOTING_POLLING_AND_ELECTIONS.md` - election mechanics, poll engine, question bank, trust controls
- `07_REALTIME_RIVER_MESSAGING_AND_DEBATES.md` - River projection, messaging, chat and debate lifecycle
- `08_DESIGN_SYSTEM_AND_ACCESSIBILITY.md` - studio-quality design standards and accessibility
- `09_DELIVERY_PLAN_AND_QUALITY_GATES.md` - phased delivery, testing, observability and launch criteria

## Non-negotiable implementation rules

- No route-specific page architecture when an existing surface can be configured.
- No separate create endpoints or validation paths for Form, Flow, compact composer, admin tools, imports, or workers.
- No generic component may import entity configuration.
- River reads from a dedicated projection table populated by workers.
- Candidate headquarters is a named composition and the product's highest-scrutiny page.
- Debate is a Session configuration and composition, not a separate surface contract.
- Direct messaging is a Session configuration sharing chat infrastructure with debates.
- Admin mode, owner mode, moderator mode, compact mode, overlay mode, scheduled mode, live mode, and archived mode are variants, not forks.

## Version 2 supplements

V2 preserves every V1 path and adds:

- `10_API_EVENT_AND_DATA_CONTRACTS.md` - shared commands, queries, errors, events, projections and compatibility
- `11_SECURITY_PRIVACY_AND_GOVERNANCE.md` - authorization, identity assurance, messaging privacy, moderation and political governance
- `12_ANALYTICS_OPERATIONS_AND_LAUNCH_METRICS.md` - launch funnel, civic-health measures, trust guardrails, service objectives and dashboards

## Expansion proposals and delivery plans

- `13_V2_CHANGELOG.md` - V2 changes and compatibility notes
- `14_RIVER_WORKER_PLAN.md` - River projection worker implementation plan
- `15_RAILWAY_GO_LIVE_CHECKLIST.md` - Railway deployment and launch checks
- `16_ELECTION_EXPANSION_PROPOSAL.md` - discussion proposal for user-created elections and general preference contests, typed options, electorates, taxonomy, results, and terms
- `17_PROFILE_HANDLE_NAMESPACE_MIGRATION.md` - canonical candidate URLs, reserved handles, lookup-based legacy redirects, and collision policy

## Upgrade behavior

The archive contains the same top-level `run-for-president-docs/` directory and the same V1 filenames. It is safe to extract over V1 with overwrite enabled. New files are additive; no V1 document path was removed or renamed.
