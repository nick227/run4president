# Design System and Accessibility Standards

> Version 2 — additive, overwrite-safe revision

## Design objective

Achieve studio-quality output on the first implementation by constraining visual and interaction decisions before page development.

## Dominant experience rule

Design and code around the reusable surface contracts, then give the most important compositions intentional art direction.

Highest-scrutiny compositions:

1. Candidate headquarters
2. River
3. Flow
4. Capture
5. Debate Session
6. Rankings and poll results as Collection/Record compositions

Config-driven must not mean visually generic. Candidate headquarters receives a deliberate composition using shared parts.

## Visual system to lock first

- typography family and scale
- spacing scale
- content widths
- control heights and tap targets
- color roles and semantic states
- border and radius rules
- elevation policy
- icon set
- media aspect ratios
- motion duration and easing
- breakpoint behavior
- focus treatment

No route may invent local values without design-system review.

## Page hierarchy

Every screen must have:

- one dominant job
- one primary action
- clear information hierarchy
- restrained secondary actions
- visible entity state

Candidate headquarters hierarchy:

identity -> vote -> introduction -> campaign -> positions -> transparent record -> active content -> debates -> final decision

## Content-first rules

- Political content, media, answers and records are the visual centerpiece.
- Keep navigation and metadata quiet but legible.
- Avoid nested cards and dashboard density on public pages.
- Use whitespace, typography and section rhythm before decorative containers.
- Distinguish candidate-authored, member-authored and system-generated content.

## Progressive disclosure

Use inline expansion, tabs, sheets, overlays and contextual menus for secondary detail. Do not hide voting rules, anonymity, moderation state or methodology behind obscure interaction.

## Inline interaction

Prefer in-place actions for:

- vote
- quick poll response
- follow
- one-touch response
- comment entry
- sharing
- reporting
- simple editing

Use dedicated routes or full-screen surfaces for deep reading, multi-step Flow, complex Form, Capture and Session.

## Component ownership

One canonical implementation for:

- vote control
- answer control
- comment thread
- message composer
- entity identity block
- media viewer
- status indicator
- async state
- moderation action
- share action

Variants are explicit props or configuration, not copied components.

## Mobile-first

- One-column primary flow
- Bottom-reachable actions
- Full-width media
- Minimum 44x44 CSS pixel interactive targets
- No hover dependency
- Sheets instead of cramped desktop dialogs
- Preserve context and scroll when overlays open
- Desktop adds context and columns without changing task sequence

## Candidate headquarters design intent

The first viewport must feel presidential and personal without becoming parody or campaign-template theater.

Required visual emphasis:

- candidate name and “Candidate for President”
- high-quality portrait or introduction video
- active/suspended/withdrawn status
- party or Independent label
- one unmistakable Vote action
- current ranking and support in supporting hierarchy
- Message, Follow and Share as secondary actions

Avoid:

- generic social-profile cover-photo composition
- oversized scoreboard aesthetics
- equal visual weight for every statistic
- party branding overpowering candidate identity
- more than one competing primary CTA

## Transparency design

- Timestamp political records.
- Separate current state from history.
- Label self-reported and system-measured information.
- Link summaries to original evidence.
- Show methodology near results.
- Make edits, suspension and moderation states legible.
- Do not weaponize transparency through sensational styling.

## Surface states

Each component ships with designed states for:

- loading
- empty
- partial
- stale
- error
- offline
- reconnecting
- unauthorized
- disabled
- suspended
- archived
- deleted
- retrying

These states are part of design review, not engineering cleanup.

## Motion

Use motion to preserve continuity and communicate state change:

- successful vote or response
- insertion of live River item
- opening an overlay from its trigger
- message delivery
- session transition

Motion is fast, interruptible, reduced under user preference and never required to understand state.

## Accessibility target

WCAG 2.2 AA.

### Keyboard

- Every action reachable and operable by keyboard.
- Logical tab order.
- No keyboard traps.
- Flow Back, Skip and Continue have stable focus behavior.
- Session and chat provide keyboard navigation without hijacking standard text editing.

### Screen readers

- Semantic headings and landmarks.
- Clear labels for candidates, vote state, poll controls and media.
- Announce validation and async results.
- Real-time updates use restrained live regions.
- Message delivery, countdown and debate state updates are understandable without constant interruption.

### Focus management

- Overlay focus is trapped and restored.
- Route changes set focus to the primary heading or task.
- Inline edit returns focus to the edited field or action.
- Failed Flow steps focus the first invalid control.

### Media

- Captions for public video.
- Transcripts for audio and archived debates.
- Controls have text labels.
- Autoplay never begins with sound.
- Reduced-motion and pause controls are respected.

### Visual

- Contrast-compliant text and controls.
- State not conveyed by color alone.
- Text zoom and reflow supported.
- Long names, translated strings and large font settings tested.

## Realistic-content review

Design reviews use:

- long candidate names
- long political statements
- incomplete and controversial profiles
- missing media
- suspended campaigns
- large vote counts
- dense transcripts
- multi-question polls
- moderation labels
- mobile keyboards and permission failures

Placeholder-perfect data is not an acceptable quality gate.

## Design review artifacts

Every dominant composition requires, before production implementation:

- mobile first-screen design
- desktop composition
- dense realistic-content state
- empty state
- loading and partial state
- restricted or suspended state
- owner and public variants where applicable
- keyboard path
- screen-reader annotation notes
- responsive behavior notes

A polished happy-path mockup alone is not design completion.

## Candidate headquarters visual constraints

- One unmistakable primary vote action in the hero.
- Introduction media and candidate identity dominate the first viewport.
- Current campaign status is textual and structural, not badge-only.
- Transparency facts are visually distinct from candidate-authored claims.
- Party branding cannot overpower candidate identity.
- Rankings support context but do not turn the hero into a leaderboard.
- Owner controls layer onto the public composition rather than replacing it.
- Mixed activity reuses Collection behavior while preserving editorial hierarchy.

## Content and localization resilience

Layouts must tolerate long names, translated labels, large counts, missing media, long political statements, multi-line party names and right-to-left text without clipped actions or reordered meaning. Text truncation may hide secondary preview content but not status, voting rules, result methodology or moderation disclosures.
