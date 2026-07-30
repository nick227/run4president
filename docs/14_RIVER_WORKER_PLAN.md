# River Worker Plan

> Locked 2026-07-29: chronological `RiverItem` projection; no union rewrite; no ranking.
> Launch-gate pass completed same day.

## Product semantics

`RiverItem` is a **chronological projection of public events**, not a ranked feed.

| Rule | V1 |
|---|---|
| Sort | `publishedAt DESC, id DESC` only |
| Timestamp | Source/event time — never worker processing time or lifecycle bumps |
| Weights / shuffle / diversity / personalization | No |
| Project | Explicit public content + selected milestones only |
| Never project | Individual votes, reactions, comments, DMs, private/draft activity |
| Worker | In-process poll; stopped on Fastify `onClose` (awaits in-flight batch) |
| Health | `GET /health` → `{ status, river: { polling, lastSuccessfulBatchAt, pending, failed, oldestPendingAgeMs } }` + structured `[river-worker]` logs |

## Canonical `renderKind` (`packages/db/src/riverKinds.ts`)

| Kind | Source |
|---|---|
| `post_short` | Post SHORT |
| `post_story` | Post STORY |
| `campaign_launched` | Campaign launch |
| `party_created` | Party create |
| `poll` | Poll |
| `debate` | Debate lifecycle |

Seed, live emits, and worker share these constants. PAGE posts are never projected.

## Launch gate — done

- Kind normalization + seed alignment
- Chrono-only projection (`sortAt` removed from ordering)
- Worker start/stop + minimal health
- `river-launch.test.ts` covers SHORT, STORY, poll, campaign launch, party, debate schedule→live→complete, removal, restart drain, poison-batch isolation, mixed cursor pagination, story payload on `/river`

Out of scope (unchanged): elections, endorsements, ranking, custom feeds, rebuild tooling.
