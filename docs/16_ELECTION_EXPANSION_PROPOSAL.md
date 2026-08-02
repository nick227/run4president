# Election and Preference Contest Expansion Proposal

> Discussion draft — 2026-07-31

> Implementation update — 2026-08-01: logged-in members can create public contests. `PREFERENCE`, `AWARD`, and `RANKING` contests accept distinct local text options directly from the election Record while nominations or voting are open. `OFFICE_ELECTION` contests accept campaign nominations there as well, while retaining candidate consent. Reusable catalog entities, media options, arbitrary groups, and alternate ballot methods remain deferred.

## Executive summary

Run for President can expand from one platform-wide presidential election into a broader preference platform where members create votes for public offices, people, media, ideas, places, products, and other subjects. "President of a community" and "Best 1960s song" should use the same reliable nomination, ballot, scheduling, and result foundations without pretending that every contest is a political office election.

The expansion is valuable, but it changes elections from a single global feature into a multi-tenant preference platform. Option eligibility, voter eligibility, nominations, schedules, results, moderation, taxonomy, and UI context all become contest-specific. Candidate consent, certification, and terms apply only to the political/office subset.

The recommended design is:

1. Preserve the main **President of Run for President** election as a special continuous contest in which every active campaign is automatically eligible.
2. Introduce a general **Preference Contest** model. An office election is one governed contest type; entertainment and preference votes are other types.
3. Model ballot choices as typed `ContestOption` records. An option may reference a `Campaign`, a reusable catalog item, or contest-local text/media.
4. Continue using `Campaign` as a member's public identity when the option is a platform member. Do not create a second profile for each election.
5. Treat a nomination as a proposal, not immediate ballot eligibility. A proposed option becomes votable only after applicable moderation and qualification. Consent is additionally required when nominating a member for an office or other personal role.
6. In the first release, let creators choose between `ALL_LOGGED_IN_USERS` and `PARTY_MEMBERS`. Store the accepted eligibility decision on the immutable ballot.
7. Show relevant appearances on candidate profiles through one contextual "Contests and elections" module rather than an uncontrolled stack of vote buttons.
8. Separate contest results from the winner's term of office. Terms exist only for office elections; "Best 1960s song" has a result but no officeholder.
9. In the preference-contest release, add a broad, faceted taxonomy so contests and options can be discovered by domain, category, era, geography, genre, and other controlled dimensions.

This is delivered as two workflows on shared infrastructure. Logged-in members can create single-seat office elections between platform campaigns plus preference, award, and ranking contests using contest-local text options. Public additions are direct by default; nominations involving a person still require that campaign's consent. Media options and reusable catalog entities remain a later release.

## Product boundary and launch decision

The long-term domain is general, but the launch product is deliberately political/civic:

```text
Contest
├── Office election                         V1
│   ├── Campaign-backed candidates
│   ├── Candidate consent
│   ├── Certification
│   └── Office terms
└── Preference contest                      V2+
    ├── Text/media options
    ├── No candidate consent
    ├── Finalized results
    └── No office terms
```

Both subtypes share discrete ballots, selections, schedules, eligibility snapshots, result snapshots, audit events, moderation, and read models. They do not need to share all workflows or launch together.

The first useful expansion is multi-office elections involving existing campaigns. It reuses the strongest current product concepts and avoids simultaneously solving catalog governance, copyright, arbitrary-option deduplication, and a platform-wide entertainment taxonomy.

The main presidential vote remains a separate exception:

- every active campaign is automatically eligible;
- voting remains continuous with the existing cooldown;
- it does not require nominations, `ContestBallot`, or `ContestSelection` rows;
- it remains the primary CTA on campaign profiles.

Every new contest, including future preference contests, initially uses one discrete final ballot per eligible voter.

### V1 launch contract

V1 includes:

- creation by logged-in members;
- one office and one seat for `OFFICE_ELECTION` contests;
- campaign-backed candidates for office elections and contest-local text options for preference, award, and ranking contests;
- creator-seeded candidates plus optional self-nomination;
- explicit consent for every third-party nominee;
- single-choice ballots;
- voters drawn from all active logged-in users or active members of one party;
- one final ballot per voter with no revisions;
- results hidden until voting closes;
- a short review window followed by automatic result finalization unless an authorized hold exists;
- visible community-created and non-official labeling;
- independent certification for office elections;
- creation of an office term only after certification;
- one required category from the controlled election-category taxonomy.

V1 explicitly excludes uploaded-media options, reusable catalog items, arbitrary groups, ranked or approval ballots, public individual ballots, and creator access to ballot identity.

## Product opportunity

Today the product has one dominant civic loop:

```text
member creates campaign -> every active campaign can receive continuous votes
                        -> platform presidential term counts those votes
```

The proposed expansion adds a general loop:

```text
member creates contest -> nominations/options open -> options qualify
                       -> eligible voters cast one ballot
                       -> results close and are finalized
                       -> an office election may create a winner's term
```

This makes the platform useful for:

- community or organization leadership;
- country- or region-themed community elections;
- party offices beyond the existing leadership case;
- clubs, schools, online communities, and temporary groups;
- issue-specific representatives, chairs, moderators, or delegates;
- playful or informal elections, clearly labeled as such;
- entertainment votes such as "Best 1960s song";
- preferences among films, books, games, food, destinations, products, or ideas;
- community-curated "best of" lists and time-bounded awards.

The feature must not suggest that a community-created election is an official government ballot. A contest titled "President of France," for example, should be presented as a community election unless the platform has separately verified an official authority. Origin and certification labels must be visible everywhere the election appears.

## Product vocabulary and boundary with polls

The user-facing umbrella term should be **Contests** or **Votes**, with **Elections** reserved for contests that elect a person to an office. The exact navigation label needs product testing, but the data model should not call a song a candidate or give it a term of office.

Recommended vocabulary:

