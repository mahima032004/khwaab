// Khwaab board engine: lays out a board from goals, and paints it on a canvas.
const SIZES = {
  wide:  { name: 'Wall or laptop', w: 1600, h: 1000, out: 2 },
  phone: { name: 'Phone wallpaper', w: 900, h: 1600, out: 1.6 },
  page:  { name: 'A4 print', w: 1130, h: 1600, out: 2 },
  square:{ name: 'Square post', w: 1300, h: 1300, out: 1.7 },
};
const STYLES = { scrap: 'Scrapbook', mosaic: 'Mosaic', polaroid: 'Polaroids', arch: 'Soft arches' };
const PALS = {
  duo:    { name: 'Blue and pink', bg: '#a9caee', dark: '#1f3566', on: '#1f3566', papers: ['#ffffff', '#f77fa5', '#fcd5e0', '#2f5597'], tex: 'none' },
  rani:   { name: 'Rani pink', bg: '#f6bfd0', dark: '#5b0f2e', on: '#5b0f2e', papers: ['#fff3b8', '#d81e5b', '#ffffff', '#fbe3ea'], tex: 'grid' },
  butter: { name: 'Butter', bg: '#fbe07c', dark: '#3b2a12', on: '#3b2a12', papers: ['#ffffff', '#e4512b', '#fff6cf', '#256a70'], tex: 'dots' },
  sky:    { name: 'Sky', bg: '#b9dcf0', dark: '#12304f', on: '#12304f', papers: ['#ffffff', '#f7d154', '#1f5fa8', '#e9f5fb'], tex: 'grid' },
  cork:   { name: 'Cork', bg: '#cb9c68', dark: '#3a1f10', on: '#3a1f10', papers: ['#ffffff', '#fdf0c8', '#f6b7c1', '#bfe0f2'], tex: 'cork' },
  matcha: { name: 'Matcha', bg: '#c6d6a2', dark: '#24381b', on: '#24381b', papers: ['#ffffff', '#f7e7a6', '#3f6b35', '#f5bfae'], tex: 'dots' },
  night:  { name: 'Night', bg: '#1d2a48', dark: '#1d2a48', on: '#fdefd0', papers: ['#fdefd0', '#e9627a', '#f4c95d', '#3a4f7c'], tex: 'stars' },
  mocha:  { name: 'Mocha', bg: '#6f4838', dark: '#3c221a', on: '#ffefe0', papers: ['#ffefe0', '#d9a66c', '#3c221a', '#f2c9b8'], tex: 'linen' },
  white:  { name: 'Gallery white', bg: '#f6f6f4', dark: '#161616', on: '#161616', papers: ['#ffffff', '#161616', '#f2cfd4', '#e4e0d6'], tex: 'none' },
};
const FONTS = {
  rozha:  { name: 'Magazine', css: "400 1px 'Rozha One'", lh: 1.02 },
  kalam:  { name: 'Handwritten', css: "400 1px Kalam", lh: 1.18 },
  serif:  { name: 'Italic', css: "italic 400 1px 'Instrument Serif'", lh: 1.02 },
  figtree:{ name: 'Bold', css: "800 1px Figtree", lh: 1.08 },
};
const STICKERS = {
  heart: 'M50 88C20 64 6 48 6 30 6 16 17 8 28 8c10 0 18 6 22 15C54 14 62 8 72 8c11 0 22 8 22 22 0 18-14 34-44 58z',
  star: 'M50 4l13 30 33 3-25 22 8 33-29-18-29 18 8-33L4 37l33-3z',
  spark: 'M50 2c5 30 18 43 48 48-30 5-43 18-48 48-5-30-18-43-48-48 30-5 43-18 48-48z',
  flower: 'M50 36c-10-14-12-34 0-34s10 20 0 34c14-10 34-12 34 2 0 12-20 12-34 8 14 6 26 22 16 30s-24-8-16-26c-2 18-16 34-26 26s2-24 16-30c-14 4-34 4-34-8 0-14 20-12 34-2z',
  moon: 'M66 6a46 46 0 1 0 28 62A38 38 0 0 1 66 6z',
  cloud: 'M26 78a20 20 0 0 1-2-40 26 26 0 0 1 49-6 23 23 0 0 1 3 46z',
};
const goalOf = Object.fromEntries(GOALS.map(g => [g.id, g]));

