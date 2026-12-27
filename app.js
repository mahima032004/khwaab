{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// Any <img data-p="number"> gets its photo filled in
const fill = el => { for (const i of el.querySelectorAll('img[data-p]')) { const { p, size } = i.dataset; delete i.dataset.p; picUrl(p, size || 'small').then(u => { if (u) i.src = u; }); } };
const mo = new MutationObserver(() => fill(document)); mo.observe(document.body, { childList: true, subtree: true });
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const ls = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
$$('.yr').forEach(e => e.textContent = YEAR);

/* ---------- saving, in this browser only ---------- */
let dbp;
const idb = () => dbp ||= new Promise((ok, no) => { const r = indexedDB.open('khwaab', 1); r.onupgradeneeded = () => { r.result.createObjectStore('boards'); r.result.createObjectStore('uploads'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function tx(store, fn, mode = 'readwrite') { try { const d = await idb(); return await new Promise((ok, no) => { const q = fn(d.transaction(store, mode).objectStore(store)); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); } catch { return null; } }
let mine = [];
async function loadAll() {
  const keys = await tx('uploads', s => s.getAllKeys(), 'readonly') || [], vals = await tx('uploads', s => s.getAll(), 'readonly') || [];
  keys.forEach((k, i) => uploads[k] = vals[i]);
  // boards made with an older goal list still open
  const known = b => ({ ...b, goals: b.goals.filter(g => goalOf[g]), items: b.items.filter(i => i.t !== 'photo' || PHOTOS[i.src] || uploads[i.src]) });
  mine = (await tx('boards', s => s.getAll(), 'readonly') || []).map(known).sort((a, b) => b.upd - a.upd);
}
let saveT;
function keep() { B.upd = Date.now(); if (!mine.includes(B)) mine.unshift(B); clearTimeout(saveT); saveT = setTimeout(flush, 350); }
function flush() { clearTimeout(saveT); if (B) tx('boards', s => s.put(JSON.parse(JSON.stringify(B)), B.id)); }
addEventListener('pagehide', flush);

/* ---------- home: picking goals ---------- */
let picked = new Set(ls.get('kh-goals', []).filter(g => goalOf[g])), own = ls.get('kh-own', []), cat = 'All';
const CATS = ['All', ...new Set(GOALS.map(g => g.cat))];
$('#cats').innerHTML = CATS.map(c => `<button data-c="${c}">${c}</button>`).join('');
$('#grid').innerHTML = CATS.slice(1).map(c => `<h3 data-h="${c}">${c === 'Family' ? 'For my family' : c === 'Me' ? 'For me' : c}</h3>` + GOALS.filter(g => g.cat === c).map(g => `<button class="goal" data-g="${g.id}" aria-pressed="false"><span class="im"><img data-p="${g.pics[0]}" alt=""></span>${esc(g.name)}</button>`).join('')).join('');
const X = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/></svg>';
function showPicked() {
  ls.set('kh-goals', [...picked]); ls.set('kh-own', own);
  $$('[data-g]').forEach(e => e.setAttribute('aria-pressed', picked.has(e.dataset.g)));
  $$('#cats button').forEach(e => e.setAttribute('aria-pressed', e.dataset.c === cat));
  const n = picked.size + own.length;
  $('#count').textContent = n === 1 ? '1 goal picked' : n + ' goals picked';
  $('#stack').innerHTML = [...picked].reverse().map(g => `<img data-p="${goalOf[g].pics[0]}" alt="">`).join('') + own.map(() => '<i></i>').join('');
  $('#ownList').innerHTML = own.map((t, i) => `<button class="chip" data-own="${i}" aria-label="Remove ${esc(t)}">${esc(t)}${X}</button>`).join('');
  bar();
}
const bar = () => { $('#bar').hidden = $('#home').hidden || !(picked.size + own.length); $('#foot').style.paddingBottom = $('#bar').hidden ? '' : '108px'; };
function filter() {
  const q = $('#find').value.trim().toLowerCase(); let n = 0;
  $$('#grid .goal').forEach(e => { const g = goalOf[e.dataset.g], ok = (cat === 'All' || g.cat === cat || q) && (g.name + ' ' + g.cat + ' ' + g.say.join(' ')).toLowerCase().includes(q); e.hidden = !ok; n += ok; });
  $$('#grid h3').forEach(h => h.hidden = !$$('#grid .goal').some(e => !e.hidden && goalOf[e.dataset.g].cat === h.dataset.h));
  $('#none').hidden = !!n;
}
$('#home').addEventListener('click', e => {
  const g = e.target.closest('[data-g]'), c = e.target.closest('[data-c]'), o = e.target.closest('[data-own]');
  if (g) { const id = g.dataset.g; picked.has(id) ? picked.delete(id) : picked.add(id); showPicked(); }
  if (c) { cat = c.dataset.c; $('#find').value = ''; filter(); showPicked(); }
  if (o) { own.splice(o.dataset.own, 1); showPicked(); }
});
$('#find').addEventListener('input', filter);
$('#ownForm').addEventListener('submit', e => { e.preventDefault(); const v = $('#ownIn').value.trim(); if (!v) return $('#ownIn').focus(); if (own.length >= 8) return toast('Eight of your own is the most a board can hold'); own.push(v); $('#ownIn').value = ''; showPicked(); });
$('#clear').onclick = () => { const p = picked, o = own; picked = new Set(); own = []; showPicked(); toast('Goals cleared', 'Undo', () => { picked = p; own = o; showPicked(); }); };
const start = () => askName(() => {
  const pal = ['duo', 'duo', 'rani', 'sky', 'butter'][Math.random() * 5 | 0];
  open(newBoard({ title: myTitle(), goals: [...picked], own: own.slice(), fmt: innerWidth < 700 ? 'phone' : 'wide', pal }), true);
});
$('#barGo').onclick = start;

/* ---------- name: asked once, sent to the Google Sheet in config.js ---------- */
let me = ls.get('kh-me', null); // { id, name, sent }
const myTitle = () => me?.name ? `${me.name.split(/\s+/)[0]}'s ${YEAR}` : 'My ' + YEAR;
async function sendName() {
  if (!me || me.sent || !CONFIG.sheet) return;
  try { const r = await fetch(CONFIG.sheet, { method: 'POST', body: JSON.stringify({ id: me.id, name: me.name }) }); if ((await r.text()) === 'ok') { me.sent = true; ls.set('kh-me', me); } } catch { /* tries again on the next visit */ }
}
let after = null;
function askName(then) { if (me) return then(); after = then; $('#who').showModal(); }
function gotName(name) { me = { id: uid() + uid(), name, sent: false }; ls.set('kh-me', me); sendName(); $('#who').close(); after?.(); after = null; }
$('#whoForm').addEventListener('submit', e => { e.preventDefault(); const v = $('#whoIn').value.trim(); v ? gotName(v) : $('#whoIn').focus(); });
$('#whoSkip').onclick = () => gotName('');
$('#whoP').onclick = () => $('#who').close();
$('#by').textContent = CONFIG.madeBy;
if (CONFIG.contact) { $('#ask').hidden = false; $('#contact').textContent = CONFIG.contact; }
sendName();

/* ---------- ready boards ---------- */
const READY = [
  ['Final year', 'w5', { goals: ['graduate', 'placed', 'project', 'goa', 'friends', 'proud'], style: 'mosaic', pal: 'duo', seed: 11 }],
  ['For mom and dad', 'w3', { goals: ['momjewel', 'dadcar', 'trip4', 'flight', 'dinner', 'diwali'], style: 'polaroid', pal: 'rani', fmt: 'page', seed: 6 }],
  ['Trips', 'w4', { goals: ['intl', 'goa', 'mountains', 'snow', 'camping', 'india'], style: 'polaroid', pal: 'sky', fmt: 'square', seed: 8 }],
  ['First job', 'w4', { goals: ['salary', 'laptop', 'dinner', 'save', 'licence', 'desk'], style: 'scrap', pal: 'butter', fmt: 'square', seed: 21 }],
  ['Me time', 'w3', { goals: ['read', 'journal', 'skin', 'cafe', 'flowers', 'calm'], style: 'arch', pal: 'white', fmt: 'page', seed: 5 }],
  ['Getting fit', 'w5', { goals: ['strong', 'running', 'eatwell', 'swim', 'cycling', 'water'], style: 'scrap', pal: 'duo', seed: 14 }],
];
const previews = new Map(); let pvT;
function preview(cv, b) {
  const s = SIZES[b.fmt], k = 720 / Math.max(s.w, s.h); cv.width = s.w * k; cv.height = s.h * k; previews.set(cv, b);
  const need = b.items.filter(i => i.t === 'photo').map(i => photo(i.src, true).done);
  Promise.all([...need, ...fontsReady()]).then(() => cv.isConnected && paint(cv.getContext('2d'), b, k, true));
}
$('#readyList').innerHTML = READY.map((r, i) => `<button class="rb ${r[1]}" data-r="${i}"><canvas role="img" aria-label="${r[0]} board"></canvas><b>${r[0]}</b></button>`).join('');
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); const r = READY[e.target.dataset.r]; preview(e.target.querySelector('canvas'), newBoard({ title: r[0], ...r[2] })); } }), { rootMargin: '600px' });
$$('.rb').forEach(e => { const s = SIZES[READY[e.dataset.r][2].fmt || 'wide'], c = e.querySelector('canvas'); c.width = s.w / 4; c.height = s.h / 4; io.observe(e); });
$('#readyList').onclick = e => { const b = e.target.closest('[data-r]'); if (b) { const r = READY[b.dataset.r]; askName(() => open(newBoard({ title: r[0], ...r[2] }))); } };

function showMine() {
  $('#mine').hidden = $('#navMine').hidden = !mine.length;
  $('#mineList').innerHTML = mine.map((b, i) => `<div><button class="open" data-m="${i}" aria-label="Open ${esc(b.title)}"><canvas></canvas></button><div class="row"><b>${esc(b.title)}</b><button data-del="${i}">Delete</button></div></div>`).join('');
  $$('#mineList canvas').forEach((c, i) => preview(c, mine[i]));
}
$('#mineList').onclick = e => {
  const o = e.target.closest('[data-m]'), d = e.target.closest('[data-del]');
  if (o) open(mine[o.dataset.m]);
  if (d) { const [b] = mine.splice(d.dataset.del, 1); if (B === b) B = null; tx('boards', s => s.delete(b.id)); showMine(); toast('Board deleted', 'Undo', () => { mine.unshift(b); tx('boards', s => s.put(b, b.id)); showMine(); }); }
};

/* ---------- pages ---------- */
const PAGES = ['studio', 'privacy', 'terms'];
let last = '';
function route() {
  let h = location.hash.slice(1); if (h === 'studio' && !B) h = 'home';
  const page = PAGES.includes(h) ? h : 'home';
  if (last === 'studio' && page !== 'studio') flush();
  ['home', ...PAGES].forEach(p => $('#' + p).hidden = p !== page);
  $('#nav').hidden = $('#foot').hidden = page === 'studio'; bar();
  if (page === 'home' && last !== 'home') showMine();
  if (page === 'studio') fit();
  if (page !== last || page !== 'home') { if (page === 'home' && h && h !== 'home') $('#' + CSS.escape(h))?.scrollIntoView({ behavior: 'instant' }); else scrollTo({ top: 0, behavior: 'instant' }); }
  last = page;
}
addEventListener('hashchange', route);
$('#wipe').onclick = async () => { mine = []; B = null; await tx('boards', s => s.clear()); await tx('uploads', s => s.clear()); picked = new Set(); own = []; showPicked(); toast('All boards deleted from this device'); };
let toT;
function toast(t, act, fn) { const e = $('#toast'); e.textContent = t; if (act) { const b = document.createElement('button'); b.textContent = act; b.onclick = () => { e.hidden = true; fn(); }; e.append(b); } e.hidden = false; clearTimeout(toT); toT = setTimeout(() => e.hidden = true, act ? 6000 : 3200); }

/* ---------- studio ---------- */
let B = null, selId = null, tab = 'Goals', hist = [], fut = [], K = 1, D = 1, live = null, showN = 1e9;
const cv = $('#cv'), cx = cv.getContext('2d'), sel = $('#sel');
const cur = () => B?.items.find(i => i.id === selId);
const snap = () => JSON.stringify(B);
function mark() { hist.push(snap()); if (hist.length > 60) hist.shift(); fut = []; btns(); }
const btns = () => { $('#undo').disabled = !hist.length; $('#redo').disabled = !fut.length; };
function jump(from, to) { if (!from.length) return; to.push(snap()); Object.assign(B, JSON.parse(from.pop())); if (!cur()) selId = null; $('#bTitle').value = B.title; fit(); pane(); keep(); btns(); }
$('#undo').onclick = () => jump(hist, fut); $('#redo').onclick = () => jump(fut, hist);
function open(b, fresh) {
  B = b; hist = []; fut = []; selId = null; tab = 'Goals'; if (!mine.includes(b)) mine.unshift(b); $('#bTitle').value = b.title; btns(); pane(); keep();
  if (location.hash === '#studio') route(); else location.hash = 'studio';
  land();
}
// Items land on the board one by one, once their photos have loaded
async function land() {
  const b = B; if (still) { await ready(b); return draw(); }
  showN = 0; draw(); await Promise.race([ready(b), new Promise(r => setTimeout(r, 6000))]);
  const t0 = performance.now(), n = b.items.length;
  const go = t => { if (B !== b) { showN = 1e9; return; } showN = Math.min(n, (t - t0) / 60); if (showN >= n) showN = 1e9; draw(); if (showN < n) requestAnimationFrame(go); };
  requestAnimationFrame(go);
}
function fit() {
  if (!B || $('#studio').hidden) return;
  const s = SIZES[B.fmt], st = $('#stage'), cs = getComputedStyle(st), aw = st.clientWidth - 2 * parseFloat(cs.paddingLeft), ah = st.clientHeight - 2 * parseFloat(cs.paddingTop);
  K = Math.min(aw / s.w, ah / s.h, 1.2); D = Math.min(devicePixelRatio || 1, 2);
  $('#holder').style.cssText = `width:${s.w * K}px;height:${s.h * K}px`; cv.width = s.w * K * D; cv.height = s.h * K * D; bgc = null; draw();
}
const ro = new ResizeObserver(fit); ro.observe($('#stage'));
let raf, bgc = null, bgk = '';
function draw() { cancelAnimationFrame(raf); raf = requestAnimationFrame(render); }
function layer(items, bg) { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const x = c.getContext('2d'); if (bg) { x.drawImage(back(), 0, 0); } paint(x, B, K * D, false, items, false); return c; }
function back() { const k = [B.fmt, B.pal, cv.width].join(); if (!bgc || bgk !== k) { bgk = k; bgc = document.createElement('canvas'); bgc.width = cv.width; bgc.height = cv.height; paint(bgc.getContext('2d'), B, K * D, false, []); } return bgc; }
function render() {
  if (!B || !cv.width) return;
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.shadowColor = 'transparent';
  if (live) { cx.drawImage(live.under, 0, 0); paint(cx, B, K * D, false, [cur()], false); cx.setTransform(1, 0, 0, 1, 0, 0); cx.drawImage(live.over, 0, 0); }
  else {
    cx.drawImage(back(), 0, 0);
    if (showN > B.items.length) paint(cx, B, K * D, false, B.items, false);
    else { const n = showN | 0, it = B.items[n]; paint(cx, B, K * D, false, B.items.slice(0, n), false); if (it) { const z = 1.25 - .25 * (showN - n); paint(cx, B, K * D, false, [{ ...it, w: it.w * z, h: it.h * z }], false); } }
  }
  const s = cur(); sel.hidden = !s;
  if (s) { sel.style.cssText = `left:${(s.x - s.w / 2) * K}px;top:${(s.y - s.h / 2) * K}px;width:${s.w * K}px;height:${s.h * K}px;transform:rotate(${s.r}deg)`; }
}
onPic = () => { if (!$('#studio').hidden && !live) draw(); };
document.fonts.ready.then(draw);

/* moving, resizing, rotating */
const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / K, (e.clientY - r.top) / K]; };
function hit(x, y) { for (let i = B.items.length - 1; i >= 0; i--) { const t = B.items[i], a = -t.r * Math.PI / 180, dx = x - t.x, dy = y - t.y, u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a); if (Math.abs(u) <= t.w / 2 && Math.abs(v) <= t.h / 2) return t; } }
const pts = new Map(); let g = null;
function begin(mode, e) {
  const t = cur(); if (!t) return; const i = B.items.indexOf(t);
  if (!live) live = { under: layer(B.items.slice(0, i), true), over: layer(B.items.slice(i + 1)) };
  g = { mode, t0: { ...t }, p0: at(e), moved: g?.moved || false, snap: g?.snap || snap() };
}
cv.addEventListener('pointerdown', e => {
  if (!B) return; showN = 1e9; pts.set(e.pointerId, e); cv.setPointerCapture(e.pointerId); cv.focus({ preventScroll: true });
  if (pts.size === 2 && cur()) { const [a, b] = [...pts.values()]; begin('pinch', e); g.d0 = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); g.a0 = Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX); return; }
  const t = hit(...at(e)), was = selId; selId = t ? t.id : null; if (was !== selId) pane(true); if (t) begin('move', e); draw();
});
for (const [q, m] of [['.rs', 'size'], ['.ro', 'turn']]) { const h = sel.querySelector(q); h.addEventListener('pointerdown', e => { e.preventDefault(); h.setPointerCapture(e.pointerId); begin(m, e); }); h.addEventListener('pointermove', move); h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end); }
cv.addEventListener('pointermove', e => { if (pts.has(e.pointerId)) pts.set(e.pointerId, e); move(e); });
cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
function move(e) {
  if (!g) return; const t = cur(), [x, y] = at(e), o = g.t0, s = SIZES[B.fmt];
  if (!g.moved && Math.hypot(x - g.p0[0], y - g.p0[1]) * K < 4 && g.mode !== 'pinch') return; g.moved = true;
  if (g.mode === 'move') { t.x = Math.max(0, Math.min(s.w, o.x + x - g.p0[0])); t.y = Math.max(0, Math.min(s.h, o.y + y - g.p0[1])); }
  if (g.mode === 'turn') { let a = Math.atan2(y - t.y, x - t.x) * 180 / Math.PI + 90; a = (a + 540) % 360 - 180; t.r = Math.abs(a) < 3 ? 0 : a; }
  if (g.mode === 'size') {
    const a = -o.r * Math.PI / 180, dx = x - o.x, dy = y - o.y, u = Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) * 2, v = Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) * 2;
    if (t.t === 'word') { t.w = Math.max(60, u); t.h = Math.max(40, v); } else { const k = Math.max(50 / Math.min(o.w, o.h), (u / o.w + v / o.h) / 2); t.w = o.w * k; t.h = o.h * k; }
  }
  if (g.mode === 'pinch' && pts.size === 2) { const [a, b] = [...pts.values()], k = Math.max(.2, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / g.d0); t.w = Math.max(50, o.w * k); t.h = Math.max(40, o.h * k); t.r = o.r + (Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX) - g.a0) * 180 / Math.PI; }
  draw();
}
function end(e) { pts.delete(e.pointerId); if (!g || pts.size) { if (pts.size) g && (g.mode = 'none'); return; } if (g.moved) { hist.push(g.snap); fut = []; btns(); keep(); } g = null; live = null; draw(); }
cv.addEventListener('keydown', e => {
  const t = cur(), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (d && t) { e.preventDefault(); if (!e.repeat) mark(); const n = e.shiftKey ? 30 : 6; t.x += d[0] * n; t.y += d[1] * n; draw(); keep(); }
  if (e.key === 'Enter') { e.preventDefault(); const i = B.items.findIndex(i => i.id === selId); selId = B.items[(i + 1) % B.items.length]?.id; pane(true); draw(); }
  if ((e.key === 'Delete' || e.key === 'Backspace') && t) { e.preventDefault(); act('del'); }
  if (e.key === 'Escape') { selId = null; pane(); draw(); }
});
addEventListener('keydown', e => { if ($('#studio').hidden || !(e.ctrlKey || e.metaKey) || /INPUT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key.toLowerCase(); if (k === 'z') { e.preventDefault(); e.shiftKey ? jump(fut, hist) : jump(hist, fut); } if (k === 'y') { e.preventDefault(); jump(fut, hist); } });

/* changes */
function change(fn) { mark(); fn(); draw(); keep(); pane(); }
const rebuild = seed => { if (seed) B.seed = Math.random() * 1e9 | 0; B.ups = B.items.filter(i => i.t === 'photo' && i.src[0] === 'u').map(({ src, cap, w, h }) => ({ src, cap, w, h })); B.items = layout(B); selId = null; };
const spot = () => { const s = SIZES[B.fmt]; return { x: s.w * (.3 + Math.random() * .4), y: s.h * (.25 + Math.random() * .5), r: B.style === 'scrap' || B.style === 'polaroid' ? Math.random() * 8 - 4 : 0 }; };
const unit = () => Math.sqrt(SIZES[B.fmt].w * SIZES[B.fmt].h) / 1265;
function addPhoto(src, goal, dim) {
  const [w, h] = dim || PHOTOS[src], k = 300 * unit() / Math.sqrt(w * h), f = { scrap: 'tape', mosaic: 'none', polaroid: 'polaroid', arch: 'round' }[B.style];
  const it = { id: uid(), t: 'photo', src, goal: goal || '', cap: goal ? goalOf[goal].name : '', frame: f, w: w * k, h: h * k, ...spot() };
  if (f === 'polaroid') { it.w = 270 * unit(); it.h = it.w * 1.18; } if (f === 'round') it.w = it.h = 290 * unit();
  B.items.push(it); selId = it.id;
}
function addWord(text, goal) { const P = PALS[B.pal], u = unit(), it = { id: uid(), t: 'word', text, goal: goal || '', font: 'kalam', bg: P.papers[0], paper: B.style === 'mosaic' ? 'flat' : 'note', w: 270 * u, h: 190 * u, ...spot() }; B.items.push(it); selId = it.id; }
function act(a) {
  const t = cur(); if (!t) return; const i = B.items.indexOf(t);
  change(() => {
    if (a === 'del') { B.items.splice(i, 1); selId = null; }
    if (a === 'dup') { const n = { ...t, id: uid(), role: '', x: t.x + 40, y: t.y + 40 }; B.items.push(n); selId = n.id; }
    if (a === 'front') B.items.push(...B.items.splice(i, 1));
    if (a === 'back') B.items.unshift(...B.items.splice(i, 1));
  });
}
$('#mix').onclick = () => change(() => rebuild(1));
let titled = false;
$('#bTitle').onfocus = () => titled = false;
$('#bTitle').oninput = e => { if (!titled) { mark(); titled = true; } B.title = e.target.value.trim() || 'My ' + YEAR; const t = B.items.find(i => i.role === 'title'); if (t) t.text = B.title; draw(); keep(); };

/* uploads: shrunk in the browser, kept in the browser */
async function take(files, swap) {
  for (const f of files) {
    try {
      const im = await createImageBitmap(f), k = Math.min(1, 1400 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      const id = 'u' + uid(), url = c.toDataURL('image/jpeg', .87); uploads[id] = url; tx('uploads', s => s.put(url, id));
      change(() => { const t = cur(); if (swap && t?.t === 'photo') { t.src = id; t.cap = ''; } else addPhoto(id, '', [c.width, c.height]); });
    } catch { toast(`Could not open ${f.name}. Try a JPG or PNG`); }
  }
}
$('#stage').addEventListener('dragover', e => e.preventDefault());
$('#stage').addEventListener('drop', e => { e.preventDefault(); if (B) take([...e.dataTransfer.files].filter(f => f.type.startsWith('image/'))); });

/* side panel */
const TABS = ['Goals', 'Style', 'Photos', 'Words', 'First steps'];
const FR = { none: 'Plain', white: 'White edge', polaroid: 'Polaroid', tape: 'Taped', torn: 'Torn', arch: 'Arch', round: 'Circle', pill: 'Pill' };
const PAPER = { flat: 'Flat', note: 'Pinned', torn: 'Torn', none: 'No paper' };
let pGoal = '';
const opt = (k, v, on, inner) => `<button data-${k}="${v}" aria-pressed="${!!on}">${inner}</button>`;
const upBtn = (swap, t) => `<label class="btn line up">${t}<input type="file" accept="image/*" ${swap ? 'data-swap="1"' : 'multiple'}></label>`;
const colBtns = (list, on) => `<div class="cols">${list.map(c => `<button data-col="${c}" aria-label="Colour ${c}" aria-pressed="${c === on}" style="background:${c}"></button>`).join('')}</div>`;
const ICON = { front: 'M8 8h12v12H8zM4 16V4h12', back: 'M4 4h12v12H4zM20 8v12H8', dup: 'M9 9h11v11H9zM5 15H4V4h11v1M14.500 12v5M12 14.500h5', del: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13' };
function edit(t) {
  const P = PALS[B.pal]; let h = `<div class="ed"><button class="back" data-done>Done editing</button><div class="acts">${[['front', 'To front'], ['back', 'To back'], ['dup', 'Copy'], ['del', 'Remove']].map(([a, n]) => `<button data-act="${a}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[a]}"/></svg>${n}</button>`).join('')}</div>`;
  if (t.t === 'photo') {
    const gl = goalOf[t.goal];
    if (gl) h += `<h3>Another photo for this goal</h3><div class="strip">${gl.pics.map(p => `<button data-src="${p}" aria-pressed="${p === t.src}" aria-label="Use this photo"><img data-p="${p}" alt=""></button>`).join('')}</div>`;
    h += upBtn(1, 'Use my own photo') + `<h3>Frame</h3><div class="opts">${Object.entries(FR).map(([k, n]) => opt('frame', k, k === t.frame, n)).join('')}</div><h3>Shape</h3><div class="opts">${[['.8', 'Tall'], ['1', 'Square'], ['1.35', 'Wide'], ['2', 'Extra wide']].map(([k, n]) => opt('ratio', k, 0, n)).join('')}</div>`;
    if (t.frame === 'polaroid') h += `<h3>Caption</h3><input class="fld" id="capIn" maxlength="40" value="${esc(t.cap || '')}" aria-label="Caption">`;
  } else if (t.t === 'word') {
    h += `<h3>Words</h3><textarea class="fld" id="wordIn" maxlength="160" aria-label="Words">${esc(t.text)}</textarea><h3>Lettering</h3><div class="opts">${Object.entries(FONTS).map(([k, f]) => `<button data-font="${k}" aria-pressed="${k === t.font}" style="font:${f.css.replace('1px', '19px')}">${f.name}</button>`).join('')}</div><h3>Paper</h3><div class="opts">${Object.entries(PAPER).map(([k, n]) => opt('paper', k, k === t.paper, n)).join('')}</div><h3>${t.paper === 'none' ? 'Letter colour' : 'Paper colour'}</h3>` + (t.paper === 'none' ? colBtns([...new Set([P.on, ...P.papers, '#ffffff', '#161616'])], t.color) : colBtns([...new Set([...P.papers, P.bg, '#fbd3df', '#d6336c'])], t.bg));
  } else h += `<h3>Colour</h3>${colBtns([...new Set([...P.papers, P.on, '#d6336c', '#fbd3df'])], t.color)}`;
  return h + '</div>';
}
function pane(top) {
  if (!B) return; const t = cur(), box = $('#pane'), y = box.scrollTop;
  $('#tabs').innerHTML = TABS.map(n => `<button role="tab" data-tab="${n}" aria-selected="${!t && n === tab}">${n}</button>`).join('');
  let h = '';
  if (t) h = edit(t);
  else if (tab === 'Goals') {
    h = `<button class="btn line" data-mix style="width:100%">Shuffle layout</button><h3>On this board</h3><div class="gl">${B.goals.map(g => `<button class="chip on" data-goal="${g}" aria-label="Remove ${esc(goalOf[g].name)}">${esc(goalOf[g].name)}${X}</button>`).join('')}${B.own.map((o, i) => `<button class="chip on" data-ownb="${i}" aria-label="Remove ${esc(o)}">${esc(o)}${X}</button>`).join('')}</div>`;
    for (const c of CATS.slice(1)) { const L = GOALS.filter(g => g.cat === c && !B.goals.includes(g.id)); if (L.length) h += `<h3>${c}</h3><div class="gl">${L.map(g => `<button class="chip" data-goal="${g.id}">${esc(g.name)}</button>`).join('')}</div>`; }
  } else if (tab === 'Style') {
    h = `<h3>Layout</h3><div class="opts">${Object.entries(STYLES).map(([k, n]) => opt('style', k, k === B.style, n)).join('')}</div><h3>Colours</h3><div class="opts">${Object.entries(PALS).map(([k, p]) => opt('pal', k, k === B.pal, `<span class="sw">${[p.bg, p.papers[0], p.papers[1]].map(c => `<i style="background:${c}"></i>`).join('')}</span>${p.name}`)).join('')}</div><h3>Size</h3><div class="opts">${Object.entries(SIZES).map(([k, s]) => opt('fmt', k, k === B.fmt, `<span class="sz" style="width:${s.w / 60}px;height:${s.h / 60}px"></span>${s.name}`)).join('')}</div><p style="margin-top:14px">Changing the layout or size arranges the board again. Undo brings the old one back.</p>`;
  } else if (tab === 'Photos') {
    if (!pGoal) pGoal = B.goals[0] || GOALS[0].id;
    h = upBtn(0, 'Add my own photos') + `<h3><label for="pg">Photo library</label></h3><select class="fld" id="pg">${CATS.slice(1).map(c => `<optgroup label="${c}">${GOALS.filter(g => g.cat === c).map(g => `<option value="${g.id}" ${g.id === pGoal ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</optgroup>`).join('')}</select><div class="thumbs" style="margin-top:12px">${goalOf[pGoal].pics.map(p => `<button data-add="${p}" aria-label="Add this photo"><img data-p="${p}" alt=""></button>`).join('')}</div>`;
  } else if (tab === 'Words') {
    h = `<form id="wf"><h3><label for="wIn">Write your own</label></h3><textarea class="fld" id="wIn" maxlength="160"></textarea><button class="btn" style="width:100%;margin-top:8px">Add to board</button></form><h3>Lines for your goals</h3><div class="lines">${(B.goals.length ? B.goals : GOALS.slice(0, 5).map(g => g.id)).flatMap(g => goalOf[g].say).map(s => `<button data-say="${esc(s)}">${esc(s)}</button>`).join('')}</div><h3>Stickers</h3><div class="stk">${Object.entries(STICKERS).map(([k, d]) => `<button data-stk="${k}" aria-label="Add ${k === 'spark' ? 'sparkle' : k}"><svg viewBox="0 0 100 100"><path d="${d}"/></svg></button>`).join('')}</div>`;
  } else {
    const L = B.goals.map(g => [g, goalOf[g].name, goalOf[g].step]), n = L.filter(l => B.steps[l[0]]).length;
    h = `<p><b>${n} of ${L.length} started.</b> One small thing to begin each goal.</p>${L.map(([g, a, s]) => `<div class="step${B.steps[g] ? ' done' : ''}"><input type="checkbox" id="st-${g}" data-step="${g}" ${B.steps[g] ? 'checked' : ''}><label class="t" for="st-${g}"><b>${esc(a)}</b><span>${esc(s)}</span></label></div>`).join('')}`;
  }
  box.innerHTML = h; box.scrollTop = top === true ? 0 : y;
}
$('#tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; selId = null; pane(true); draw(); } };
$('#pane').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, t = cur();
  if ('done' in d) { selId = null; pane(true); draw(); }
  else if ('mix' in d) $('#mix').click();
  else if (d.act) act(d.act);
  else if (d.src) change(() => t.src = d.src);
  else if (d.frame) change(() => { if (d.frame === 'polaroid' && t.frame !== 'polaroid') t.h = t.w * 1.18; if (d.frame === 'round') t.w = t.h = Math.min(t.w, t.h); t.frame = d.frame; });
  else if (d.ratio) change(() => { const a = t.w * t.h; t.w = Math.sqrt(a * d.ratio); t.h = a / t.w; });
  else if (d.font) change(() => t.font = d.font);
  else if (d.paper) change(() => { t.paper = d.paper; if (d.paper === 'none') t.color = PALS[B.pal].on; else { delete t.color; t.bg ||= PALS[B.pal].papers[0]; } });
  else if (d.col) change(() => { if (t.t === 'word' && t.paper !== 'none') t.bg = d.col; else t.color = d.col; });
  else if (d.goal) change(() => {
    const g = d.goal, i = B.goals.indexOf(g);
    if (i >= 0) { B.goals.splice(i, 1); B.items = B.items.filter(x => x.goal !== g); } else { B.goals.push(g); addPhoto(goalOf[g].pics[0], g); selId = null; toast(goalOf[g].name + ' added. Press Shuffle layout to arrange it'); }
  });
  else if (d.ownb) change(() => { const [o] = B.own.splice(d.ownb, 1); B.items = B.items.filter(x => x.text !== o); });
  else if (d.style || d.fmt) change(() => { if (d.style) B.style = d.style; else B.fmt = d.fmt; rebuild(); fit(); });
  else if (d.pal) change(() => { const a = PALS[B.pal], z = PALS[d.pal]; B.pal = d.pal; for (const i of B.items) { const n = a.papers.indexOf(i.bg), m = a.papers.indexOf(i.color); if (n >= 0) i.bg = z.papers[n]; if (m >= 0) i.color = z.papers[m]; else if (i.color === a.on) i.color = z.on; } });
  else if (d.add) change(() => addPhoto(d.add, pGoal));
  else if (d.say) change(() => addWord(d.say));
  else if (d.stk) change(() => { const u = unit(), it = { id: uid(), t: 'sticker', kind: d.stk, w: 110 * u, h: 110 * u, color: PALS[B.pal].papers[1], ...spot() }; B.items.push(it); selId = it.id; });
});
$('#pane').addEventListener('submit', e => { e.preventDefault(); const v = $('#wIn').value.trim(); if (v) change(() => { addWord(v); if (B.own.length < 8) B.own.push(v); }); else $('#wIn').focus(); });
let typing = null;
$('#pane').addEventListener('input', e => { const t = cur(), k = { wordIn: 'text', capIn: 'cap' }[e.target.id]; if (!t || !k) return; if (typing !== t.id) { mark(); typing = t.id; } if (k === 'text') { const o = B.own.indexOf(t.text); if (o >= 0 && e.target.value.trim()) B.own[o] = e.target.value; } t[k] = e.target.value; if (t.role === 'title') { B.title = t.text.replace(/\n/g, ' ') || 'My ' + YEAR; $('#bTitle').value = B.title; } draw(); keep(); });
$('#pane').addEventListener('focusout', () => typing = null);
$('#pane').addEventListener('change', e => {
  if (e.target.id === 'pg') { pGoal = e.target.value; pane(); }
  if (e.target.type === 'file') { take([...e.target.files], e.target.dataset.swap); e.target.value = ''; }
  if (e.target.dataset.step) { B.steps[e.target.dataset.step] = e.target.checked; keep(); const id = e.target.id; pane(); document.getElementById(id)?.focus(); }
});

/* download */
let dl; const inClaude = !!window.claude?.use; if (inClaude) window.claude.use('downloads').then(d => dl = d).catch(() => dl = null);
$('#save').onclick = async () => {
  const b = $('#save'); b.disabled = true; b.textContent = 'Preparing';
  try {
    await ready(B); const s = SIZES[B.fmt], c = document.createElement('canvas'); c.width = s.w * s.out; c.height = s.h * s.out; paint(c.getContext('2d'), B, s.out);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .94)), name = (B.title.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'vision-board') + '.jpg';
    if (dl) { try { await dl.save({ filename: name, data: blob }); toast('Board downloaded'); } catch { toast('Download cancelled'); } }
    else if (inClaude) { $('#dlg img').src = URL.createObjectURL(blob); $('#dlg').showModal(); }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); toast('Board downloaded'); }
  } catch { toast('The board could not be saved. Try again'); }
  b.disabled = false; b.textContent = 'Download';
};
$('#dlgX').onclick = () => $('#dlg').close();

showPicked(); filter();
loadAll().then(() => { if (location.hash === '#studio' && !B && mine[0]) { open(mine[0]); } else { showMine(); route(); } });
}