| Concept | Meaning | Example |
|---|---|---|
| Preference contest | A bounded vote among admitted options | Best 1960s song |
| Election | A preference contest whose winner fills an office | Party chair election |
| Option | Anything that can receive a ballot selection | A campaign, song, film, place, or text choice |
| Candidate | A campaign/person option in an election | A member running for chair |
| Nomination | A proposal to add an option to the contest | Nominate “A Change Is Gonna Come” |
| Result | The finalized outcome of any contest | Ranked song totals |
| Term | An officeholder's time in office; election-only | Chair from January through June |

This also needs a firm boundary with the existing poll system:

- a **Poll** is a questionnaire containing one or more versioned questions and may collect different answer types;
- a **Contest** is a public, time-bounded selection or ranking among an admitted field of options, with nomination, ballot, standings, and winner/finalist semantics;
- a one-question opinion prompt such as "Do you like 1960s music?" remains a poll;
- "Best 1960s song" with a nominated option field, scheduled voting, and public result is a contest.

They may reuse answer controls and trust infrastructure, but should not share storage or silently change semantics.

## What exists today

The current architecture provides a strong starting point:

- `CandidateVote` is the immutable continuous vote stream for the main presidential election.
- `Election` defines presidential term windows and party leadership contests.
- `ElectionCandidate` admits a campaign to a particular ballot.
- `ElectionBallot` stores one voter's eligibility snapshot and policy version.
- `ElectionVote` points to an admitted `ElectionCandidate`, preventing votes for arbitrary campaigns.
- `ResultState` already distinguishes provisional, reviewed, adjusted, certified, and archived results.
- election list, detail, candidate, ballot, and result read paths already exist.

The current implementation also exposes the limits of the V1 model:

- `ElectionKind` combines contest purpose and voting mechanism.
- only party membership is enforced as an electorate rule;
- `rulesJson` is not interpreted;
- elections have no creator, name, description, office, jurisdiction, or visibility;
- there is no create/edit/publish API;
- there is no nomination or candidate-consent workflow;
- the ballot accepts an array but has no explicit ballot method or selection constraints;
- a ballot cannot be revised and has no request id;
- expired elections are certified lazily on read rather than progressed by a scheduler;
- results are computed live rather than retained as certified result rows;
- there is no term/incumbency record for offices other than the platform president;
- the current frontend displays a term and standings, but does not cast a discrete ballot or manage elections.

The existing `ElectionCandidate` admission pattern should be retained, but generalized. A new `ContestOption` is the universal votable record; campaign/person options can reference the existing `Campaign` and carry the additional candidacy and consent state currently represented by `ElectionCandidate`.

## Core domain decisions

### 1. Preserve two voting mechanisms

The system should explicitly support two voting mechanisms:

| Mechanism | Option admission | Voting behavior | Initial use |
|---|---|---|---|
| Continuous campaign support | Every active campaign automatically participates | Repeat support subject to cooldown; tallied within term windows | Main platform president |
| Discrete contest ballot | Only admitted `ContestOption` records participate | One ballot per eligible voter, subject to ballot rules | UGC preferences, party contests, country/community elections, and other offices |

The main presidential election remains exceptional by design. It should not receive millions of synthetic nomination or candidate-admission records merely to look like a discrete election.

UGC contests should use the discrete mechanism in the first release. Allowing creators to run continuous-vote contests would multiply abuse, ranking, cooldown, and methodology problems before the simpler model is stable.

### 2. Ballot options are typed and reusable where useful

A contest option may be:

- `CAMPAIGN`: a platform member's campaign, used when voting for a member or electing them to an office;
- `CATALOG_ITEM`: a reusable subject such as a known song, album, film, book, place, or product;
- `LOCAL_ENTRY`: contest-specific text and optional media when a reusable catalog entry does not exist or is unnecessary.

Only `CAMPAIGN` ships in V1. The other types define the safe extension point for the later preference-contest product; they should not appear in the initial creation UI or API inputs.

A member continues to own one primary `Campaign`. For a `CAMPAIGN` option, that campaign supplies the public name, image, statements, positions, posts, and verification state.

`ContestOption` supplies contest-specific information:

- the contest;
- its type and optional campaign/catalog reference;
- a durable label, description, and media snapshot;
- nomination and qualification state;
- contest-specific statement;
- ballot display name or approved label, if different;
- ballot order;
- withdrawal or removal reason;
- eligibility and identity snapshots;
- timestamps and policy versions.

This permits one campaign or catalog item to appear in many contests without duplicating its canonical identity, while `LOCAL_ENTRY` keeps arbitrary UGC lightweight. A contest always retains an option snapshot so historical ballots and results do not change when a campaign or catalog item is edited later.

Creators must never create fake `User` or `Campaign` rows for songs, films, places, or ideas.

### 3. Candidate proposal, consent, and admission are distinct

The words "nominated" and "eligible" must not be interchangeable.

A V1 candidate source says how a campaign was proposed: seeded by the creator, self-nominated, or nominated by a third party. Admission says that the election's rules permit it onto the ballot. Depending on policy, admission may require:

- acceptance by a personally affected campaign nominee;
- a minimum number of unique supporters;
- account or campaign age for campaign-backed options;
- a verification tier;
- residence or community membership;
- party membership by a cutoff date;
- creator or moderator review;
- no active disqualifying moderation state;
- duplicate detection and sufficient metadata for catalog/local options.

The V1 state flow, stored directly on `ContestOption`, is:

```text
PROPOSED -> PENDING_CONSENT -> ELIGIBLE
         -> DECLINED        -> REJECTED
                            -> WITHDRAWN
```

Creator-seeded third-party candidates require consent. Self-nominations supply consent as part of submission. A separate `ContestNomination` aggregate is deferred until the product needs multiple nominators, supporter thresholds, nomination history independent of a ballot option, or more sophisticated qualification workflows.

### 4. Office and term are optional election extensions

A contest is the common aggregate. Only a contest classified as an `OFFICE_ELECTION` has an office and may produce a term.

