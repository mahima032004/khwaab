// The 3D opening: photos rush out of a tunnel, circle the title, and build a real board as you scroll.
// Plain WebGL, no library. Everything below the opening is a normal page.
{
const box = document.querySelector('#hero'), pin = document.querySelector('#heroPin'), cv = document.querySelector('#gl'), say = document.querySelector('#heroSay'), cue = document.querySelector('#heroCue');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const gl = calm ? null : cv.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'high-performance' });
const LOOK = { goals: ['placed', 'momjewel', 'goa', 'dadcar', 'read', 'dog', 'graduate', 'cafe'], style: 'scrap', pal: 'duo', seed: 4 };

// Letters of the title, each one its own piece
const h1 = box.querySelector('h1'); h1.setAttribute('aria-label', h1.textContent.replace(/\s+/g, ' ').trim());
let n = 0;
h1.querySelectorAll('span').forEach(line => { const words = line.textContent.trim().split(/\s+/); line.innerHTML = words.map(w => `<b>${[...w].map(c => `<i style="--n:${n++};--a:${(Math.random() * 160 - 80) | 0}deg">${c}</i>`).join('')}</b>`).join(' '); line.setAttribute('aria-hidden', 'true'); });

if (!gl) { // reduced motion or no WebGL: a still board
  box.classList.add('flat', 'go'); const c = document.querySelector('#heroStill'), b = newBoard(LOOK), k = .75;
  Promise.all([...fontsReady(), ...b.items.filter(i => i.t === 'photo').map(i => photo(i.src).done)]).then(() => paint(c.getContext('2d'), b, k));
} else {
/* ---------- shaders ---------- */
const program = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, 'precision highp float;' + f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.bindAttribLocation(p, 0, 'q'); gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; };
const card = program(`attribute vec2 q; uniform vec3 pos, rot; uniform vec2 size, shake; uniform vec4 uv; uniform float cam, foc, asp, bend, t; varying vec2 c; varying float d;
mat3 rx(float a){float s=sin(a),c=cos(a);return mat3(1,0,0,0,c,s,0,-s,c);} mat3 ry(float a){float s=sin(a),c=cos(a);return mat3(c,0,-s,0,1,0,s,0,c);} mat3 rz(float a){float s=sin(a),c=cos(a);return mat3(c,s,0,-s,c,0,0,0,1);}
void main(){ vec3 v=vec3(q*size,0.); v.z+=bend*(sin(q.x*3.2+t*3.)*.32+q.y*q.y*.9)*size.x*.45; v=rz(rot.z)*ry(rot.y)*rx(rot.x)*v+pos; v.xy+=shake; d=cam-v.z; c=vec2(mix(uv.x,uv.z,q.x+.5),mix(uv.w,uv.y,q.y+.5)); gl_Position=vec4(v.x*foc/asp,v.y*foc,(d-1.)*.01,d); }`,
`uniform sampler2D tex; uniform vec3 fogc; uniform float fog, alpha; varying vec2 c; varying float d;
void main(){ vec4 k=texture2D(tex,c); if(!gl_FrontFacing) k.rgb=vec3(.98,.82,.88)*k.a; float f=fog*(1.-exp(-max(d-12.,0.)*.05)); k.rgb=mix(k.rgb,fogc*k.a,f); gl_FragColor=k*alpha; }`);
const back = program(`attribute vec2 q; void main(){ gl_Position=vec4(q*2.,0.,1.); }`,
`uniform vec2 res; uniform vec3 a, b; uniform float iris, rush, t;
float h(float n){return fract(sin(n*91.7)*4373.5);}
void main(){ vec2 p=(gl_FragCoord.xy-.5*res)/min(res.x,res.y); float r=length(p), g=atan(p.y,p.x)*28.65; float id=floor(g), e=h(id); float z=fract(.35/max(r,.02)*.25+t*(.5+e)+e*7.);
float line=smoothstep(.5,.1,abs(fract(g)-.5))*step(.62,e)*smoothstep(.55,1.,z)*smoothstep(.12,.6,r); vec3 k=a+line*rush*vec3(.5,.42,.36); k=mix(k,b,smoothstep(.004,-.004,r-iris)); gl_FragColor=vec4(k,1.); }`);
const G = 12, V = [], I = [];
for (let y = 0; y <= G; y++) for (let x = 0; x <= G; x++) V.push(x / G - .5, y / G - .5);
for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const i = y * (G + 1) + x; I.push(i, i + 1, i + G + 1, i + 1, i + G + 2, i + G + 1); }
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW);
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

