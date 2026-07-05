# Log swipe-to-delete: shrink instead of slide

**Date:** 2026-07-05
**Scope:** `index.html` (CSS + `initLogSwipe()`), `sw.js` (APP_VERSION bump)

## Problem

In the play history (log), swiping an entry left reveals the trash button by
translating the whole row `translateX(-64px)`. The left edge (disc image) ends
up off-screen.

## Design

Replace the translation with a width reduction via `margin-right`, so the row
compresses in place and all content stays visible:

- `.log-item.swiped` → `margin-right:64px` (replaces `transform:translateX(-64px)`).
- Base `.log-item` rule → transition `margin-right` instead of `transform`.
- During drag in `initLogSwipe()` → `item.style.marginRight = (-dx)+'px'`
  (replaces `item.style.transform='translateX(...)'`); reset `marginRight`
  instead of `transform` on release.

The existing flex layout absorbs the shrink: `.log-info` has `flex:1;min-width:0`
with ellipsis on the album title, and `.log-disc` / `.log-time` are
`flex-shrink:0`, so only the text compresses; disc and date remain visible.

Behavior otherwise unchanged: 5px axis lock, -32px snap threshold, -80px drag
clamp, tap-to-close, one-open-at-a-time, confirm dialog on trash tap.

## Rationale

- Smallest possible change (2 CSS lines + ~3 JS lines).
- Live text compression during the drag matches the final state — no visual jump.
- `margin-right` animation causes per-frame reflow (not compositor), but a
  single 2-line row is trivially cheap, including on mobile.

Alternatives rejected: hybrid translate-then-shrink (visual jump on release),
`scaleX` (distorts content).

## Verification

Manual smoke test on `http://localhost:8123`: drag left (text compresses live,
disc stays visible), snap open past threshold, snap closed below it, tap to
close, delete flow, mouse fallback on desktop. Bump `APP_VERSION` in `sw.js`
before deploying.