- **Office**: the role being filled, such as "President of France Community" or "Debate Club Chair."
- **Contest**: one scheduled preference event; an election is a governed subtype.
- **Result**: the finalized outcome of any contest.
- **Term**: the period during which a certified winner is displayed as the officeholder.

This distinction supports repeated elections for the same office, special elections, canceled contests, delayed certification, vacancies, and historical officeholders.

For the first release, an office may be created one-to-one with its election in the UI. A general preference contest leaves `officeId`, certification authority, and term policy absent.

### 5. Electorates are policies, not query fragments supplied by creators

Creators must choose from platform-defined electorate types. They must not provide arbitrary filters or executable rules.

Initial types:

- `ALL_LOGGED_IN_USERS`: any active authenticated member meeting the contest's assurance tier;
- `PARTY_MEMBERS`: active members of one selected party, optionally frozen at a declared cutoff.

Later types:

- `INVITE_LIST`: only explicitly invited users;
- `COMMUNITY_MEMBERS`: members of a future first-class group, community, or organization;
- `GEOGRAPHY_DECLARED`: users with a declared matching location;
- `GEOGRAPHY_VERIFIED`: users whose location meets a specified verification policy;
- composable, platform-approved criteria using AND-only policy clauses.

Country elections reveal an important limitation: a profile's free-text location is not proof of citizenship or residence. Early geographic contests should say exactly what is checked, for example "open to members who declare France as their country." They must not claim official electoral eligibility.

For `ALL_LOGGED_IN_USERS`, eligibility is evaluated when the member requests or casts a ballot. `PARTY_MEMBERS` can either be evaluated against active membership at cast time or materialized at a published cutoff; the election must disclose which rule applies. In both cases, `ContestBallot.eligibilitySnapshotJson` and `policyVersion` retain why the ballot was accepted.

### 6. Contest policy becomes immutable at publication

Draft elections can be edited. Once nominations open or the contest is published, consequential policy must be versioned and generally immutable:

- contest kind, category, and office where applicable;
- electorate rule;
- nomination rule;
- voting method and selection limits;
- schedule;
- candidate qualification rule;
- result visibility;
- quorum and tie policy;
- assurance tier;
- term dates or duration;
- methodology version.

An emergency correction should create an audited policy revision or cancel and replace the election. Quietly changing eligibility after participation begins would undermine the result.

## Proposed data model

Names below are directional and should be finalized during contract design.

### `Contest` — new common aggregate

Represents any time-bounded preference contest, including office elections.

```text
id
creatorUserId
kind                PREFERENCE | AWARD | RANKING | OFFICE_ELECTION
title, slug, description
votingMechanism     CONTINUOUS_CAMPAIGN | DISCRETE_BALLOT
ballotMethod        SINGLE_CHOICE initially; APPROVAL/RANKED later
maxSelections       initially 1
visibility          PUBLIC | UNLISTED
originLabel         PLATFORM | COMMUNITY_CREATED | VERIFIED_ORGANIZATION
status
nominationStartAt, nominationEndAt
votingStartAt, votingEndAt
electorateType      ALL_LOGGED_IN_USERS | PARTY_MEMBERS
electoratePartyId   required only for PARTY_MEMBERS
membershipCutoffAt  nullable; null means active membership at cast time
nominationPolicyJson
resultPolicyJson    typed and validated at the boundary
methodologyVersion
assuranceTier
version
createdAt, updatedAt, publishedAt
```

V1 creates only `OFFICE_ELECTION` contests with `DISCRETE_BALLOT` and `SINGLE_CHOICE`. The wider enums preserve a migration-free extension point; supporting them is not part of the first release.

The current `Election` can either be migrated to this model or retained temporarily as a compatibility facade over `Contest`. Public URLs expose office contests under `/elections` and non-office choices, rankings, and awards under `/community-votes`; `/contests` remains an internal API/persistence name and a temporary compatibility alias only.

The current `windowStart` and `windowEnd` migrate to `votingStartAt` and `votingEndAt`. `ElectionKind` should stop driving tally behavior. Existing rows backfill as:

- `PRESIDENTIAL_RANKING` -> `OFFICE_ELECTION` + platform office + `CONTINUOUS_CAMPAIGN`;
- `PARTY_LEADERSHIP` -> `OFFICE_ELECTION` + party office + `DISCRETE_BALLOT`;
- new entertainment and preference votes -> `PREFERENCE`, `AWARD`, or `RANKING` + `DISCRETE_BALLOT`.

### `ContestOption` — new universal ballot choice

```text
id
contestId
optionType          CAMPAIGN | CATALOG_ITEM | LOCAL_ENTRY
source              CREATOR | SELF_NOMINATION | THIRD_PARTY
campaignId          nullable FK
catalogItemId       nullable FK
label
description
imageMediaId        nullable
sourceSnapshotJson
admissionStatus     PROPOSED | ELIGIBLE | REJECTED | WITHDRAWN
consentStatus       NOT_REQUIRED | PENDING | ACCEPTED | DECLINED
ballotOrder
eligibilityPolicyVersion
acceptedAt, withdrawnAt, removedAt
createdAt, updatedAt
```

Exactly one source applies: campaign, catalog item, or local entry. PostgreSQL migration constraints or service invariants must enforce source/type consistency. Unique `(contestId, campaignId)` and `(contestId, catalogItemId)` constraints prevent duplicate canonical options when those references are present. Local entries use normalized-label duplicate detection and moderation rather than pretending textual identity is exact.

In V1, `optionType` is always `CAMPAIGN`, `campaignId` is required, and unique `(contestId, campaignId)` is the principal identity rule. `source`, `admissionStatus`, and `consentStatus` provide the complete initial nomination workflow without another table.

`ElectionCandidate` can migrate into `ContestOption` with `optionType = CAMPAIGN`. If separate candidacy data grows substantially, an optional one-to-one `CandidateOptionDetails` table can carry personal statement, consent evidence, qualification reasons, and office-election metadata.

### `CatalogItem` — deferred reusable subject layer

A broader preference platform will eventually benefit from reusable subjects:

```text
id
itemType            SONG | ALBUM | FILM | BOOK | GAME | PLACE | PRODUCT | PERSON | OTHER
canonicalTitle
subtitle
description
imageMediaId
canonicalMetadataJson
status              PENDING | ACTIVE | MERGED | REMOVED
createdByUserId
mergedIntoId
createdAt, updatedAt
```

For "Best 1960s song," catalog metadata could include artist and release year, while category facets carry music, song, genre, and era. Neither catalog nor `LOCAL_ENTRY` options ship in V1. The preference-contest release should begin with local text/media options; add catalog reuse only when observed duplicates and cross-contest discovery justify its governance cost.

### `ContestNomination` — deferred

This table is intentionally not part of V1. It becomes useful when nominations must exist independently of ballot options.

```text
id
contestId
contestOptionId     nullable until a new proposal is admitted/deduplicated
nominatorUserId
proposedType        CAMPAIGN | CATALOG_ITEM | LOCAL_ENTRY
proposedCampaignId  nullable
proposedCatalogItemId nullable
proposedLabel, proposedDescription
proposedMediaId     nullable
kind                SELF | MEMBER | CREATOR_SEEDED
status              ACTIVE | ACCEPTED | DUPLICATE | WITHDRAWN | REJECTED
requestId
createdAt, updatedAt
```

Suggested constraints:

- unique request id for retry safety;
- one active campaign/catalog nomination per `(contestId, source, nominatorUserId)`;
- duplicate nominations may support an existing option rather than create another ballot row;
- nomination history remains after an option is withdrawn or rejected;
- personal nominations require consent when the contest assigns a role or otherwise materially represents the member.

Until those capabilities are required, creating or self-nominating a candidate creates one `ContestOption` in `PROPOSED` state. That is sufficient for creator-seeded candidates, self-nomination, third-party consent, rejection, and withdrawal while avoiding a duplicate workflow aggregate.

### `ElectionOffice` — optional election-only model

Represents the position filled by an `OFFICE_ELECTION` contest.

```text
id
creatorUserId
title, slug, description
scopeType           PLATFORM | PARTY | COUNTRY | REGION | COMMUNITY | ORGANIZATION | OTHER
scopeRefId          nullable reference for a modeled Party/Community/Organization
countryCode         nullable ISO country code for descriptive geographic scope
seatCount           initially 1
status              ACTIVE | ARCHIVED
createdAt, updatedAt
```

An `OfficeElectionDetails` one-to-one record links `contestId` to `officeId` and carries certification and term policy. `scopeType` describes the office; it does not grant voter eligibility. A France-themed office contest may still be open to all logged-in users if that is what its electorate policy says.

### `ContestElector` — later, selectively materialized

The first release does not need one elector row per open user. `ALL_LOGGED_IN_USERS` is resolved dynamically. For `PARTY_MEMBERS` with a cutoff, a fixed snapshot can be materialized in this table:

```text
id
contestId
userId
status              ELIGIBLE | INELIGIBLE | REVOKED
source              PARTY_SNAPSHOT | ADMIN
eligibilitySnapshotJson
decidedAt
```

Unique `(contestId, userId)`. This model can later support invite lists and community/group rolls.

### `ContestBallot` / `ContestSelection` — harden and generalize

```text
ContestBallot
  id, contestId, voterId, requestId
  status             CAST | QUARANTINED | REJECTED | VOIDED
  assuranceTier, policyVersion
  eligibilitySnapshotJson, riskDecisionJson, policySnapshotJson
  castAt

ContestSelection
  id, ballotId, contestOptionId, rank nullable
```

For the first release, ballots are final after casting. If revision is later supported, use append-only ballot revisions; never overwrite original selections.

The ballot transaction must atomically:

1. lock or otherwise serialize `(contestId, voterId)`;
2. verify contest status and server time;
3. verify authentication and either active-account or selected-party eligibility;
4. apply trust/risk policy;
5. validate ballot method, count, and duplicate selections;
6. verify every selected option belongs to the contest and remains eligible;
7. create the ballot and selections;
8. record an audit event and publish a domain event.

Database constraints should ensure each selection's option belongs to the same contest as its ballot. The current separate `ElectionVote` foreign keys do not alone enforce that cross-election invariant; the general model should use composite keys or an equivalent database constraint.

### `ContestResultSnapshot` and `ContestResultRow` — new

```text
ContestResultSnapshot
  id, contestId, resultState, methodologyVersion
  eligibleVoterCount nullable, ballotsCast, validBallots, invalidBallots
  quorumMet, generatedAt, finalizedAt, finalizedByUserId
  supersedesId, adjustmentReasonCode

ContestResultRow
  snapshotId, contestOptionId
  rank, voteCount, outcome   WINNER | FINALIST | NOT_SELECTED | TIED | EXCLUDED
```

Live provisional results may be cached projections. Finalized snapshots are immutable and are the source for historical display. An office election can additionally certify one of these snapshots and use it to create a term.

### `OfficeTerm` — new

```text
id
officeId
sourceElectionId
electionCandidateId
campaignId
startsAt, endsAt
status             SCHEDULED | ACTIVE | COMPLETED | VACANT | REVOKED
resultSnapshotId
createdAt, updatedAt
```

Keeping `campaignId` and an election-time snapshot makes historical terms durable even if the live campaign later changes its name or image.

## Contest lifecycle and timers

Recommended lifecycle:

```text
DRAFT
  -> NOMINATIONS_SCHEDULED
  -> NOMINATIONS_OPEN
  -> QUALIFICATION
  -> VOTING_SCHEDULED
  -> OPEN
  -> CLOSED
  -> UNDER_REVIEW
  -> CERTIFIED
  -> ARCHIVED

Any pre-certification state -> CANCELED
```

Not every contest needs a long qualification or review period, but skipping a phase should be an explicit policy decision.