/* ---------- pictures: the pieces of a real board, plus extra photos ---------- */
const PAD = 1.16, r = rng(9), texB = gl.createTexture(), texX = gl.createTexture();
let cards = [], board = null, asp = 1, tall = null, started = 0;
function sheet(tex, list, cols, small) {
  const c = document.createElement('canvas'), S = 2048, s = S / cols; c.width = c.height = S; const x = c.getContext('2d');
  list.forEach((it, i) => { const k = s / (Math.max(it.w, it.h) * PAD), cx = (i % cols + .5) * s, cy = ((i / cols | 0) + .5) * s; x.setTransform(k, 0, 0, k, cx, cy); drawItem(x, { ...it, x: 0, y: 0, r: 0 }, PALS.duo, k, small); });
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}
const cell = (it, i, cols) => { const s = 1 / cols, m = Math.max(it.w, it.h), a = it.w / m * s / 2, b = it.h / m * s / 2, x = (i % cols + .5) * s, y = ((i / cols | 0) + .5) * s; return [x - a, y - b, x + a, y + b]; };
const one = o => ({ ...o, a: r() * 6.283, R: r(), y: r() * 2 - 1, wa: r() * 6.283, wr: r(), z: r() * 70, tx: r() * 2 - 1, ty: r() * 2 - 1, tz: r() * 2 - 1, d: r(), sp: .7 + r() * .6 });
async function load() {
  const t = tall = asp < 1, b = newBoard({ ...LOOK, fmt: t ? 'phone' : 'wide' }), items = b.items.slice(0, 25);
  const extra = shuffle(GOALS, r).slice(0, t ? 34 : 60).map(g => ({ id: g.id, t: 'photo', src: g.pics[0], frame: 'white', w: 100, h: 100 * Math.min(1.35, Math.max(.75, PHOTOS[g.pics[0]][1] / PHOTOS[g.pics[0]][0])) }));
  const wait = (l, s) => Promise.all(l.filter(i => i.t === 'photo').map(i => photo(i.src, s).done));
  await Promise.all([...fontsReady(), wait(items, true), wait(extra, true)]); if (tall !== t) return;
  sheet(texB, items, 5, true); sheet(texX, extra, 8, true); board = SIZES[b.fmt];
  cards = [...items.map((it, i) => one({ it, i, tex: texB, uv: cell(it, i, 5) })), ...extra.map((it, i) => one({ it, x: 1, tex: texX, uv: cell(it, i, 8), s: 2 + r() * 1.3 }))];
  if (!started) { started = performance.now(); setTimeout(() => { box.classList.add('go'); }, 1050); setTimeout(() => { hit = 1; push = 1; }, 1750); }
  wait(items, false).then(() => tall === t && sheet(texB, items, 5, false)); // sharper photos once they arrive
}

