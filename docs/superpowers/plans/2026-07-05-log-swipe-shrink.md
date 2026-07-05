# Log Swipe Shrink Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the play-history swipe-to-delete shrink the row in place (via `margin-right`) instead of translating it off-screen.

**Architecture:** Single-file PWA (`index.html`); the change swaps the animated property in the log swipe CSS block (~line 451) and in `initLogSwipe()` (~line 3613) from `transform:translateX` to `margin-right`. The existing flex layout (`.log-info` with `flex:1;min-width:0` + ellipsis; disc and date `flex-shrink:0`) absorbs the shrink so only the text compresses. `sw.js` `APP_VERSION` bumps 12.4 → 12.5 so mobiles pick up the change.

**Tech Stack:** Vanilla JS + CSS, no build, no automated tests. Verification is a manual smoke test on `http://localhost:8123` (mandatory port — PAT lives in that origin's localStorage).

**Spec:** `docs/superpowers/specs/2026-07-05-log-swipe-shrink-design.md`

---

### Task 1: Swap translateX for margin-right (CSS + JS)

**Files:**
- Modify: `index.html:454-462` (CSS block `/* ── LOG SWIPE TO DELETE ── */`)
- Modify: `index.html:3639-3664` (`onMove`/`onEnd` in `initLogSwipe()`)

- [ ] **Step 1: Update the CSS base rule and swiped state**

In the `/* ── LOG SWIPE TO DELETE ── */` block, change `.log-item` to transition `margin-right` instead of `transform`:

```css
.log-item{display:flex;align-items:center;gap:12px;padding:11px 0;
  margin-right:0;transition:margin-right .25s cubic-bezier(.4,0,.2,1);
  background:var(--bg);position:relative;border-bottom:none;}
```

(replaces the line `transform:translateX(0);transition:transform .25s cubic-bezier(.4,0,.2,1);`)

And change the swiped state:

```css
.log-item.swiped{margin-right:64px;}
```

(replaces `.log-item.swiped{transform:translateX(-64px);}`)

- [ ] **Step 2: Update the drag handler in `initLogSwipe()`**

In `onMove`, replace:

```js
item.style.transform='translateX('+dx+'px)';
```

with:

```js
item.style.marginRight=(-dx)+'px';
```

(`dx` is clamped to `[-80, 0]`, so `-dx` is a positive margin 0–80px.)

In `onEnd`, replace both occurrences of `item.style.transform='';` with:

```js
item.style.marginRight='';
```

The snap logic (`dx<-32` → add `.swiped`) stays as is.

- [ ] **Step 3: Manual smoke test on localhost:8123**

Run from `Vinilos-wrapped/`: `python -m http.server 8123` (background), open `http://localhost:8123` in a browser, go to the log (historial) view, and verify with DevTools device emulation (touch) plus desktop mouse:

1. Drag a row left: text compresses live with ellipsis; disc image and date stay fully visible; trash reveals on the right.
2. Release past ~32px: row snaps open (shrunk 64px) and stays.
3. Release before 32px: row snaps back to full width.
4. Tap an open row: it closes. Opening a second row closes the first.
5. Trash tap: confirm dialog appears; cancel leaves the play intact.
6. Vertical scroll over the list still works (axis lock intact).

Expected: no row edge ever leaves the viewport.

- [ ] **Step 4: Commit**

```bash
git add index.html
git commit -m "fix(log): swipe-to-delete encoge la fila en vez de deslizarla fuera de pantalla"
```

### Task 2: Bump APP_VERSION

**Files:**
- Modify: `sw.js:2`

- [ ] **Step 1: Bump the version**

```js
const APP_VERSION = '12.5';
```

(replaces `const APP_VERSION = '12.4';`)

- [ ] **Step 2: Commit**

```bash
git add sw.js
git commit -m "chore: bump APP_VERSION a 12.5"
```