The same lifecycle applies to entertainment and office contests; only certification and term events are election-specific. The UI should derive countdowns from server timestamps, not local mutable timers. A scheduler/worker should perform transitions and publish idempotent events such as:

- `contest.nominations_opened`;
- `contest.nominations_closed`;
- `contest.voting_opened`;
- `contest.voting_closed`;
- `contest.results_generated`;
- `contest.result_finalized`;
- `election.result_certified` for office elections;
- `office.term_started`;
- `office.term_ended`.

Read paths should still enforce effective time boundaries if a job is late. A delayed worker must not permit a ballot after `votingEndAt`, and repeated jobs must not repeat notifications, snapshots, or term creation.

For V1 office elections, closing starts a short, disclosed review window. When that window expires without a hold, the scheduler automatically creates the immutable finalized snapshot. Certification is a separate authority action; no `OfficeTerm` exists until certification succeeds.

## Categorization and taxonomy

The current `Topic` hierarchy is civic and issue-oriented. A general preference platform needs broader classification without turning one tree into a mixture of unrelated meanings.

Recommended approach:

- retain `Topic` for civic issues and positions;
- add a general `TaxonomyTerm` system for contest and catalog discovery;
- allow multiple named facets rather than forcing every attribute into one parent/child tree;
- distinguish platform-managed terms from creator tags;
- normalize aliases and merge duplicates without rewriting historical snapshots.

Suggested taxonomy dimensions:

```text
DOMAIN       Politics | Music | Film | Books | Games | Food | Travel | Sports | Technology | Other
CATEGORY     Song | Album | Film | Novel | Destination | Product | Office | ...
GENRE        Soul | Rock | Jazz | Comedy | Science Fiction | ...
ERA          1960s | 1970s | Contemporary | ...
GEOGRAPHY    Global | Country | Region | City | ...
AUDIENCE     Platform-wide | Party | future community/group
```

`ContestTaxonomyTerm` categorizes the contest; `CatalogItemTaxonomyTerm` or `ContestOptionTaxonomyTerm` categorizes reusable subjects or contest-local options. The "Best 1960s song" example could be classified as:

```text
DOMAIN: Music
CATEGORY: Song
ERA: 1960s
optional GENRE: Soul
AUDIENCE: Platform-wide
```

Taxonomy affects discovery, browsing, search, recommendations, moderation routing, and analytics. It must not silently decide voter eligibility. A music contest categorized "United Kingdom" is not automatically limited to UK voters.

Initial creation should require one managed domain and category, with optional creator tags. Free-form tags should be rate-limited and moderated. Deeper catalog normalization, external identifiers, and contributor editing can follow after usage demonstrates the need.

This broad taxonomy is a V2 preference-contest requirement. V1 office elections need only a small controlled office/scope classification plus existing party and geography labels. The team should not build the full music/film/product taxonomy before arbitrary options ship.

## Nominee and option experience

### Nomination flow

1. A logged-in creator seeds proposed campaign candidates and may enable self-nomination; once public, members can nominate additional campaigns from the election Record.
2. The unique `(contestId, campaignId)` rule prevents duplicate candidates.
3. A third-party nominee receives a notification and sees the election under **Election invitations** on their own campaign profile.
4. The nominee accepts or declines; self-nomination records consent immediately.
5. Admission is automatic or sent to the authorized reviewer according to the locked policy.
6. An eligible candidate can add an election-specific statement and later withdraw.
7. Material status changes create notifications and audit events.

Being nominated should not force a user to campaign for an unwanted office. Creator-seeded and other third-party nominations therefore require explicit consent. Future songs or places have no consent state, though their options will still need moderation and rights-safe media handling.

### Candidate profile UI

One profile may participate in many elections. Rendering every possible action as a separate hero button will quickly overwhelm the candidate headquarters and require many eligibility requests. General contests that reference the campaign may also appear here if their visibility and consent policy allow it.

Recommended profile treatment:

- retain the primary **Vote for president** CTA for the platform election;
- add a **Contests and elections** module that lists the campaign's relevant appearances;
- prioritize open contests where the viewer is eligible and has not voted;
- show at most two or three inline rows, then "View all elections";
- label each action with its context: "Vote for Maya in Community Chair";
- show `Nominated`, `Awaiting consent`, `On ballot`, `Voting open`, `Winner`, or `Term holder` states;
- batch-fetch viewer action state for the visible campaign rather than mounting one independent eligibility query per button.

Compact layout:

```text
[ Vote for President ]

Contests and elections

Community Chair        Voting open     [Vote]
Texas Representative   On ballot       [View]
Party Treasurer        Nominated       [Respond]

View all
```

Suggested read model:

```text
GET /campaigns/{campaignId}/election-participations
  -> election summary
  -> candidacy status
  -> current phase and next transition
  -> viewer canNominate / canVote / hasVoted
  -> result or term status
```

The profile module is discovery and context, not the full ballot. Its `[Vote]` action navigates to the election Record; it does not cast directly from the profile. The election Record remains the canonical voting interface and the place to review the office, rules, electorate, full candidate field, results, and methodology. From there, the reusable Vote/Response Overlay confirms the final single-choice ballot.

Future non-campaign options remain rows or cards within the canonical contest Record. They do not receive standalone pages merely because they have separate domain records. A reusable catalog subject page should be introduced only when cross-contest history, discovery, or metadata makes it independently useful.

## Contest creation and management UI

Use an extensible surface system. A surface is a reusable interaction shell with a behavioral contract; it does not need to own a route-level page. A surface may be full-page, embedded, modal, overlay, or composed into a larger operational workspace when it owns meaningful layout, navigation, validation, state, permissions, or completion behavior.

The reusable surface vocabulary is:

- `Collection`: browse, search, filter, sort, and act on sets of entities;
- `Record`: inspect and act on one entity in context;
- `Flow`: complete a guided multi-step process with progress, persistence, and completion behavior;
- `Form`: perform dense direct creation or editing with validation, permissions, concurrency, and save state;
- `Capture`: acquire, preview, process, retry, and submit specialized media;
- `Session`: participate in a live stateful experience;
- `Vote/Response Overlay`: make and confirm a focused lightweight response without adopting the full behavior of a Flow.