/* ---------- motion ---------- */
let hit = 0, push = 0, spin = 0, spinV = 0, tunnel = 0, sc = 0, mx = 0, my = 0, ux = 0, uy = 0, before = 0, on = true, tw = .5, th = .5, W = 0, H = 0;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, soft = k => k * k * (3 - 2 * k), inout = k => k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
const spring = k => k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;
pin.addEventListener('pointermove', e => { const x = e.clientX / innerWidth * 2 - 1, y = e.clientY / innerHeight * 2 - 1; spinV += Math.min(.5, Math.abs(x - mx)) * .9 * Math.sign(x - mx); mx = x; my = y; });
pin.addEventListener('pointerdown', () => { if (sc < .1) { push = 1; hit = .6; spinV += 2.5; } });
function size() { W = pin.clientWidth; H = pin.clientHeight; if (!W || !H) return; const d = Math.min(devicePixelRatio || 1, 1.75); cv.width = W * d; cv.height = H * d; gl.viewport(0, 0, cv.width, cv.height); asp = W / H; const q = say.querySelector('h1'); tw = q.offsetWidth / W * 1.04; th = say.offsetHeight / H * 1.12; if (tall !== asp < 1) load().catch(() => {}); }
const seen = new IntersectionObserver(e => { const was = on; on = e[0].isIntersecting; if (on && !was) { before = 0; requestAnimationFrame(frame); } }); seen.observe(box);
const sized = new ResizeObserver(size); sized.observe(pin);
const BLUE = [.118, .271, .643], PINK = [.98, .69, .79], CAM = 16, FOC = 2.05;
function frame(now) {
  if (!on) return; requestAnimationFrame(frame); if (!W || gl.isContextLost()) return;
  const dt = Math.min(.05, before ? (now - before) / 1000 : .016), t = now / 1000; before = now;
  const room = box.offsetHeight - H, want = clamp((parseFloat(getComputedStyle(pin).top) - box.getBoundingClientRect().top) / room);
  sc += (want - sc) * (1 - Math.exp(-dt * 9)); ux += (mx - ux) * dt * 4; uy += (my - uy) * dt * 4;
  const T = started ? (now - started) / 1000 : 0, fly = soft(clamp(sc / .3)), build = clamp((sc - .34) / .46), rush = Math.max(fly * (1 - soft(clamp(build * 2.5))), 1 - soft(clamp((T - 1.1) / 1)));
  hit *= Math.exp(-dt * 6); push *= Math.exp(-dt * 2.6); spinV *= Math.exp(-dt * 1.6); spin += dt * (.32 + spinV + push * 2.4 + fly * 3); tunnel += dt * rush * (1 - soft(build)) * 46;
  const halfH = CAM / FOC, halfW = halfH * asp, S = board ? Math.min(halfW * 2 * .9 / board.w, halfH * 2 * .88 / board.h) : 0, shake = [Math.sin(t * 71) * hit * .45, Math.cos(t * 83) * hit * .45];
  // title flies past the camera
  const k = clamp(sc / .24); say.style.transform = `translate3d(${shake[0] * 16}px,${shake[1] * 16}px,0) scale(${1 + k * k * 9})`; say.style.opacity = 1 - soft(clamp(k * 1.25)); say.style.visibility = k >= .98 ? 'hidden' : ''; cue.style.opacity = 1 - clamp(sc * 14);
  // background
  gl.useProgram(back.p); gl.uniform2f(back.u.res, cv.width, cv.height); gl.uniform3fv(back.u.a, BLUE); gl.uniform3fv(back.u.b, PINK); gl.uniform1f(back.u.iris, inout(clamp((build - .12) / .6)) * Math.hypot(Math.max(asp, 1), Math.max(1 / asp, 1)) * .56 - .01); gl.uniform1f(back.u.rush, rush); gl.uniform1f(back.u.t, t % 1000); gl.drawElements(gl.TRIANGLES, I.length, gl.UNSIGNED_SHORT, 0);
  if (!board) return;
  const tilt = (asp < 1 ? .95 : .56) + uy * .16, roll = -.14 + ux * .14, ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(roll), sr = Math.sin(roll), out = [];
  for (const c of cards) {
    const own = spring(clamp((T - 1.15 - c.d * .45) / 1.15)), w = Math.max(1 - own, soft(clamp(fly * 1.5 - c.d * .5))), A = c.x ? soft(clamp(build * 2.2)) : inout(clamp((build * 1.55 - c.i / 25 * .55)));
    // circling the title
    const an = c.a + spin * c.sp * .8, far = 1 + push * (.5 + c.d * .7), X = Math.cos(an) * halfW * mix(.66, 1.22, c.R) * far, Z0 = Math.sin(an) * (asp < 1 ? 7 : 7.8) * mix(.85, 1.25, c.R) * far, Y0 = c.y * 1.1;
    const Y1 = Y0 * ct - Z0 * st, z1 = Y0 * st + Z0 * ct; let x = X * cr - Y1 * sr, y = X * sr + Y1 * cr, z = z1;
    let a = c.tx * .5 + Math.sin(t * .9 + c.a) * .3, b = Math.cos(an) * .75 + Math.sin(t * .7 + c.z) * .3, g = c.tz * .35 + roll;
    // rushing through the tunnel
    const tz = (c.z + tunnel * c.sp) % 70 - 56, ta = c.wa + tz * .035 + spin * .15, tr = mix(2.6, 7.5, c.wr) * (asp < 1 ? .75 : 1);
    x = mix(x, Math.cos(ta) * tr, w); y = mix(y, Math.sin(ta) * tr, w); z = mix(z, tz, w); a = mix(a, Math.sin(ta) * -.9, w); b = mix(b, Math.cos(ta) * .9, w); g = mix(g, c.tz * 2 + t * c.tz, w);
    let al = mix(1, clamp((tz + 56) / 12) * clamp((14 - tz) / 3), w), sw, sh;
    // photos fade out behind the title so it can always be read
    const near = Math.max(1, CAM - z), hs = (c.x ? c.s : Math.max(c.it.w, c.it.h) * S * .5) * .5, e0 = Math.max((Math.abs(x) - hs) * FOC / asp / near / tw, (Math.abs(y) - hs) * FOC / near / th); al *= mix(1, .07 + .93 * soft(clamp((e0 - .86) / .22)), (1 - w) * (1 - A) * clamp(T - 1));
    if (c.x) { sw = c.s; sh = c.s * c.it.h / c.it.w; x *= 1 + A * 3; y *= 1 + A * 3; z += A * 6; al *= 1 - A; }
    else { // landing in its own place on the board
      const e = mix(asp < 1 ? .42 : .5, 1, A); sw = c.it.w * S * e; sh = c.it.h * S * e; const m = 1 - A;
      x = mix(x, (c.it.x - board.w / 2) * S, A); y = mix(y, (board.h / 2 - c.it.y) * S, A); z = mix(z, c.i * .004, A) + Math.sin(A * Math.PI) * 4;
      a = a * m + m * A * 9; b = b * m + m * A * 11; g = mix(g, -c.it.r * Math.PI / 180, A); al = mix(al, 1, A);
      if (A > .98) { const f = Math.sin(t * 1.3 + c.i) * .02; a += f; b += ux * .05; }
    }
    if (al > .01 && z < CAM - 1.5) out.push([z, c, x, y, a, b, g, sw * PAD, sh * PAD, al, A]);
  }
  out.sort((p, q) => p[0] - q[0]);
  const u = card.u; gl.useProgram(card.p); gl.uniform1f(u.cam, CAM); gl.uniform1f(u.foc, FOC); gl.uniform1f(u.asp, asp); gl.uniform1f(u.t, t % 1000); gl.uniform2fv(u.shake, shake); gl.uniform3fv(u.fogc, BLUE);
  let tex = null;
  for (const [z, c, x, y, a, b, g, w, h, al, A] of out) {
    if (tex !== c.tex) gl.bindTexture(gl.TEXTURE_2D, tex = c.tex);
    gl.uniform3f(u.pos, x, y, z); gl.uniform3f(u.rot, a, b, g); gl.uniform2f(u.size, w, h); gl.uniform4fv(u.uv, c.uv); gl.uniform1f(u.bend, (1 - A) * (.35 + rush * .5)); gl.uniform1f(u.fog, 1 - A); gl.uniform1f(u.alpha, al);
    gl.drawElements(gl.TRIANGLES, I.length, gl.UNSIGNED_SHORT, 0);
  }
}
cv.addEventListener('webglcontextlost', () => box.classList.add('go'));
setTimeout(() => box.classList.add('go'), 5000); // the title never waits for slow internet longer than this
requestAnimationFrame(frame);
}
}
