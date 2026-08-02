# Security, Privacy and Governance

> Version 2 — additive supplement

## Security model

Protect four distinct assets:

1. account and identity data
2. private communications
3. civic records and vote integrity
4. platform control systems

Threat modeling is required for authentication, campaign creation, vote-like actions, media upload, messaging, real-time subscriptions, moderation and administrative operations.

## Authorization

Authorization is server-side and contextual. It applies consistently to:

- commands and queries
- River and search projections
- real-time subscriptions
- media access
- exports
- notifications
- admin actions

Use least privilege, explicit role grants and resource-level checks. Administrative impersonation or support access must be restricted and audited.

### Public-read visibility contract

Public resource services implement model-specific query builders with the shared `(viewer, context)` contract, where context distinguishes collection from detail reads. The returned predicate must be usable directly by both `findMany` and `findFirst`; visibility is applied before records are loaded rather than filtered from results afterward.

- drafts and private records are omitted from collections and return `404` to unauthorized detail viewers;
- unlisted records are omitted from collections but remain readable through their direct detail URL;
- electorate eligibility does not alter record visibility unless a separate privacy policy explicitly says so;
- creators, participating candidates and authorized staff retain scoped detail access;
- management collections use explicit owner or inbox scopes rather than weakening the public collection predicate.

The implementations remain model-specific:

- user-created office elections and community votes share `Contest` visibility; office elections do not duplicate it;
- legacy presidential and party-leadership `Election` rows are public term records in every supported lifecycle state, while `partyId` restricts ballots only;
- polls expose published `PUBLIC` records to guests and published `AUTHENTICATED` records to signed-in viewers; `PARTY_MEMBERS` and `INVITE_ONLY` reads remain restricted until their eligibility can be resolved by the poll domain.

## Identity and Sybil resistance

Maintain a restricted identity-assurance and risk layer separate from public profiles. Signals may support review but should not silently become immutable identity conclusions. Consequential denials require reason categories, review pathways and retention limits.

One-person/one-campaign policy enforcement must account for legitimate recovery, household sharing, accessibility tools, travel and network reuse.

## Data classification

Classify fields as:

- public civic record
- member-visible
- participant-private
- account-private
- restricted trust/safety
- security secret

Classification controls logs, analytics, exports, backups, support visibility and retention.

## Direct-message privacy

- Conversation content is visible only to authorized participants and narrowly authorized safety processes.
- Transport encryption is required.
- Logs must not contain message bodies.
- Attachment access uses scoped authorization.
- Reporting copies or references only the material required for review.
- Retention, deletion and legal-hold behavior must be documented before launch.

Do not claim end-to-end encryption unless the architecture actually provides it.

## Media safety

Validate file type and size, isolate processing, scan uploads, strip unsafe metadata where appropriate and prevent executable delivery. Camera and microphone permissions are requested only at the moment of use with a functional upload fallback.

## Political governance

Document and version methodology for:

- River ranking
- search relevance
- trending topics
- candidate recommendations
- election and ranking calculations
- question-bank editorial decisions
- enforcement affecting candidate visibility

Paid placement or sponsorship must be clearly labeled and must not be disguised as organic civic ranking.

## Moderation governance

Consequential moderation actions require:

- actor and authority
- rule and policy version
- affected entities
- reason category
- timestamps
- appeal state
- audit event

Moderator tools must expose necessary context without granting broad access to unrelated private data.

## Operational security

- secrets remain outside client bundles and source control
- privileged actions require stronger authentication
- production data access is logged
- backup restore is tested
- dependency and container scanning run continuously
- rate limits exist at edge and domain-action levels
- security incidents have containment and notification procedures