function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash = s => { let h = 7; for (const c of String(s)) h = h * 31 + c.charCodeAt(0) | 0; return h; };
const uid = () => Math.random().toString(36).slice(2, 9);
const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- layout ---------- */
function cut(list, x, y, w, h, r) {
  if (!list.length) return [];
  if (list.length === 1) return [{ it: list[0], x, y, w, h }];
  const tot = list.reduce((s, i) => s + i.wt, 0);
  let k = 0, s = 0;
  while (k < list.length - 1 && (s + list[k].wt / 2 < tot / 2 || !k)) s += list[k++].wt;
  const f = Math.min(.74, Math.max(.26, s / tot + (r() - .5) * .08)), A = list.slice(0, k), B = list.slice(k);
  return w > h * 1.08
    ? [...cut(A, x, y, w * f, h, r), ...cut(B, x + w * f, y, w * (1 - f), h, r)]
    : [...cut(A, x, y, w, h * f, r), ...cut(B, x, y + h * f, w, h * (1 - f), r)];
}
// Four bands wrap around a centre block like a pinwheel, so the title always sits in the middle.
function pinwheel(list, W, H, cw, ch, m, r) {
  const x0 = (W - cw) / 2, x1 = x0 + cw, y0 = (H - ch) / 2, y1 = y0 + ch;
  const R = [[m, m, x1 - m, y0 - m], [x1, m, W - m - x1, y1 - m], [x0, y1, W - m - x0, H - m - y1], [m, y0, x0 - m, H - m - y0]];
  const area = R.map(a => a[2] * a[3]), sum = area.reduce((a, b) => a + b), n = area.map(a => Math.max(1, Math.round(a / sum * list.length)));
  let d = list.length - n.reduce((a, b) => a + b);
  while (d) { const i = d > 0 ? n.indexOf(Math.min(...n)) : n.indexOf(Math.max(...n)); n[i] += Math.sign(d); d -= Math.sign(d); }
  const out = []; let k = 0;
  R.forEach((a, i) => { out.push(...cut(list.slice(k, k + n[i]), ...a, r)); k += n[i]; });
  return { cells: out, mid: { x: x0, y: y0, w: cw, h: ch } };
}
function pickPhotos(goals, n, r) {
  const q = goals.map(id => ({ id, pics: shuffle(goalOf[id].pics, r) })), out = [], seen = new Set();
  for (let round = 0; out.length < n && round < 9; round++)
    for (const g of q) if (g.pics[round] && !seen.has(g.pics[round]) && out.length < n) { seen.add(g.pics[round]); out.push({ src: g.pics[round], goal: g.id, first: !round }); }
  return out;
}
function layout(b) {
  const r = rng(b.seed), { w: W, h: H } = SIZES[b.fmt], P = PALS[b.pal], goals = b.goals.filter(g => goalOf[g]);
  const items = [], S = Math.sqrt(W * H) / 1265;
  const own = (b.own || []).slice(0, 8);
  const lines = shuffle(goals.map(g => ({ goal: g, text: goalOf[g].say[r() * 2 | 0] })), r);
  const title = { id: uid(), t: 'word', role: 'title', text: b.title, font: 'rozha', r: 0 };
  const fonts = ['kalam', 'serif', 'rozha', 'figtree'], papers = shuffle([0, 1, 2, 3], r);
  const word = (o, i) => ({ id: uid(), t: 'word', text: o.text, goal: o.goal || '', font: fonts[i % 4], bg: P.papers[papers[i % 4]], paper: 'flat', r: 0 });
  const nap = (a, k) => (r() - .5) * 2 * a * k;

  // photos the person added survive every new layout
  const ups = (b.ups || []).map(u => ({ src: u.src, goal: '', cap: u.cap, first: true, dim: [u.w, u.h] }));
  const need = goals.length + ups.length;
  if (b.style === 'polaroid') {
    const small = { wide: [6, 3, 2], phone: [3, 5, 3], page: [4, 5, 2], square: [4, 4, 2] }[b.fmt], big = { wide: [8, 5, 2], phone: [4, 7, 2], page: [6, 7, 2], square: [6, 5, 2] }[b.fmt];
    const [C, Rw, span] = need + own.length > small[0] * small[1] - small[2] ? big : small;
    const slots = [], mr = Rw / 2 | 0, mc = (C - span) / 2 | 0, m = 22 * S, cw = (W - 2 * m) / C, ch = (H - 2 * m) / Rw;
    for (let j = 0; j < Rw; j++) for (let i = 0; i < C; i++) if (!(j === mr && i >= mc && i < mc + span)) slots.push([m + cw * (i + .5), m + ch * (j + .5)]);
    let nw = Math.min(own.length + lines.length, Math.max(own.length, slots.length / 5 | 0));
    nw = Math.max(own.length, Math.min(nw, slots.length - need));
    const ph = [...ups, ...pickPhotos(goals, slots.length - nw - ups.length, r)]; nw = slots.length - ph.length;
    const all = shuffle([...ph.map(p => ({ p })), ...[...own.map(text => ({ text })), ...lines, ...goals.map(g => ({ goal: g, text: goalOf[g].name }))].slice(0, nw).map(o => ({ o }))], r);
    all.forEach((a, i) => {
      const [x, y] = slots[i], w = Math.min(cw * .96, ch * .84), h = w * 1.18;
      if (a.p) items.push({ id: uid(), t: 'photo', src: a.p.src, goal: a.p.goal, frame: 'polaroid', cap: a.p.goal ? goalOf[a.p.goal].name : a.p.cap || '', x: x + nap(8, S), y: y + nap(8, S), w, h, r: nap(5, 1) });
      else items.push({ ...word(a.o, i), paper: 'note', font: i % 2 ? 'kalam' : 'serif', x, y, w: w * .92, h: w * .92, r: nap(6, 1) });
    });
    Object.assign(title, { x: m + cw * (mc + span / 2), y: m + ch * (mr + .5), w: cw * span * (span > 2 ? .9 : .96), h: ch * .82, bg: null, paper: 'none', color: P.on });
    items.push(title);
    return items;
  }
  const A = b.style === 'arch', M = b.style === 'mosaic';
  const base = { wide: 15, phone: 13, page: 15, square: 14 }[b.fmt] - (A ? 3 : 0);
  const nw = Math.min(own.length + lines.length, own.length + Math.min(A ? 3 : 4, Math.max(1, lines.length)));
  const ph = [...ups, ...pickPhotos(goals, Math.max(4 - ups.length, base - nw - ups.length + Math.max(0, goals.length - 9), goals.length), r)];
  const W2 = [...own.map(text => ({ text, own: 1 })), ...lines].slice(0, Math.max(nw, 4 - ph.length));
  const words = W2.map((o, i) => ({ wt: A ? .5 : .46, o, i })), pics = ph.map(p => ({ wt: .8 + r() * .9 + (p.first ? .25 : 0), p }));
  // spread the words between photos
  const list = shuffle(pics, r); words.forEach((w, i) => list.splice(Math.round((i + .5) * (list.length + 1) / words.length), 0, w));
  const [fw, fh] = { wide: [.3, .32], phone: [.58, .15], page: [.5, .17], square: [.42, .24] }[b.fmt];
  const { cells, mid } = pinwheel(list, W, H, W * fw, H * fh, M ? 16 * S : A ? 30 * S : 20 * S, r);
  // give each photo the cell whose shape suits it best
  const pc = cells.filter(c => c.it.p).sort((a, c) => c.w * c.h - a.w * a.h), left = pc.map(c => c.it.p).sort((a, c) => (c.first | 0) - (a.first | 0));
  for (const c of pc) {
    let bi = 0, bs = 1e9; left.forEach((p, i) => { const d = p.dim || PHOTOS[p.src], s = Math.abs(Math.log(d[0] / d[1] / (c.w / c.h))) + (p.first ? 0 : .35); if (s < bs) { bs = s; bi = i; } });
    c.p = left.splice(bi, 1)[0];
  }
  const g = M ? 14 * S : A ? 30 * S : 0;
  const box = c => ({ x: c.x + c.w / 2, y: c.y + c.h / 2, w: c.w - g, h: c.h - g });
  for (const c of cells) if (c.p) {
    const q = box(c), it = { id: uid(), t: 'photo', src: c.p.src, goal: c.p.goal, cap: c.p.goal ? goalOf[c.p.goal].name : c.p.cap || '', ...q, r: 0, frame: 'none' };
    if (A) { it.frame = q.h > q.w * 1.12 ? 'arch' : q.w > q.h * 1.25 ? 'pill' : 'round'; if (it.frame === 'round') it.w = it.h = Math.min(q.w, q.h); }
    else if (!M) { const k = 1.09; it.w *= k; it.h *= k; it.r = nap(4.2, 1); it.frame = ['white', 'tape', 'torn', 'tape', 'white', 'none'][r() * 6 | 0]; }
    items.push(it);
  }
  for (const c of cells) if (c.it.o) {
    const q = box(c), it = { ...word(c.it.o, c.it.i), ...q };
    if (M) it.paper = 'flat';
    else if (A) { it.bg = null; it.paper = 'none'; it.color = P.on; it.font = c.it.i % 2 ? 'serif' : 'rozha'; }
    else { it.paper = ['torn', 'note', 'flat'][c.it.i % 3]; it.r = nap(5, 1); it.w *= 1.02; it.h *= .96; const mx = Math.max(it.w, it.h) / Math.min(it.w, it.h); if (mx > 2.3) { if (it.w > it.h) it.w = it.h * 2.3; else it.h = it.w * 2.3; } }
    items.push(it);
  }
  Object.assign(title, { x: W / 2, y: H / 2, w: mid.w - g + (M || A ? 0 : 20 * S), h: mid.h - g + (M || A ? 0 : 14 * S), bg: A ? null : M ? P.papers[1] : P.papers[2], paper: A ? 'none' : M ? 'flat' : 'torn', r: M || A ? 0 : -1.6 });
  if (A) title.color = P.on;
  items.push(title);
  if (b.style === 'scrap') {
    const ks = shuffle(Object.keys(STICKERS), r), at = shuffle([[mid.x, mid.y], [mid.x + mid.w, mid.y], [mid.x + mid.w, mid.y + mid.h], [mid.x, mid.y + mid.h]], r);
    at.slice(0, 3).forEach(([x, y], i) => items.push({ id: uid(), t: 'sticker', kind: ks[i], x, y, w: 88 * S, h: 88 * S, r: nap(18, 1), color: P.papers[[1, 0, 3][i]] }));
  }
  return items;
}

