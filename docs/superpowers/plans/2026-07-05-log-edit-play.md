# Log Edit Play Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a blue pencil (edit) button next to the trash in the play-history swipe, opening a modal to change a play's album, date, and/or time.

**Architecture:** Single-file PWA (`index.html`). The swipe action zone doubles to 128px (pencil at `right:64px`, trash stays at `right:0`). Editing uses delete+recreate (tombstone old id + new play with new id, edited `ts`, original `userId`) because `mergePlays` dedupes by id with no content-level conflict resolution. `DB.plays` is re-sorted by `ts` on save so the row lands in chronological position immediately. Modal reuses existing `.moverlay`/`.modal`/`.field`/`.finput` patterns and `openModal()`/`closeModal()` (index.html:3788-3797).

**Tech Stack:** Vanilla JS + CSS, no build, no automated tests. Manual verification on `http://localhost:8123` (mandatory port).

**Spec:** `docs/superpowers/specs/2026-07-05-log-edit-play-design.md`

**Branch:** `log-swipe-shrink` (continues the swipe-shrink work; APP_VERSION bumps once at the end for both changes).

---

### Task 1: CSS — pencil button + 128px action zone

**Files:**
- Modify: `index.html` CSS block `/* ── LOG SWIPE TO DELETE ── */` (~line 451)

- [ ] **Step 1: Add `.log-edit` rules and widen the swiped state**

After the `.log-del svg{...}` line, add:

```css
.log-edit{position:absolute;right:64px;top:0;bottom:0;width:64px;
  background:#0a1f3a;color:#5292e0;display:flex;align-items:center;justify-content:center;
  cursor:pointer;transition:background .15s;}
.log-edit:hover{background:#10305a;}
.log-edit svg{width:20px;height:20px;fill:none;stroke:#5292e0;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;}
```

Change the swiped state from:

```css
.log-item.swiped{margin-right:64px;}
```

to:

```css
.log-item.swiped{margin-right:128px;}
```

- [ ] **Step 2: Commit**

```bash
git add index.html
git commit -m "feat(log): estilos del botón editar (lápiz azul) en el swipe"
```

### Task 2: HTML — edit-play modal + pencil in each row

**Files:**
- Modify: `index.html` — modal markup after the `EDIT VINYL MODAL` block (`</div>` closing `#editModal`, ~line 979)
- Modify: `index.html` — `renderLog()` row template (~line 3581-3599)

- [ ] **Step 1: Add the modal markup**

Insert after the closing `</div>` of `#editModal` (before the `CONFIRM PLAY MODAL` comment):

```html
<!-- ══════════════════════════════════════════
     EDIT PLAY MODAL
══════════════════════════════════════════ -->
<div class="moverlay" id="logEditModal">
<div class="modal">
  <div class="mhandle"></div>
  <div class="mtitle">Editar escucha</div>
  <div class="msub">Cambia el álbum, la fecha o la hora</div>
  <div class="field"><label>Álbum</label><select id="lepVinyl" class="finput"></select></div>
  <div class="field"><label>Fecha</label><input type="date" id="lepDate" class="finput"></div>
  <div class="field"><label>Hora</label><input type="time" id="lepTime" class="finput"></div>
  <div class="macts">
    <button class="btn btn-s" onclick="closeModal('logEditModal')" style="flex:.5">Cancelar</button>
    <button class="btn btn-p" onclick="saveEditPlay()">Guardar</button>
  </div>
</div>
</div>
```

- [ ] **Step 2: Add the pencil to each log row**

In `renderLog()`, next to the `trash` const (~line 3581), add:

```js
const pencil=`<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M10.5 1.5l2 2L5 11l-2.7.7L3 9l7.5-7.5z" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
```

In the row template, insert the pencil div before the `.log-del` div:

```html
<div class="log-wrap" data-playid="${h(p.id||p.ts)}">
  <div class="log-edit" data-playid="${h(p.id||p.ts)}">${pencil}</div>
  <div class="log-del" data-playid="${h(p.id||p.ts)}">${trash}</div>
  ...
```

- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "feat(log): modal de editar escucha y lápiz en cada fila"
```

### Task 3: JS — DB.editPlay + modal logic + swipe wiring

**Files:**
- Modify: `index.html` — `DB` object, after `deletePlay` (~line 1377)
- Modify: `index.html` — after `confirmDeletePlay()` (~line 3611)
- Modify: `index.html` — `initLogSwipe()` (~line 3613)

