# Candidate profile handle namespace migration

## Canonical route

Candidate profiles use `/candidates/:handle`. Application link generation and preview canonical metadata must use this route. `/campaigns/:campaignId` remains a temporary lookup-based compatibility route and is not canonical.

## Legacy root handles

`/:handle` is compatibility behavior, not a canonical route family. A root segment receives a 308 response only after it resolves to an existing campaign. Unknown root segments return 404. Reserved application words are never treated as legacy handles.

The SPA retains the same lookup behavior for deployments where hosting-level redirects are unavailable. `apps/web/src/app/routing/legacyRedirects.ts` tracks compatibility aliases separately from canonical route definitions.

## Reserved names

Canonical top-level application words are rejected when explicitly requested as handles. If automatic handle derivation from a display name produces a reserved word, the allocator prefixes it with `user-`.

Historical campaigns whose stored handles now conflict with reserved words remain reachable at `/candidates/:handle`. Their conflicting root URL belongs to the application section and does not redirect to the campaign. Renaming those historical handles requires a separate, explicit account migration; this rollout does not silently mutate identity URLs.

## Hosting behavior

Same-origin Fastify hosting performs lookup-based 308 redirects. External CDN or hosting configurations may mirror only redirects that can preserve the known-handle check; a blanket root wildcard redirect is prohibited.