/* ---------- photos ---------- */
const pics = new Map(), uploads = {};
let onPic = () => {};
// Photos sit in small JSON files, one per goal, so opening a board only loads the goals on it
const files = new Map(), urls = new Map();
function file(name) {
  if (!files.has(name)) files.set(name, fetch(`photos/${name}.json`).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => { files.delete(name); return {}; }));
  return files.get(name);
}
async function picUrl(src, size) {
  if (src[0] === 'u') return uploads[src];
  const d = PHOTOS[src], name = d[size === 'small' ? 4 : 3], key = name + src;
  if (!urls.has(key)) { const t = (await file(name))[src]; if (!t) return ''; if (!urls.has(key)) urls.set(key, URL.createObjectURL(new Blob([Uint8Array.from(atob(t), c => c.charCodeAt(0))], { type: 'image/webp' }))); }
  return urls.get(key);
}
function photo(src, small) {
  const key = (small ? 's' : 'l') + src;
  let e = pics.get(key); if (e) return e;
  e = { img: null }; pics.set(key, e);
  e.done = (async () => { try { const im = new Image(); im.src = await picUrl(src, small ? 'small' : 'large'); await im.decode(); e.img = im; onPic(key); } catch { setTimeout(() => pics.delete(key), 3000); } })();
  return e;
}
const ready = b => Promise.all([...fontsReady(), ...b.items.filter(i => i.t === 'photo').map(i => photo(i.src).done)]);
const fontsReady = () => Object.values(FONTS).map(f => document.fonts.load(f.css.replace('1px', '40px'), 'Aa अ').catch(() => {}));