This vocabulary is extensible. A new surface is justified by a distinct reusable behavioral contract, not by whether it has a route or by a fixed numeric limit. New entity-specific pages that merely duplicate an existing surface contract are still prohibited.

For elections:

- `Collection` handles election discovery, election invitations, elections created by the viewer, and election history;
- `Record` is the canonical election experience containing candidates, rules, electorate, schedule, voting state, results, certification, and current term where applicable;
- `Flow` guides initial election creation, self-nomination, creator-seeded candidacy, and candidate consent/decline/withdrawal;
- `Form` handles direct draft editing and dense election configuration after the guided creation path has established the aggregate;
- `Capture` later handles election-linked campaign videos and preference-option media, including acquisition and processing state;
- `Session` optionally hosts election-linked debates, town halls, or election-night events;
- `Vote/Response Overlay` confirms the final simple single-choice ballot from the election Record.

**Admin Dashboard** is an operational composition, not a primitive surface. It composes `Collection`, `Record`, `Form`, status panels, audit views, and shared commands for creator management, candidate admission, moderation, review holds, certification, and audits.

Surface reuse must preserve one application command per domain operation. Flow, Form, Overlay, Admin Dashboard, and any compact action call the same command and validation path rather than implementing separate election rules.

This proposal ratifies the replacement of the repository's former "exactly six surfaces" rule. `04_FRONTEND_ARCHITECTURE.md`, `CLAUDE.md`, and related architecture guidance now document an extensible contract-based surface system.

Avoid separate Option, Office, Result, and Term pages in V1. These are domain records rendered as sections of the election Record:

```text
Election Record
├── Office and status
├── Schedule and countdowns
├── Rules and electorate
├── Candidate field
├── Vote action
├── Results and methodology
└── Certification and term
```

Introduce a standalone route for one of these records only after it has independent discovery, navigation, or management value that cannot be expressed clearly within the election Record or a related Collection.

Suggested V1 creation Flow:

1. Define one office, one seat, title, description, and community/non-official scope.
2. Choose whether all logged-in users or one party's active members may vote.
3. Seed campaign candidates and choose whether self-nomination is open.
4. Set nomination/consent, voting, review, certification, and term dates.
5. Set quorum and an approved tie policy; results are hidden until close.
6. Review candidate/electorate launch gates and authority assignments.
7. Preview the public election and plain-language methodology.
8. Publish and lock policy.

Ballot method is fixed to single choice in V1. Preference-contest type, text/media options, user-defined taxonomy, and catalog selection do not appear in this Flow until the later product release.

Creator management needs:

- draft editing and cancelation;
- view the selected electorate policy and party cutoff state;
- candidate admission review;
- candidate/option withdrawal and duplicate handling;
- status and timer overview;
- provisional results subject to result-visibility policy;
- dispute/hold requests and result-status visibility; finalization and certification remain outside creator control;
- audit history.

Contest creators should not be able to inspect individual secret ballots. Creator authority, office-election certification authority, and platform moderation authority must be separate permissions even when one user happens to hold more than one role.

## Results, privacy, and terms

Every contest must declare:

- whether results are hidden until close, delayed, or shown live;
- whether ballots are public, private to the platform, or pseudonymous;
- the minimum display threshold;
- quorum, if any;
- tie handling;
- finalization authority, and certification authority only for office elections;
- methodology version;
- for office elections, whether a term is created automatically from certification.

Initial recommendation:

- ballot identity is private to the platform;
- aggregate results remain hidden until voting closes;
- a minimum count is required before detailed breakdowns appear;
- one-winner plurality with a declared tie policy;
- ordinary UGC results are finalized, not politically "certified";
- V1 office-election results require an independent, non-candidate certifier and remain visibly labeled community-created;
- platform moderators can quarantine or cancel but do not silently rewrite totals;
- adjustments create a superseding snapshot and public reason category.

Terms should display the officeholder, source election, result status, and start/end times. If certification is delayed beyond the intended term start, policy must say whether the prior holder continues, the office is vacant, or the winner's term starts late.

## Discovery and information architecture

The contest directory should support:

- open for nominations;
- voting now;
- upcoming;
- awaiting finalization or, for elections, certification;
- completed;
- contests the viewer can vote in;
- contests where the viewer or one of their nominations is on the ballot;
- contests created by the viewer;
- domain, category, era, genre, party electorate, office, creator/origin, and assurance filters.

V1 implements status, voter-eligibility, party, office/scope, and creator/origin filters. Domain, era, genre, and other preference facets arrive with the preference-contest release.

Public cards should always show:

- contest title, domain/category, and office when applicable;
- origin label;
- current phase and next deadline;
- electorate summary;
- option count;
- result visibility;
- community/platform origin label and election certification where applicable.

Country and region are facets of scope or taxonomy, not separate contest kinds. Music, film, and other domains are likewise taxonomy terms rather than schema enums that require migrations every time the platform broadens.

## Authority, cold start, and conflicts of interest

### Authority model

Creating a contest must not imply unrestricted control over its outcome. V1 should separate these capabilities:

| Capability | Trusted creator | Candidate | Independent certifier/platform |
|---|---:|---:|---:|
| Edit draft rules and schedule | Yes | No | Override with audit |
| Seed proposed candidates | Yes | Self-nominate if enabled | Yes |
| Accept personal candidacy | N/A unless nominated | Own candidacy only | No |
| Admit/reject proposed candidates | Yes, under locked policy | No | Override with reason/audit |
| View individual ballot identity or selections | No | No | Restricted trust/safety access only |
| Change rules after publication | No | No | Cancel/replace or audited emergency revision only |
| Alter totals | No | No | Never; adjustments create a superseding snapshot |
| Place result on review hold | Request only | Request only | Yes |
| Finalize result after review window | Automatic scheduler | No | May hold/release |
| Certify officeholder and create term | No by default | No | Designated non-candidate authority |