- [ ] **Step 1: Add `DB.editPlay` after `deletePlay`**

```js
editPlay(playId,{vinylId,ts}){
  const old=this.plays.find(p=>p.id===playId);
  if(!old) return false;
  this.deletePlay(playId);
  const p=this.plays;
  p.push({id:Date.now()+'_'+Math.random().toString(36).slice(2,7),vinylId,ts,userId:old.userId});
  p.sort((x,y)=>x.ts.localeCompare(y.ts));
  this.plays=p;
  return true;
},
```

(Same id format as `addPlay`; `deletePlay` writes the tombstone `{id, ts:now}`; the sort keeps the edited row in chronological position before the next sync.)

- [ ] **Step 2: Add modal open/save functions after `confirmDeletePlay`**

```js
let _editPlayId=null;
function openEditPlay(playId){
  const p=DB.plays.find(x=>x.id===playId);
  if(!p) return;
  _editPlayId=playId;
  const vs=[...DB.vinyls].sort((a,b)=>(a.artist+' '+a.album).localeCompare(b.artist+' '+b.album,'es'));
  document.getElementById('lepVinyl').innerHTML=vs.map(v=>
    `<option value="${v.id}"${v.id===p.vinylId?' selected':''}>${h(v.artist)} — ${h(v.album)}</option>`
  ).join('');
  const dt=new Date(p.ts),pad=n=>String(n).padStart(2,'0');
  document.getElementById('lepDate').value=`${dt.getFullYear()}-${pad(dt.getMonth()+1)}-${pad(dt.getDate())}`;
  document.getElementById('lepTime').value=`${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
  document.getElementById('lepDate').dataset.secs=pad(dt.getSeconds());
  openModal('logEditModal');
}
function saveEditPlay(){
  const d=document.getElementById('lepDate').value;
  const t=document.getElementById('lepTime').value;
  const vinylId=parseInt(document.getElementById('lepVinyl').value);
  if(!d||!t||isNaN(vinylId)) return;
  const dt=new Date(`${d}T${t}:${document.getElementById('lepDate').dataset.secs||'00'}`);
  if(isNaN(dt.getTime())) return;
  if(!DB.editPlay(_editPlayId,{vinylId,ts:dt.toISOString()})) return;
  closeModal('logEditModal');
  renderLog();
  updateCounters();
  updateBadges();
  showToast('Escucha actualizada');
  if(GH.ok) syncNow();
}
```

(Seconds of the original `ts` are preserved via `dataset.secs` so editing only the album barely shifts ordering. `openEditPlay` reads `DB.plays` directly: dev-fixture plays from `viewPlays()` aren't editable, same as deletion.)

- [ ] **Step 3: Wire the pencil in `initLogSwipe()` and scale the thresholds**

In `initLogSwipe()`, after the `delBtn` block, add:

```js
const editBtn=wrap.querySelector('.log-edit');
if(editBtn){
  editBtn.addEventListener('click',e=>{
    e.stopPropagation();
    item.classList.remove('swiped');
    openEditPlay(playId);
  });
}
```

In `onMove`, change the clamp from:

```js
dx=Math.min(0,Math.max(-80,cx-startX));
```

to:

```js
dx=Math.min(0,Math.max(-144,cx-startX));
```

In `onEnd`, change the snap threshold from `if(dx<-32){` to:

```js
if(dx<-64){
```

- [ ] **Step 4: Manual smoke test on localhost:8123**

Server already running from the worktree (`python -m http.server 8123`). Reload `http://localhost:8123` (and phone via `http://192.168.1.41:8123`, seeded). Verify:

1. Swipe reveals pencil (blue, left) + trash (red, right); row shrinks 128px; disc/date/text all visible.
2. Opens past ~64px of drag, closes below; tap-to-close and one-open-at-a-time still work.
3. Pencil closes the swipe and opens the modal with current album/date/time preloaded.
4. Change only the time → row updates in place (or reorders if crossing neighbors).
5. Set an old date → row moves to its chronological position immediately.
6. Change the album → new cover and texts in the row.
7. Cancelar changes nothing; delete flow unchanged.
8. Empty date or time → Guardar does nothing (no crash).

Expected: all pass; no console errors.

- [ ] **Step 5: Commit**

```bash
git add index.html
git commit -m "feat(log): editar escucha (álbum/fecha/hora) vía borrar+recrear con sync"
```

### Task 4: Bump APP_VERSION (covers swipe shrink + edit)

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