/* ---------- painting ---------- */
const lum = c => { const n = parseInt(c.slice(1), 16), f = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return .2126 * f(n >> 16) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255); };
const inkOn = (bg, P) => lum(bg) < .3 ? '#ffffff' : P.dark;
function wrap(c, text, max) {
  const out = []; let over = false;
  for (const para of text.split('\n')) {
    let line = '';
    for (const w of para.split(/\s+/)) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width <= max || !line) line = t; else { out.push(line); line = w; } if (c.measureText(line).width > max) over = true; }
    out.push(line);
  }
  return { out, over };
}
function fitText(c, text, font, w, h, max) {
  const f = FONTS[font] || FONTS.rozha; let s = Math.min(h, w, max || 1e4), lines;
  for (; s > 8; s *= .94) { c.font = f.css.replace('1px', s + 'px'); const q = wrap(c, text, w); lines = q.out; if (!q.over && lines.length * s * f.lh <= h) break; }
  return { s, lines: lines || [text], lh: s * f.lh };
}
function tear(c, w, h, seed, amp) {
  const r = rng(seed), step = 20, j = () => (r() - .5) * amp; c.beginPath();
  for (let x = -w / 2; x < w / 2; x += step) c.lineTo(x, -h / 2 + j());
  for (let y = -h / 2; y < h / 2; y += step) c.lineTo(w / 2 + j(), y);
  for (let x = w / 2; x > -w / 2; x -= step) c.lineTo(x, h / 2 + j());
  for (let y = h / 2; y > -h / 2; y -= step) c.lineTo(-w / 2 + j(), y);
  c.closePath();
}
function shape(c, frame, w, h) {
  c.beginPath();
  if (frame === 'arch') { const R = Math.min(w / 2, h * .6); c.moveTo(-w / 2, h / 2); c.lineTo(-w / 2, -h / 2 + R); c.ellipse(0, -h / 2 + R, w / 2, R, 0, Math.PI, 2 * Math.PI); c.lineTo(w / 2, h / 2); c.closePath(); }
  else if (frame === 'round') c.ellipse(0, 0, w / 2, h / 2, 0, 0, 7);
  else if (frame === 'pill') c.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) / 2);
  else c.rect(-w / 2, -h / 2, w, h);
}
function cover(c, e, x, y, w, h, P) {
  if (!e.img) { c.fillStyle = P.papers[3]; c.fillRect(x, y, w, h); return; }
  const i = e.img, s = Math.max(w / i.width, h / i.height), sw = w / s, sh = h / s;
  c.drawImage(i, (i.width - sw) / 2, (i.height - sh) * .45, sw, sh, x, y, w, h);
}
function drawItem(c, it, P, k, small) {
  const { w, h } = it; c.save(); c.translate(it.x, it.y); c.rotate(it.r * Math.PI / 180);
  const sh = on => { c.shadowColor = on ? 'rgba(50,15,25,.32)' : 'transparent'; c.shadowBlur = on ? 13 * k : 0; c.shadowOffsetY = on ? 5 * k : 0; };
  if (it.t === 'photo') {
    const e = photo(it.src, small), f = it.frame;
    if (f === 'polaroid') {
      const p = w * .055, ih = h - p - h * .17; sh(1); c.fillStyle = '#fffdfa'; c.fillRect(-w / 2, -h / 2, w, h); sh(0);
      cover(c, e, -w / 2 + p, -h / 2 + p, w - 2 * p, ih, P);
      const t = fitText(c, it.cap || '', 'kalam', w - 2.4 * p, h * .13, h * .1); c.fillStyle = '#33262a'; c.textAlign = 'center'; c.textBaseline = 'middle';
      t.lines.forEach((l, i) => c.fillText(l, 0, h / 2 - h * .078 + (i - (t.lines.length - 1) / 2) * t.lh));
    } else if (f === 'white' || f === 'torn') {
      const p = Math.min(w, h) * (f === 'torn' ? .03 : .045); sh(1); c.fillStyle = '#ffffff';
      if (f === 'torn') tear(c, w, h, hash(it.id), 9), c.fill(); else c.fillRect(-w / 2, -h / 2, w, h);
      sh(0); if (f === 'torn') { tear(c, w - 2 * p, h - 2 * p, hash(it.id) + 1, 7); c.clip(); }
      cover(c, e, -w / 2 + p - 4, -h / 2 + p - 4, w - 2 * p + 8, h - 2 * p + 8, P);
      if (f === 'white') { c.strokeStyle = '#fff'; c.lineWidth = p * 2; c.strokeRect(-w / 2 + p, -h / 2 + p, w - 2 * p, h - 2 * p); c.lineWidth = 1; c.strokeRect(0, 0, 0, 0); }
    } else {
      if (f === 'tape') { sh(1); c.fillStyle = '#fff'; c.fillRect(-w / 2, -h / 2, w, h); sh(0); }
      c.save(); shape(c, f, w, h); c.clip(); cover(c, e, -w / 2, -h / 2, w, h, P); c.restore();
      if (f === 'tape') { const tw = Math.min(110, w * .4), th = tw * .3; c.save(); c.translate(0, -h / 2); c.rotate((hash(it.id) % 7) / 60); c.globalAlpha = .82; c.fillStyle = P.papers[0] === '#ffffff' ? '#f7e3a1' : P.papers[0]; c.fillRect(-tw / 2, -th / 2, tw, th); c.globalAlpha = .13; c.fillStyle = '#000'; for (let i = 0; i < 4; i++) c.fillRect(-tw / 2 + tw * (i + .5) / 4, -th / 2, 1.5, th); c.restore(); }
    }
  } else if (it.t === 'word') {
    const pad = it.paper === 'none' ? 0 : Math.min(w, h) * .11;
    if (it.bg && it.paper !== 'none') {
      c.fillStyle = it.bg; if (it.paper !== 'flat' || it.r) sh(1);
      if (it.paper === 'torn') tear(c, w, h, hash(it.id), 10), c.fill(); else c.fillRect(-w / 2, -h / 2, w, h);
      sh(0);
      if (it.paper === 'note') { c.fillStyle = P.dark; c.beginPath(); c.arc(0, -h / 2 + h * .07, Math.max(5, h * .032), 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(-h * .01, -h / 2 + h * .06, Math.max(1.6, h * .01), 0, 7); c.fill(); }
    }
    const t = fitText(c, it.text || ' ', it.font, w - 2 * pad, h - 2 * pad, it.role === 'title' ? 0 : Math.max(h * .34, 44));
    c.fillStyle = it.color || (it.bg && it.paper !== 'none' ? inkOn(it.bg, P) : P.on); c.textAlign = 'center'; c.textBaseline = 'middle';
    const dy = it.font === 'rozha' ? t.s * .03 : it.font === 'kalam' ? t.s * .07 : 0;
    t.lines.forEach((l, i) => c.fillText(l, 0, dy + (i - (t.lines.length - 1) / 2) * t.lh));
  } else {
    c.scale(w / 100, h / 100); c.translate(-50, -50); const p = new Path2D(STICKERS[it.kind]);
    sh(1); c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.lineWidth = 9; c.stroke(p); sh(0); c.fillStyle = it.color; c.fill(p);
  }
  c.restore();
}
function drawBg(c, b) {
  const { w: W, h: H } = SIZES[b.fmt], P = PALS[b.pal], r = rng(5); c.fillStyle = P.bg; c.fillRect(0, 0, W, H);
  if (P.tex === 'grid') { c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1.5; c.beginPath(); for (let x = 40; x < W; x += 40) { c.moveTo(x, 0); c.lineTo(x, H); } for (let y = 40; y < H; y += 40) { c.moveTo(0, y); c.lineTo(W, y); } c.stroke(); }
  if (P.tex === 'dots') { c.fillStyle = 'rgba(255,255,255,.6)'; for (let x = 20; x < W; x += 40) for (let y = 20; y < H; y += 40) { c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); } }
  if (P.tex === 'cork') for (let i = 0; i < 5200; i++) { c.fillStyle = ['rgba(90,50,20,.22)', 'rgba(255,225,180,.3)', 'rgba(130,80,40,.25)'][i % 3]; const s = 2 + r() * 5; c.fillRect(r() * W, r() * H, s, s * (.4 + r())); }
  if (P.tex === 'stars') for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(253,239,208,${.15 + r() * .5})`; c.beginPath(); c.arc(r() * W, r() * H, .8 + r() * 1.8, 0, 7); c.fill(); }
  if (P.tex === 'linen') { c.fillStyle = 'rgba(255,240,225,.05)'; for (let y = 0; y < H; y += 6) c.fillRect(0, y, W, 2); for (let x = 0; x < W; x += 6) c.fillRect(x, 0, 2, H); }
}
function paint(c, b, k, small, items = b.items, bg = true) {
  c.setTransform(k, 0, 0, k, 0, 0); if (bg) drawBg(c, b); for (const it of items) drawItem(c, it, PALS[b.pal], k, small);
}
function newBoard(o) { const b = { id: uid(), title: 'My ' + YEAR, goals: [], own: [], fmt: 'wide', style: 'scrap', pal: 'duo', seed: Math.random() * 1e9 | 0, steps: {}, ...o }; b.items = layout(b); return b; }
const NOW = new Date(), YEAR = NOW.getFullYear() + (NOW.getMonth() > 8 ? 1 : 0);