The safest V1 rule is that a contest creator cannot also be a candidate or certifier in the same election. If product needs eventually require creator-candidates, they must lose candidate-admission and certification powers for that contest and an independent authority must take over.

Every authority assignment and consequential action is public at an appropriate summary level and fully retained in the audit log.

### Cold-start safeguards

Nomination-based elections can reach their voting window with too few accepted candidates or too small an electorate. The product must define this before launch rather than improvising after ballots exist.

Recommended V1 rules:

- creators seed an initial candidate field; optional self-nomination broadens it;
- voting cannot open with fewer than two `ELIGIBLE` and consented candidates;
- nomination closes before voting begins, leaving a qualification/consent buffer;
- candidates with pending consent at the deadline do not appear on the ballot;
- a party election must disclose the eligible member count or an honest thresholded approximation before publication;
- very small party electorates are rejected or shown only aggregate outcomes that preserve ballot privacy;
- the creator receives escalating warnings before a candidate, electorate, or nomination deadline fails its launch gate;
- a contest that misses a launch gate is automatically postponed once under a declared policy or canceled—never silently opened with an invalid field;
- quorum is fixed before publication; failure produces `QUORUM_NOT_MET`, no elected winner, and no term;
- low participation above quorum remains a valid but visibly low-participation result;
- the platform does not add synthetic candidates, nominations, voters, or engagement to make a contest appear active.

Useful preflight states include `NEEDS_CANDIDATES`, `AWAITING_CONSENT`, `ELECTORATE_TOO_SMALL`, and `READY_TO_SCHEDULE`. These can be derived rather than added to the core lifecycle enum.

## Moderation, abuse, and governance

UGC contests create new abuse modes: non-consensual personal nominations, impersonation, misleading claims of official authority, exclusionary eligibility rules, harassment through titles/descriptions, duplicate contests/options, ballot brigading, copyright-infringing media, unsafe product claims, and creator manipulation.

Minimum controls:

- active, sufficiently established campaigns for campaign-backed options;
- rate limits on contest creation, option creation, and nominations;
- nominee consent by default for third-party nominations;
- report actions on contest, office, nomination, catalog/local option, and candidate entry;
- reserved words and visual treatment for "official," "certified," country offices, and platform-owned contests;
- clear creator identity and origin label;
- no access to individual secret ballots;
- audited qualification, removal, cancellation, adjustment, finalization, and certification;
- platform authority to suspend discovery or voting while preserving evidence;
- retention rules for completed and canceled contests;
- trust/assurance requirements proportional to consequence.

A free-for-all rules editor should not ship. Policy templates make contests understandable, enforceable, and comparable. User-uploaded option imagery must go through the existing media/moderation path; creators should prefer descriptive metadata or platform-safe references rather than uploading copyrighted cover art.

## API and event direction

Likely command surface:

```text
POST   /contests
PATCH  /contests/{id}
POST   /contests/{id}/publish
POST   /contests/{id}/cancel

POST   /contests/{id}/options              V1 payload requires campaignId
POST   /contests/{id}/self-nomination      creates a proposed campaign option
POST   /contests/{id}/options/{id}/consent
POST   /contests/{id}/options/{id}/decline
POST   /contests/{id}/options/{id}/admit
POST   /contests/{id}/options/{id}/reject
POST   /contests/{id}/options/{id}/withdraw

GET    /contests/{id}/eligibility
POST   /contests/{id}/ballots
GET    /contests/{id}/results
POST   /contests/{id}/finalize
POST   /contests/{id}/certify       office elections only
GET    /campaigns/{id}/contest-participations
GET    /users/me/contest-inbox

GET    /taxonomy/terms
GET    /catalog/items
POST   /catalog/items               later/governed capability
```

Existing `/elections` reads can remain as compatibility routes restricted to `OFFICE_ELECTION` contests, including the special continuous presidential behavior.

V1 has no standalone nomination resource. The later preference/threshold nomination product can add `/contests/{id}/nominations` without changing ballot or result contracts.

Every consequential command needs an idempotency key or optimistic version where appropriate, stable error codes, an audit event, and an outbox event.

Useful stable error codes include:

- `CONTEST_NOT_OPEN`;
- `NOMINATIONS_NOT_OPEN`;
- `NOMINATION_NOT_ALLOWED`;
- `OPTION_CONSENT_REQUIRED`;
- `OPTION_NOT_ELIGIBLE`;
- `OPTION_DUPLICATE`;
- `VOTER_NOT_ELIGIBLE`;
- `BALLOT_ALREADY_CAST`;
- `BALLOT_SELECTION_INVALID`;
- `CONTEST_POLICY_LOCKED`;
- `RESULT_NOT_VISIBLE`;
- `QUORUM_NOT_MET`.

## Recommended release plan

### Phase 0 — decisions and threat model

- Ratify terminology: contest, option, office, election, nomination, candidacy, result, term.
- Decide who can create contests at launch.
- Decide whether third-party nominations are permitted.
- Confirm the initial electorates: all logged-in active users or members of one selected party.
- Define the small controlled office/scope classifications; defer general preference taxonomy.
- Choose ballot privacy, result timing, quorum, and tie defaults.
- Define UGC origin and non-official labeling.
- Threat-model creator abuse, brigading, and candidate harassment.

### Phase 1 — schema and contracts

- Add contest, campaign-backed option, creator, policy, schedule, result snapshot, office, and term models.
- Store proposal source, admission state, and consent state directly on `ContestOption`; do not add `ContestNomination` yet.
- Backfill existing presidential and party election rows.
- Add database and service invariants for cross-contest selections and one ballot per voter.
- Define API schemas, commands, policy versions, errors, and domain events.
- Keep current presidential endpoints compatible.

### Phase 2 — controlled platform/admin office elections

