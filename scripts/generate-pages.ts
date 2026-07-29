/**
 * Flat OpenAPI operation pages are intentionally disabled.
 *
 * Run For President uses the six-surface architecture in
 * docs/04_FRONTEND_ARCHITECTURE.md. Routes select compositions; compositions
 * configure surfaces. Do not regenerate apps/web/src/pages/.
 *
 * Coverage checklist for future compositions lives in CLAUDE.md (Phase 3).
 */
console.error(
  [
    'pages:generate is disabled for runforpresident.',
    'Use presentation/compositions + entity-configs instead of flat operation pages.',
    'See docs/04_FRONTEND_ARCHITECTURE.md.',
  ].join('\n'),
)
process.exit(1)