- Build the creation Flow behind an admin or feature flag.
- Build a reusable election Form for direct draft editing and dense post-creation configuration.
- Build one canonical election Record with candidates, rules, schedule, ballot entry, results, certification, and term sections.
- Use the Vote/Response Overlay to confirm the single-choice ballot from that Record.
- Build election discovery, election invitations, creator elections, and history as Collection compositions.
- Build creator management, admission, moderation, certification, and audits as an Admin Dashboard composition of Collection, Record, Form, status panels, audit views, and commands.
- Support one office, one seat, campaign-backed candidates, and single-choice ballots only.
- Support `ALL_LOGGED_IN_USERS` and `PARTY_MEMBERS` electorates.
- Support creator-seeded campaign candidates plus optional self-nomination.
- Require consent for every third-party nominee.
- Enforce minimum candidate/electorate gates and quorum behavior.
- Add scheduler-driven phases and immutable finalized snapshots.
- Add independent certification and create a term only after certification.
- Do not add standalone Option, Office, Result, or Term routes.
- Exercise the system with platform-created non-presidential office elections.

### Phase 3 — limited UGC beta

- Allow trusted or invited creators.
- Add creator dashboard, election invitations, campaign contest module, and office/scope discovery filters.
- Add rate limits, reports, origin labels, and moderator controls.
- Measure candidate-field health, electorate size, participation, disputes, conflicts, abuse, and support load.

### Phase 4 — richer general preference contests

- Add `LOCAL_ENTRY` text/media options and non-office result finalization.
- Reuse Capture for preference-option media acquisition and processing rather than adding ad hoc upload controls.
- Add initial managed domains/categories and moderation for arbitrary options.
- Add duplicate detection appropriate to contest-local entries.
- Exercise the system with examples such as "Best 1960s song."

### Phase 5 — richer constituencies, catalog, and ballots

- Add reusable catalog items only after duplicates become a demonstrated problem.
- Community/group membership beyond parties.
- Explicit geographic policy with honest assurance labels.
- Recurring offices and special elections.
- Approval or ranked-choice ballots, only with dedicated tally methods and tests.
- Organization-managed certification and verified-origin labels.
- Richer taxonomy facets and responsible recommendation signals.

## Acceptance criteria for the first UGC release

- A logged-in member can create and publish a one-office, one-seat election from an approved policy template.
- A creator can choose exactly `ALL_LOGGED_IN_USERS` or `PARTY_MEMBERS` with one party.
- The server controls all contest phase transitions and rejects actions outside their time windows.
- Every option is backed by a real active campaign; no text/media or catalog options are accepted in V1.
- A campaign may be proposed in multiple elections without duplicating its profile.
- A third-party nominee cannot become votable without required consent.
- Only an `ELIGIBLE` contest option can receive a ballot selection.
- Only an eligible voter can cast, and no voter can cast more than one final ballot.
- Ballot rules and option/electorate membership are enforced atomically on the server.
- Contest policy cannot be silently changed after publication.
- The result UI distinguishes provisional, under-review, adjusted, finalized, and election-certified states as applicable.
- Closing begins a disclosed review window and the scheduler finalizes automatically unless an authorized hold exists.
- A certified office-election result creates at most one term and retains the source snapshot.
- Candidate profiles present multiple contest contexts without obscuring the main presidential action.
- The primary profile CTA remains `Vote for President`; other elections appear only in the compact contextual module.
- Voting occurs canonically on the election Record and uses the Vote/Response Overlay for confirmation.
- Election creation, nomination, and candidacy response use Flow compositions.
- Direct draft editing and dense election configuration use the reusable Form surface.
- Creator administration uses an Admin Dashboard composition of Collection, Record, Form, status panels, audit views, and shared commands.
- Later election video and preference-option media acquisition reuse Capture.
- Surfaces are selected by behavioral contract rather than whether they own a route; the architecture does not enforce a fixed surface count.
- Options, office, results, and term render within the election Record and have no standalone V1 pages.
- UGC contests are unmistakably labeled as community-created and elections as non-official where applicable.
- Voting cannot open with fewer than two eligible, consented candidates or an electorate below the configured privacy floor.
- Quorum failure creates no winner or term.
- Creators and candidates cannot inspect individual ballots or alter totals.
- A creator cannot also act as candidate or certifier in the same V1 election.
- Creator and moderator actions are audited; secret ballot identity is not exposed to creators.
- Existing continuous presidential voting and term results behave exactly as before.

## Discussion decisions still needed

1. **Trusted creators:** what account age, assurance, moderation history, or manual approval grants V1 creation access?
2. **Self-nomination:** enabled by default, creator-selectable, or required for every election?
3. **Creator conflicts:** is the recommended prohibition on creator-candidates absolute in V1?
4. **Party cutoff:** membership at ballot time or a fixed published cutoff by default?
5. **Ballot retention:** how long may restricted trust/safety staff access ballot identity, and under what audit policy?
6. **Review window:** how long after close, and which evidence permits an authorized hold?
7. **Certification authority:** platform staff, designated trusted users, party officers, or a policy-dependent choice?
8. **Ties:** runoff, no winner, or one platform-approved deterministic rule in V1?
9. **Cold start:** what are the exact candidate minimum, electorate privacy floor, quorum default, and one-time postponement duration?
10. **Term policy:** fixed dates or duration, and what happens while certification is delayed?

## Recommendation for discussion

Approve the general `Contest` architecture with campaign elections as the first governed subtype: logged-in creators, one office and seat, campaign-backed options, creator seeding plus public nomination and optional self-nomination, third-party consent, single-choice final ballots, all-logged-in or one-party electorates, hidden-until-close results, automatic finalization after review, independent certification, and a term only after certification. Preference, award, and ranking contests reuse the same public Record and accept local text options directly while nominations or voting are open.

The trusted-creator release now includes contest-local text options and a controlled category taxonomy. Continue to defer uploaded-media options, catalog entities, arbitrary eligibility rules, arbitrary groups, official-government claims, ranked-choice ballots, public ballot identity, and unrestricted creation. Add reusable catalog entities only after duplicate subjects become a real operational problem.
