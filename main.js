{
const W = window.WORKS || [];
const byId = Object.fromEntries(W.map(w => [w.id, w]));
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// the original photos also come in a smaller -s version; images uploaded through /admin have just one size
const img = (p, small) => small && /^img\/[^/]+\/\d+\.webp$/.test(p) ? p.replace(/\.webp$/, '-s.webp') : p;
const cover = w => w.cover;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const medium = w => w.medium.replace(/ · /g, ' / ');
const arrow = '<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M3 11 11 3M5 3h6v6"/></svg>';

gsap.registerPlugin(ScrollTrigger);

/* ---------- split text into masked characters ---------- */
function split(el) {
  if (el._chars) return el._chars;
  const text = el.textContent.trim();
  el.setAttribute('aria-label', text);
  el.innerHTML = text.split(/(\s+)/).map(word => /^\s+$/.test(word) ? ' ' :
    `<span class="w" aria-hidden="true">${[...word].map(c => `<span class="m"><span>${esc(c)}</span></span>`).join('')}</span>`).join('');
  return (el._chars = $$('.m>span', el));
}

/* ---------- smooth scroll ---------- */
let lenis = null;
if (!RM && window.Lenis) {
  lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.95 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
function go(id) {
  const target = id === 'top' ? 0 : document.getElementById(id);
  if (target === null) return;
  window.navJump = true;                         // nav jumps pass straight through the snapping sections
  const done = () => { window.navJump = false; };
  if (lenis) lenis.scrollTo(target, { duration: 1.6, easing: t => 1 - Math.pow(1 - t, 4), onComplete: done });
  else { if (target === 0) scrollTo({ top: 0 }); else target.scrollIntoView(); done(); }
}
document.addEventListener('click', e => {
  const a = e.target.closest('[data-go]');
  if (!a) return;
  e.preventDefault();
  go(a.dataset.go);
});

/* ---------- cursor ---------- */
const cur = $('.cursor');
const curLabel = $('span', cur);
let mx = innerWidth / 2, my = innerHeight / 2;
if (FINE) {
  const cx = gsap.quickTo(cur, 'x', { duration: 0.45, ease: 'power3' });
  const cy = gsap.quickTo(cur, 'y', { duration: 0.45, ease: 'power3' });
  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; cx(mx); cy(my); cur.classList.add('is-live'); }, { passive: true });
  document.addEventListener('pointerover', e => {
    const t = e.target.closest('[data-cursor]');
    cur.classList.toggle('is-on', !!t);
    if (t) curLabel.textContent = t.dataset.cursor;
  });
  document.addEventListener('pointerleave', () => cur.classList.add('is-hidden'));
  document.addEventListener('pointerenter', () => cur.classList.remove('is-hidden'));
}

/* ---------- hero ring ---------- */
// homepage ring: a random set of up to 18 works, picked fresh on every visit, so new works can be added freely
const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ORDER = shuffle(W.map(w => w.id)).slice(0, 18);
const stage = $('.stage'), scene = $('.scene'), ring = $('.ring');
const nowT = $('.now-t'), nowM = $('.now-m');
const R = { n: 0, r: 0, rot: 0, vel: 0, intro: 0, tilt: -11, hover: false, drag: false, live: true, cards: [] };

function spineColor(im, el) {
  try {
    const cv = document.createElement('canvas'); cv.width = cv.height = 8;
    const x = cv.getContext('2d'); x.drawImage(im, 0, 0, 8, 8);
    const d = x.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const n = d.length / 4; r = r / n * 0.8 | 0; g = g / n * 0.8 | 0; b = b / n * 0.8 | 0;
    el.style.setProperty('--spine', `rgb(${r},${g},${b})`);
    el.style.setProperty('--spine-ink', (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#16171B' : '#F3F3EF');
  } catch (_) {}
}
function buildRing() {
  const small = innerWidth < 700;
  const n = Math.min(small ? 12 : 18, ORDER.length);
  // scale with the smaller of width and height so wide-but-short screens keep the same composition
  // computers use the same unit as the CSS: 1/1440 of the width or 1/810 of the height, so the ring keeps one proportion everywhere
  const U = Math.max(0.7, Math.min(innerWidth / 1440, innerHeight / 810));
  const base = small ? clamp(innerWidth * 0.6, 200, 320) : innerWidth > 860 ? 405.4 * U : clamp(Math.min(innerWidth * 0.385, innerHeight * 0.455), 260, 700);
  const cw = Math.round((2 * Math.PI * base / (small ? n : 18)) * (small ? 0.896 : 0.784));
  R.r = base * (small ? 1.06 : 1.1);   // wider ring = more space between cards, same card size
  if (n !== R.n) {
    R.n = n;
    ring.innerHTML = ORDER.slice(0, n).map(id => {
      const w = byId[id];
      return `<a class="card" href="#work-${w.id}" data-id="${w.id}" data-cursor="查看" draggable="false" aria-label="${esc(w.title)}，${w.year}"><span class="card-in"><img src="${img(cover(w), true)}" alt="" draggable="false"><span class="card-cap"><b>${esc(w.title)}</b><span>${w.year}</span></span></span></a>`;
    }).join('');
    R.cards = $$('.card', ring).map((el, i) => ({ el, a: i * 360 / n, id: el.dataset.id }));
  }
  ring.style.setProperty('--s', cw + 'px');
  R.cards.forEach(c => {
    c.el.style.transform = `rotateY(${c.a}deg) translateZ(${R.r}px) translate(-50%,-50%)`;
  });
}
buildRing();
let rsT; addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(buildRing, 150); });

function renderRing(dt) {
  if (!R.live) return;
  const base = RM ? 0 : (R.hover ? 0.01 : 0.075);
  if (!R.drag) { R.vel += (base - R.vel) * 0.045; R.rot += R.vel * dt; }
  const rot = R.rot + R.intro;
  ring.style.transform = `rotateX(${R.tilt}deg) rotateY(${rot}deg)`;
  let best = null, bz = -2;
  for (const c of R.cards) {
    const z = Math.cos((c.a + rot) * Math.PI / 180);
    c.el.style.setProperty('--fade', (0.3 + 0.7 * ((z + 1) / 2) ** 1.4).toFixed(3));
    if (z > bz) { bz = z; best = c; }
  }
  if (best && best.id !== R.front) {
    R.front = best.id;
    if (R.frontEl) R.frontEl.classList.remove('is-front');
    best.el.classList.add('is-front'); R.frontEl = best.el;
    const w = byId[best.id];
    nowT.textContent = w.title; nowT._chars = null; nowM.textContent = `${w.cat}，${w.year}`;
    if (!RM && !document.body.classList.contains('is-loading')) {
      gsap.from(split(nowT), { yPercent: 105, duration: 0.7, ease: 'expo.out', stagger: 0.02, overwrite: true });
      gsap.fromTo(nowM, { opacity: 0 }, { opacity: 1, duration: 0.6 });
    }
  }
}
gsap.ticker.add((t, dms) => renderRing(Math.min(dms, 50) / 16.67));
new IntersectionObserver(([e]) => { R.live = e.isIntersecting; }).observe($('.hero'));

let down = null;
stage.addEventListener('dragstart', e => e.preventDefault());
stage.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') { if (e.button !== 0) return; e.preventDefault(); }
  down = { x: e.clientX, y: e.clientY, lx: e.clientX, moved: 0, card: e.target.closest('.card'), id: e.pointerId };
});
addEventListener('pointermove', e => {
  if (!down || e.pointerId !== down.id) return;
  const dx = e.clientX - down.lx;
  down.lx = e.clientX;
  down.moved += Math.abs(dx);
  if (down.moved > 6 && !R.drag) { R.drag = true; stage.classList.add('is-drag'); }
  if (R.drag) { const d = dx * (innerWidth < 700 ? 0.42 : 0.22); R.rot += d; R.vel = d; }
});
addEventListener('pointerup', () => {
  if (!down) return;
  stage._moved = down.moved;
  R.drag = false; stage.classList.remove('is-drag');
  down = null;
});
stage.addEventListener('click', e => {
  const c = e.target.closest('.card');
  if (!c) return;
  e.preventDefault();
  const moved = stage._moved || 0;
  stage._moved = 0;
  if (moved > 6) return;
  openCase(c.dataset.id, c);
});
ring.addEventListener('pointerover', e => { R.hover = !!e.target.closest('.card'); });
ring.addEventListener('pointerleave', () => { R.hover = false; });
stage.setAttribute('data-cursor', '拖动');

/* ---------- featured: two views. film = drag the strip out of a canister; orig = the original pinned slider ---------- */
// featured works are the ones given a 精选顺序 number in /admin, in that order
const FEAT = W.filter(w => w.featured > 0).sort((a, b) => a.featured - b.featured).map(w => w.id);
const FN = FEAT.length;
$('.can-label em').textContent = `135 / ${FN} EXP`;
const feat = $('.feat');
const fview = 'film';

/* -- film view -- */
const fWin = $('.film-win'), strip = $('.strip'), can = $('.can'), filmView = $('.fv-film');
strip.insertAdjacentHTML('beforeend', FEAT.map((id, i) => {
  const w = byId[id];
  return `<button type="button" class="fr" data-id="${w.id}" data-cursor="查看" aria-label="查看 ${esc(w.title)}">
    <span class="ep ep-t">XUANKE 135　${w.year}</span>
    <span class="fr-img"><img src="${img(cover(w))}" alt="${esc(w.title)}" draggable="false"></span>
    <span class="ep ep-b">▸ ${i + 1}A</span></button>`;
}).join('') + '<span class="tail" aria-hidden="true"></span>');   // unexposed film after the last frame, so pulling further still shows film
const frames = $$('.fr', strip);
const FI = { t: $('.fi-t'), m: $('.fi-m'), d: $('.fi-d') };
let filmActive = null;
// no text until a frame has been pulled out of the canister
function filmInfo(i) {
  if (i === filmActive) return;
  const prev = filmActive;
  filmActive = i;
  const parts = [FI.t, FI.m, FI.d];
  if (i < 0) {
    if (RM || prev === null) gsap.set(parts, { opacity: 0 });
    else gsap.to(parts, { opacity: 0, y: 8, duration: 0.35, ease: 'power2.out', overwrite: true });
    return;
  }
  const w = byId[FEAT[i]];
  FI.t.textContent = w.title; FI.t._chars = null;
  FI.m.textContent = `${w.cat}，${w.date}，${medium(w)}`;
  FI.d.textContent = w.desc.split('。')[0] + '。';
  if (RM || prev === null) { gsap.set(parts, { opacity: 1, y: 0 }); return; }
  gsap.set(FI.t, { opacity: 1, y: 0 });
  gsap.from(split(FI.t), { yPercent: 105, duration: 0.8, ease: 'expo.out', stagger: 0.022, overwrite: true });
  gsap.fromTo([FI.m, FI.d], { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.7, ease: 'expo.out', stagger: 0.05, overwrite: true });
}
filmInfo(-1);
const G = { win: 0, lead: 0 };
function measureFilm() { G.win = fWin.clientWidth; G.lead = $('.leader', strip).offsetWidth; }
const xOut = i => i < 0 ? G.win - G.lead * 0.8 : G.win - (frames[i].offsetLeft + frames[i].offsetWidth) - 6;
const xMin = () => xOut(FN - 1), xMax = () => xOut(-1);
function filmSync() {
  const x = gsap.getProperty(strip, 'x');
  can.style.setProperty('--roll', (-x * 0.6).toFixed(1) + 'px');
  let best = -1;                                 // describe the newest frame fully out of the canister (none yet = no text)
  frames.forEach((f, i) => { if (x + f.offsetLeft + f.offsetWidth <= G.win + 8) best = i; });
  filmInfo(best);
  $('.pull-hint').style.opacity = x < xMax() - 30 ? 0 : '';
}
const nearestOut = x => { let best = -1, bd = Math.abs(x - xOut(-1)); for (let i = 0; i < FN; i++) { const d = Math.abs(x - xOut(i)); if (d < bd) { bd = d; best = i; } } return best; };
function settleFilm(x, dur) { gsap.to(strip, { x, duration: dur ?? 0.9, ease: 'expo.out', overwrite: true, onUpdate: filmSync }); }
measureFilm(); gsap.set(strip, { x: RM ? xMin() : xMax() }); filmSync();
addEventListener('resize', () => { if (fview !== 'film') return; measureFilm(); gsap.set(strip, { x: clamp(gsap.getProperty(strip, 'x'), xMin(), xMax()) }); filmSync(); });

// drag the strip to pull it out (left) or feed it back in (right); it resists a little past the ends
let fd = null;
fWin.addEventListener('dragstart', e => e.preventDefault());
fWin.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') { if (e.button !== 0) return; e.preventDefault(); }
  gsap.killTweensOf(strip);
  fd = { x: e.clientX, x0: gsap.getProperty(strip, 'x'), moved: 0, id: e.pointerId, mouse: e.pointerType === 'mouse', fr: e.target.closest('.fr') };
  try { fWin.setPointerCapture(e.pointerId); } catch (_) {}
});
fWin.addEventListener('pointermove', e => {
  if (!fd || e.pointerId !== fd.id) return;
  if (fd.mouse && e.buttons === 0) return endFilmDrag(e);     // button already released: stop following
  const dx = e.clientX - fd.x;
  fd.moved = Math.max(fd.moved, Math.abs(dx));
  if (fd.moved > 5) fWin.classList.add('is-drag');
  let x = fd.x0 + dx;
  const lo = xMin(), hi = xMax();
  if (x < lo) x = lo - (lo - x) * 0.3; else if (x > hi) x = hi + (x - hi) * 0.3;
  gsap.set(strip, { x }); filmSync();
});
function endFilmDrag(e) {
  if (!fd || (e && e.pointerId !== fd.id)) return;
  try { fWin.releasePointerCapture(fd.id); } catch (_) {}
  const fr = fd.fr, up = e && e.type === 'pointerup';
  fWin._moved = fd.moved; fd = null; fWin.classList.remove('is-drag');
  if (fWin._moved <= 5) { if (fr && up) openCase(fr.dataset.id, $('.fr-img', fr)); return; }   // a plain click opens the frame
  settleFilm(xOut(nearestOut(gsap.getProperty(strip, 'x'))), 0.6);   // settle on the nearest frame, no extra drift
}
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => fWin.addEventListener(t, endFilmDrag));
addEventListener('pointerup', endFilmDrag);
addEventListener('blur', () => endFilmDrag());
fWin.addEventListener('keydown', e => {
  const f = e.target.closest('.fr');
  if (f && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openCase(f.dataset.id, $('.fr-img', f)); }
});
fWin.addEventListener('click', e => e.preventDefault());
fWin.addEventListener('wheel', e => {
  if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 2) return;   // vertical wheel scrolls the page
  e.preventDefault();
  gsap.killTweensOf(strip);
  gsap.set(strip, { x: clamp(gsap.getProperty(strip, 'x') - e.deltaX, xMin(), xMax()) }); filmSync();
  clearTimeout(fWin._wt); fWin._wt = setTimeout(() => settleFilm(xOut(nearestOut(gsap.getProperty(strip, 'x')))), 160);
}, { passive: false });

/* -- scrolling: the section snaps to fill the screen, holds briefly at its bottom, then the page carries on -- */
if (!RM) {
  const pin = ScrollTrigger.create({ trigger: feat, pin: true, start: 'top top', end: () => '+=' + Math.round(innerHeight * 0.4) });
  let snapping = false;
  ScrollTrigger.create({
    trigger: feat, start: 'top 55%', end: 'top top',
    onEnter: () => {
      if (snapping || window.navJump || scrollY >= pin.start - 2) return;
      snapping = true;
      const done = () => { snapping = false; };
      if (lenis) lenis.scrollTo(pin.start, { duration: 0.85, lock: true, force: true, easing: t => 1 - Math.pow(1 - t, 3), onComplete: done });
      else { scrollTo({ top: pin.start, behavior: 'smooth' }); setTimeout(done, 850); }
    }
  });
}

/* ---------- statement: characters light up as you read ---------- */
const st = $('.state-t');
st.innerHTML = [...st.textContent.trim()].map(c => `<span class="ch">${esc(c)}</span>`).join('');
if (!RM) {
  // the statement settles in the middle of the screen and holds briefly, like the sections around it
  const sec = $('.state');
  const pin = ScrollTrigger.create({ trigger: sec, pin: true, start: 'center center', end: () => '+=' + Math.round(innerHeight * 0.4) });
  gsap.to($$('.ch', st), { opacity: 1, stagger: 0.02, ease: 'none',
    scrollTrigger: { trigger: st, pinnedContainer: sec, start: 'top 82%', end: 'bottom 48%', scrub: true } });
  let snapping = false;
  ScrollTrigger.create({
    trigger: sec, start: () => pin.start - Math.round(innerHeight * 0.45), end: () => pin.start,
    onEnter: () => {
      if (snapping || window.navJump || scrollY >= pin.start - 2) return;
      snapping = true;
      const done = () => { snapping = false; };
      if (lenis) lenis.scrollTo(pin.start, { duration: 0.85, lock: true, force: true, easing: t => 1 - Math.pow(1 - t, 3), onComplete: done });
      else { scrollTo({ top: pin.start, behavior: 'smooth' }); setTimeout(done, 850); }
    }
  });
}

/* ---------- index ---------- */
const cats = ['全部', ...new Set(W.map(w => w.cat))];
const list = $('.list'), filters = $('.filters');
filters.innerHTML = cats.map((c, i) => `<button type="button" class="${i ? '' : 'on'}" data-cat="${esc(c)}" aria-pressed="${!i}">${esc(c)}<sup>${i ? W.filter(w => w.cat === c).length : W.length}</sup></button>`).join('');
const sorted = [...W].sort((a, b) => b.date.localeCompare(a.date));
list.innerHTML = sorted.map(w => `<div class="row" data-id="${w.id}" data-cat="${esc(w.cat)}" tabindex="0" role="button" aria-label="查看 ${esc(w.title)}">
  <span class="row-y">${w.year}</span><span class="row-t">${esc(w.title)}</span><span class="row-c">${esc(w.cat)}</span><span class="row-m">${esc(medium(w))}</span><span class="row-a">${arrow}</span></div>`).join('');
const rows = $$('.row', list);
list.addEventListener('click', e => { const r = e.target.closest('.row'); if (r) openCase(r.dataset.id, r); });
list.addEventListener('keydown', e => { const r = e.target.closest('.row'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openCase(r.dataset.id, r); } });
filters.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.classList.contains('on')) return;
  $$('button', filters).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
  const cat = b.dataset.cat;
  const hide = el => cat !== '全部' && el.dataset.cat !== cat;
  const box = view === 'list' ? list : rack;
  gsap.to(box, { opacity: 0, y: 10, duration: RM ? 0 : 0.25, onComplete: () => {
    rows.forEach(r => r.classList.toggle('is-out', hide(r)));
    cds.forEach(c => c.classList.toggle('is-out', hide(c)));
    gsap.set(box, { opacity: 1, y: 0 });
    const vis = (view === 'list' ? rows : cds).filter(r => !r.classList.contains('is-out'));
    if (!RM) gsap.from(vis, { opacity: 0, y: 26, duration: 0.7, stagger: 0.04, ease: 'expo.out' });
    fitSpines();
    if (!openCd || openCd.classList.contains('is-out')) selectCd(cds.find(c => !c.classList.contains('is-out')), true);
    ScrollTrigger.refresh();
  } });
});

/* ---------- CD rack: spines standing on a shelf, the chosen one turns to face you and its disc slides out ---------- */
const rack = $('.rack'), rWrap = $('.rack-wrap');
const RI = { t: $('.ri-t'), m: $('.ri-m'), d: $('.ri-d'), go: $('.ri-go') };
rack.innerHTML = sorted.map(w => {
  const src = img(cover(w), true);
  return `<div class="cd" role="option" tabindex="0" aria-selected="false" data-id="${w.id}" data-cat="${esc(w.cat)}" aria-label="${esc(w.title)}，${w.year}" style="--label:url('${src}')">
    <div class="cd-lift"><div class="cd-box">
      <div class="cd-disc"><i></i></div>
      <div class="fc cd-back"></div>
      <div class="fc cd-spine"><b>${esc(w.title)}</b><span>${w.year}</span></div>
      <div class="fc cd-edge"></div><div class="fc cd-top"></div><div class="fc cd-bot"></div>
      <div class="fc cd-front"><img src="${src}" alt="" loading="lazy" draggable="false"></div>
    </div></div></div>`;
}).join('');
const cds = $$('.cd', rack);
// spine width: at least the preview proportion, widened when needed so the row always reaches the right edge
function fitSpines() {
  if (innerWidth <= 860 || rWrap.hidden) { rWrap.style.removeProperty('--T'); return; }
  rWrap.style.removeProperty('--T');
  const S = parseFloat(getComputedStyle(cds[0]).height) || 300;
  const vis = cds.filter(c => !c.classList.contains('is-out')).length || 1;
  const g = parseFloat(getComputedStyle(rack).columnGap) || 5;
  const fill = n => (rack.clientWidth - S * 1.5 - (n - 1) * g - g * 1.2) / Math.max(n - 1, 1);   // one sleeve is open, the rest are spines
  // up to 18 works the spines fill the shelf as before; past that they keep the 18-work width and the shelf drags sideways
  const minT = clamp(fill(18), S * 0.076, S * 0.14);
  rWrap.style.setProperty('--T', clamp(fill(vis), minT, S * 0.14).toFixed(1) + 'px');
  requestAnimationFrame(syncShelf);
}
// when the shelf scrolls, stretch the shelf line under every case, not just the visible part
function syncShelf() {
  rack.style.removeProperty('--rw');
  if (rack.scrollWidth > rack.clientWidth + 1) rack.style.setProperty('--rw', rack.scrollWidth + 'px');
}
rack.addEventListener('transitionend', e => { if (e.propertyName === 'width') syncShelf(); });
// drag the shelf sideways with the mouse (touch and trackpads scroll it natively) when it holds more than fits
let rDrag = null, rDragged = false;
rack.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'mouse' || e.button !== 0 || rack.scrollWidth <= rack.clientWidth + 1) return;
  rDrag = { x: e.clientX, l: rack.scrollLeft, moved: false };
});
addEventListener('pointermove', e => {
  if (!rDrag) return;
  const dx = e.clientX - rDrag.x;
  if (!rDrag.moved && Math.abs(dx) > 6) { rDrag.moved = true; rack.classList.add('dragging'); }
  if (rDrag.moved) rack.scrollLeft = rDrag.l - dx;
});
addEventListener('pointerup', () => {
  if (!rDrag) return;
  if (rDrag.moved) { rDragged = true; setTimeout(() => { rDragged = false; }, 0); }
  rDrag = null; rack.classList.remove('dragging');
});
rack.addEventListener('click', e => { if (rDragged) { e.stopPropagation(); e.preventDefault(); } }, true);
// sideways trackpad swipes move the shelf instead of being swallowed by the smooth page scroll
rack.addEventListener('wheel', e => {
  if (rack.scrollWidth <= rack.clientWidth + 1 || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
  rack.scrollLeft += e.deltaX; e.preventDefault(); e.stopPropagation();
}, { passive: false });
addEventListener('resize', () => { fitSpines(); });
cds.forEach(cd => {
  const im = $('.cd-front img', cd);
  const go = () => spineColor(im, cd);
  im.complete && im.naturalWidth ? go() : im.addEventListener('load', go, { once: true });
});
let openCd = null;
function selectCd(cd, quiet) {
  if (!cd) return;
  if (openCd && openCd !== cd) { openCd.classList.remove('open'); openCd.setAttribute('aria-selected', 'false'); openCd.removeAttribute('data-cursor'); }
  openCd = cd;
  cd.classList.add('open'); cd.setAttribute('aria-selected', 'true'); cd.dataset.cursor = '查看';
  const w = byId[cd.dataset.id];
  const write = () => {
    RI.t.textContent = w.title;
    RI.m.textContent = `${w.cat}，${w.date}，${medium(w)}`;
    RI.d.textContent = w.desc.split('。')[0] + '。';
  };
  if (quiet || RM) write();
  else gsap.to([RI.t, RI.m, RI.d], { opacity: 0, y: -8, duration: 0.2, onComplete: () => {
    write(); gsap.fromTo([RI.t, RI.m, RI.d], { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.7, stagger: 0.05, ease: 'expo.out' });
  } });
  // keep the opened sleeve in view when the shelf scrolls sideways (phones)
  if (rack.scrollWidth > rack.clientWidth) {
    setTimeout(() => {
      const target = cd.offsetLeft - (rack.clientWidth - cd.offsetWidth) / 2;
      rack.scrollTo({ left: target, behavior: RM ? 'auto' : 'smooth' });
    }, 320);
  }
}
rack.addEventListener('click', e => {
  const cd = e.target.closest('.cd');
  if (!cd) return;
  if (cd === openCd) openCase(cd.dataset.id, $('.cd-front', cd));
  else selectCd(cd);
});
rack.addEventListener('keydown', e => {
  const cd = e.target.closest('.cd');
  if (!cd) return;
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cd === openCd ? openCase(cd.dataset.id, $('.cd-front', cd)) : selectCd(cd); }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    const vis = cds.filter(c => !c.classList.contains('is-out'));
    const n = vis[clamp(vis.indexOf(cd) + (e.key === 'ArrowRight' ? 1 : -1), 0, vis.length - 1)];
    n.focus({ preventScroll: true }); selectCd(n);
  }
});
RI.go.addEventListener('click', () => openCd && openCase(openCd.dataset.id, $('.cd-front', openCd)));
selectCd(cds[0], true);

/* ---------- view switch ---------- */
let view = 'rack';
try { view = localStorage.getItem('xh-view') === 'list' ? 'list' : 'rack'; } catch (_) {}
const viewBtns = $$('.tools .views button');
/* covers view: like the film section, the page snaps so title, filters, covers and description fill the screen,
   holds briefly, then carries on. The list view is long, so it scrolls freely. */
let ixCtx = null;
function buildIxScroll() {
  ixCtx && ixCtx.revert(); ixCtx = null;
  if (RM || view !== 'rack') return;
  const sec = $('#index');
  const snapY = () => {
    // always stop with the heading just under the nav; the dark section above is fully out of view
    // like the featured section: the section fills the screen from its top (or shows its bottom if it is taller)
    const r = sec.getBoundingClientRect();
    return Math.round(r.top + scrollY + Math.max(0, r.height - innerHeight));
  };
  ixCtx = gsap.context(() => {
    let y0 = 0;
    const pin = ScrollTrigger.create({
      trigger: sec, pin: true, start: () => (y0 = snapY()), end: () => y0 + Math.round(innerHeight * 0.4)
    });
    let snapping = false;
    ScrollTrigger.create({
      trigger: sec, start: () => snapY() - Math.round(innerHeight * 0.45), end: () => snapY(),
      onEnter: () => {
        if (snapping || window.navJump || scrollY >= pin.start - 2) return;
        snapping = true;
        const done = () => { snapping = false; };
        if (lenis) lenis.scrollTo(pin.start, { duration: 0.85, lock: true, force: true, easing: t => 1 - Math.pow(1 - t, 3), onComplete: done });
        else { scrollTo({ top: pin.start, behavior: 'smooth' }); setTimeout(done, 850); }
      }
    });
  });
}
function setView(v, animate) {
  view = v;
  viewBtns.forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v));
  $('.tools .views').dataset.v = v;
  $('#index').classList.toggle('is-rack', v === 'rack');
  const show = v === 'list' ? list : rWrap, hideEl = v === 'list' ? rWrap : list;
  const swap = () => {
    hideEl.hidden = true; show.hidden = false;
    window.hidePv && window.hidePv();
    fitSpines();
    buildIxScroll();
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
    if (animate && !RM) {
      const items = (v === 'list' ? rows : cds).filter(r => !r.classList.contains('is-out'));
      gsap.set(show, { opacity: 1 });
      gsap.fromTo(items, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.8, stagger: 0.03, ease: 'expo.out' });
    }
  };
  if (animate && !RM) gsap.to(hideEl, { opacity: 0, duration: 0.25, onComplete: () => { gsap.set(hideEl, { opacity: 1 }); swap(); } });
  else swap();
  try { localStorage.setItem('xh-view', v); } catch (_) {}
}
viewBtns.forEach(b => b.addEventListener('click', () => { if (b.dataset.view !== view) setView(b.dataset.view, true); }));
setView(view, false);
if (!RM) ScrollTrigger.batch(rows, { start: 'top 92%', once: true,
  onEnter: b => { if (view === 'list') gsap.from(b, { opacity: 0, y: 40, duration: 1, stagger: 0.06, ease: 'expo.out' }); } });

const pv = $('.pv'), pvImg = $('img', pv);
if (FINE) {
  const px = gsap.quickTo(pv, 'x', { duration: 0.7, ease: 'power3' });
  const py = gsap.quickTo(pv, 'y', { duration: 0.7, ease: 'power3' });
  const pr = gsap.quickTo(pv, 'rotation', { duration: 0.8, ease: 'power3' });
  let lx = 0;
  addEventListener('pointermove', e => {
    px(e.clientX - 150); py(e.clientY - 190);
    pr(clamp((e.clientX - lx) * 0.5, -10, 10)); lx = e.clientX;
  }, { passive: true });
  let pvOn = false;
  const showPv = r => {
    if (!pvOn) { gsap.set(pv, { x: mx - 150, y: my - 190 }); }
    const src = img(cover(byId[r.dataset.id]), true);
    if (!pvImg.src.endsWith(src)) {
      pvImg.src = src;
      gsap.fromTo(pvImg, { scale: 1.25 }, { scale: 1, duration: 0.8, ease: 'expo.out' });
    }
    if (!pvOn) { pvOn = true; gsap.to(pv, { scale: 1, duration: 0.6, ease: 'expo.out', overwrite: true }); }
  };
  window.hidePv = () => {
    if (!pvOn) return;
    pvOn = false;
    gsap.to(pv, { scale: 0, duration: 0.4, ease: 'power3.in', overwrite: true });
  };
  // check what is really under the pointer; scrolling moves rows without firing pointer events
  const syncPv = () => {
    const el = document.elementFromPoint(mx, my);
    const r = el && !current ? el.closest('.row') : null;
    if (r && !r.classList.contains('is-out')) showPv(r); else hidePv();
  };
  let pvRaf = 0;
  const queuePv = () => { if (!pvRaf) pvRaf = requestAnimationFrame(() => { pvRaf = 0; syncPv(); }); };
  addEventListener('pointermove', queuePv, { passive: true });
  addEventListener('scroll', queuePv, { passive: true });
  lenis && lenis.on('scroll', queuePv);
  document.addEventListener('pointerleave', () => hidePv());
  addEventListener('blur', () => hidePv());
}

/* ---------- heading reveals, magnetic buttons, marquee, clock ---------- */
if (!RM) $$('main section:not(.hero) [data-split]').forEach(h => {
  gsap.from(split(h), { yPercent: 110, duration: 1.2, ease: 'expo.out', stagger: 0.04,
    scrollTrigger: { trigger: h, start: 'top 88%', once: true } });
});
if (FINE && !RM) $$('[data-mag]').forEach(b => {
  b.addEventListener('pointermove', e => {
    const r = b.getBoundingClientRect();
    gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * 0.3, y: (e.clientY - r.top - r.height / 2) * 0.4, duration: 0.5, ease: 'power3' });
  });
  b.addEventListener('pointerleave', () => gsap.to(b, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1,.4)' }));
});
const mq = $('.marq a');
const mqUnit = mq.innerHTML;
function fillMarquee() {
  mq.innerHTML = mqUnit;
  const unitW = Math.max(mq.scrollWidth, 1);
  const copies = Math.max(1, Math.ceil((innerWidth + 200) / unitW));
  mq.innerHTML = mqUnit.repeat(copies * 2);          // two identical halves: sliding by -50% loops seamlessly
}
fillMarquee();
let mqT; addEventListener('resize', () => { clearTimeout(mqT); mqT = setTimeout(fillMarquee, 200); });
document.fonts && document.fonts.ready.then(() => { fillMarquee(); ScrollTrigger.refresh(); });
if (!RM) {
  const loop = gsap.to(mq, { xPercent: -50, repeat: -1, duration: 26, ease: 'none' });
  let boost = 1;
  lenis && lenis.on('scroll', ({ velocity }) => { boost = 1 + Math.min(Math.abs(velocity) * 0.25, 6); });
  gsap.ticker.add(() => { boost += (1 - boost) * 0.06; loop.timeScale(boost); });
  mq.addEventListener('pointerenter', () => gsap.to(loop, { timeScale: 0.25, duration: 0.6 }));
}
const clock = $('.clock');
const fmt = new Intl.DateTimeFormat('zh-CN', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hour12: false });
const tickClock = () => { clock.textContent = fmt.format(new Date()); };
tickClock(); setInterval(tickClock, 20000);

/* ---------- case viewer ---------- */
const cs = $('.case');
const C = { bt: $('.case-bt', cs), hero: $('.case-hero img', cs), cat: $('.case-cat', cs), t: $('.case-t', cs),
  meta: $('.case-meta', cs), desc: $('.case-desc', cs), links: $('.case-links', cs), gal: $('.gal', cs),
  next: $('.case-next', cs), close: $('.case-x', cs), boards: $('.boards', cs) };
let current = null, opener = null, busy = false;
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { root: cs, threshold: 0.12 });

function fill(w) {
  C.bt.textContent = w.title;
  C.hero.src = img(cover(w)); C.hero.alt = w.title;
  C.cat.textContent = `${w.cat}，${w.date}`;
  C.t.textContent = w.title; C.t._chars = null;
  const meta = [['类别', w.cat], ['时间', w.date], ['媒介', medium(w)], ['尺寸', w.size]].filter(m => m[1]);
  C.meta.innerHTML = meta.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
  C.desc.textContent = w.desc;
  const links = [];
  if (w.video) links.push(`<a class="pill" href="${esc(w.video)}" target="_blank" rel="noopener">观看影像 ${arrow}</a>`);
  if (w.more && !w.boards.length) links.push(`<a class="pill" href="${esc(w.more)}" target="_blank" rel="noopener">打开在线作品 ${arrow}</a>`);
  if (w.boards.length) links.push(`<button type="button" class="pill" data-to-boards>完整项目过程 ↓</button>`);
  C.links.innerHTML = links.join('');
  const rest = w.imgs;
  const gallery = () => {
    const out = [];
    for (let i = 0; i < rest.length; i++) {
      const [p, ar] = rest[i], nx = rest[i + 1];
      if (ar < 0.95 && nx && nx[1] < 0.95) { out.push([p, ''], [nx[0], '']); i++; }
      else if (ar >= 0.95 && nx && nx[1] >= 0.95 && rest.length - i > 2 && out.length % 3 === 1) { out.push([p, ''], [nx[0], '']); i++; }
      else out.push([p, 'full']);
    }
    C.gal.innerHTML = out.map(([p, cl], i) => `<figure class="${cl}"><img src="${img(p)}" alt="${esc(w.title)} 图 ${i + 2}" loading="lazy" decoding="async"></figure>`).join('');
  };
  // newly uploaded photos have no stored proportions yet: measure them first, then lay out the gallery
  const unknown = rest.filter(r => !(r[1] > 0));
  if (unknown.length) {
    C.gal.innerHTML = '';
    Promise.all(unknown.map(r => new Promise(res => {
      const im = new Image();
      im.onload = () => { r[1] = im.naturalWidth / im.naturalHeight || 1.5; res(); };
      im.onerror = () => { r[1] = 1.5; res(); };
      im.src = img(r[0]);
    }))).then(() => {
      if (current !== w.id) return;
      gallery();
      $$('img', C.gal).forEach(i => RM ? i.classList.add('in') : io.observe(i));
    });
  } else gallery();
  C.boards.innerHTML = w.boards.length ? `<div class="bd-head"><h3>完整项目过程</h3><p>从研究、构思到制作的完整过程，共 ${w.boards.length} 页。点击任意一页放大查看。</p></div>` +
    w.boards.map(([p], i) => `<button type="button" class="bd" data-src="${img(p)}" aria-label="放大第 ${i + 1} 页"><img src="${img(p)}" alt="${esc(w.title)} 过程第 ${i + 1} 页" loading="lazy" decoding="async"></button>`).join('') : '';
  $$('img', C.gal).concat($$('.bd img', C.boards)).forEach(i => RM ? i.classList.add('in') : io.observe(i));
  const nw = W[(W.indexOf(w) + 1) % W.length];
  C.next.href = '#work-' + nw.id; C.next.dataset.id = nw.id;
  const ni = W.indexOf(nw);
  $('b', C.next).textContent = nw.title;
  // all works in order as a row of CD cases: earlier works in front, later works behind, the next project in the middle
  const M = Math.min(3, Math.floor((W.length - 1) / 2)), L = W.length;
  $('.jc-set', C.next).innerHTML = Array.from({ length: M * 2 + 1 }, (_, p) => {
    const k = p - M, x = W[((ni + k) % L + L) % L];
    return `<div class="jc${k ? '' : ' is-next'}" style="--i:${p};--d:${Math.abs(k)}"><div class="jc-f"><span class="jc-sp"><span class="jc-tt" style="--f:${Math.min(1, 15 / x.title.length).toFixed(2)}">${esc(x.title)}</span><i>${x.year}</i></span><img src="${img(cover(x), true)}" alt="" loading="lazy" decoding="async" draggable="false"><span class="jc-gl"></span></div><div class="jc-r"></div><div class="jc-t"></div></div>`;
  }).join('');
  C.next.classList.remove('open');
}

function headIn() {
  if (RM) return;
  gsap.from(split(C.t), { yPercent: 110, duration: 1.1, ease: 'expo.out', stagger: 0.035, delay: 0.1 });
  gsap.from([C.cat, C.meta, C.desc, C.links], { opacity: 0, y: 30, duration: 1, ease: 'expo.out', stagger: 0.08, delay: 0.25 });
  gsap.fromTo(C.hero, { scale: 1.25 }, { scale: 1, duration: 1.8, ease: 'expo.out' });
}

function openCase(id, from) {
  const w = byId[id];
  if (!w || busy) return;
  if (location.hash !== '#work-' + id) { try { history.pushState(null, '', '#work-' + id); } catch (_) {} }
  if (current) return swapCase(w);
  current = id; opener = document.activeElement;
  window.hidePv && window.hidePv();
  fill(w);
  cs.scrollTop = 0;
  cs.classList.add('is-open');
  lenis && lenis.stop();
  document.documentElement.style.overflow = 'hidden';
  cur.classList.remove('is-on');
  const r = from ? from.getBoundingClientRect() : { top: innerHeight / 2 - 40, left: innerWidth / 2 - 40, right: innerWidth / 2 + 40, bottom: innerHeight / 2 + 40 };
  const start = `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 6px)`;
  busy = true;
  gsap.fromTo(cs, { clipPath: start }, { clipPath: 'inset(0px 0px 0px 0px round 0px)', duration: RM ? 0.01 : 1.15, ease: 'expo.inOut',
    onComplete: () => { busy = false; C.close.focus({ preventScroll: true }); } });
  headIn();
}
function swapCase(w) {
  busy = true;
  gsap.to(cs, { opacity: 0, duration: RM ? 0 : 0.35, ease: 'power2.in', onComplete: () => {
    current = w.id; fill(w); cs.scrollTop = 0;
    gsap.to(cs, { opacity: 1, duration: RM ? 0 : 0.5, onComplete: () => { busy = false; } });
    headIn();
  } });
}
function closeCase(fromHash) {
  if (!current || busy) return;
  busy = true;
  if (!fromHash) { try { history.replaceState(null, '', location.pathname + location.search); } catch (_) {} }
  gsap.to(cs, { clipPath: 'inset(0px 0px 100% 0px round 0px)', duration: RM ? 0.01 : 0.95, ease: 'expo.inOut', onComplete: () => {
    cs.classList.remove('is-open'); gsap.set(cs, { clearProps: 'clipPath,opacity' });
    current = null; busy = false;
    document.documentElement.style.overflow = '';
    lenis && lenis.start();
    opener && opener.focus && opener.focus({ preventScroll: true });
  } });
}
C.close.addEventListener('click', () => closeCase());
C.links.addEventListener('click', e => {
  if (!e.target.closest('[data-to-boards]')) return;
  cs.scrollTo({ top: C.boards.offsetTop - 40, behavior: RM ? 'auto' : 'smooth' });
});
/* zoom view for the process boards: full resolution, pan by scrolling */
const zm = $('.zoom'), zImg = $('.zoom-sc img'), zSc = $('.zoom-sc');
let zFrom = null;
C.boards.addEventListener('click', e => {
  const b = e.target.closest('.bd');
  if (!b) return;
  zFrom = b; zImg.src = b.dataset.src; zImg.alt = $('img', b).alt;
  zm.hidden = false; zSc.scrollTo(0, 0);
  if (!RM) gsap.fromTo(zm, { opacity: 0 }, { opacity: 1, duration: 0.35 });
  $('.zoom-x').focus({ preventScroll: true });
});
const closeZoom = () => {
  if (zm.hidden) return false;
  gsap.to(zm, { opacity: 0, duration: RM ? 0 : 0.25, onComplete: () => { zm.hidden = true; gsap.set(zm, { clearProps: 'opacity' }); zFrom && zFrom.focus({ preventScroll: true }); } });
  return true;
};
$('.zoom-x').addEventListener('click', closeZoom);
zSc.addEventListener('click', e => { if (!zDrag) closeZoom(); });
let zDrag = false, zd = null;
zSc.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; zd = { x: e.clientX, y: e.clientY, l: zSc.scrollLeft, t: zSc.scrollTop }; zDrag = false; e.preventDefault(); });
addEventListener('pointermove', e => { if (!zd) return; const dx = e.clientX - zd.x, dy = e.clientY - zd.y; if (Math.abs(dx) + Math.abs(dy) > 5) zDrag = true; zSc.scrollLeft = zd.l - dx; zSc.scrollTop = zd.t - dy; });
addEventListener('pointerup', () => { zd = null; setTimeout(() => { zDrag = false; }, 0); });
C.next.addEventListener('click', e => {
  e.preventDefault();
  if (!matchMedia('(hover:hover)').matches && !C.next.classList.contains('open')) { C.next.classList.add('open'); return; }
  openCase(C.next.dataset.id);
});
C.next.setAttribute('data-cursor', '下一个');
addEventListener('keydown', e => { if (e.key === 'Escape' && !closeZoom()) closeCase(); });
function route() {
  const m = location.hash.match(/^#work-([a-z0-9-]+)$/);
  if (m && byId[m[1]]) openCase(m[1]);
  else if (current) closeCase(true);
}
addEventListener('popstate', route);
addEventListener('hashchange', route);

/* ---------- loader + intro ---------- */
const loader = $('.loader'), count = $('.ld-count'), bar = $('.ld-bar');
gsap.set('.hero-name', { xPercent: -50, yPercent: innerWidth < 700 ? -150 : -96, x: 0, y: 0 });
const ldChars = split($('.ld-name'));
const heroChars = $$('.hero-name [data-split]').flatMap(split);
const preload = [...ORDER.map(id => img(cover(byId[id]), true)), ...FEAT.map(id => img(cover(byId[id])))];
let loaded = 0;
const prog = { v: 0 };
function bump() {
  loaded++;
  gsap.to(prog, { v: loaded / preload.length, duration: 0.6, ease: 'power2.out', overwrite: true,
    onUpdate: () => { count.textContent = Math.round(prog.v * 100); bar.style.transform = `scaleX(${prog.v})`; } });
}
const loads = preload.map(src => new Promise(res => { const i = new Image(); i.onload = i.onerror = () => { bump(); res(); }; i.src = src; }));
gsap.from(ldChars, { yPercent: 110, duration: 1.1, ease: 'expo.out', stagger: 0.05 });
const ready = Promise.race([
  Promise.all([...loads, document.fonts ? document.fonts.ready : 0, new Promise(r => setTimeout(r, RM ? 0 : 1500))]),
  new Promise(r => setTimeout(r, 7000))
]);

ready.then(() => {
  const done = () => {
    loader.remove();
    document.body.classList.remove('is-loading');
    lenis && lenis.start();
    ScrollTrigger.refresh();
    route();
  };
  if (RM) { gsap.to(loader, { opacity: 0, duration: 0.3, onComplete: done }); return; }
  gsap.set(heroChars, { yPercent: 110 });
  gsap.set('.hero-foot > *', { opacity: 0, y: 24 });
  gsap.set(scene, { scale: 0.55 });
  R.intro = -200;
  const tl = gsap.timeline({ onComplete: done });
  tl.to(prog, { v: 1, duration: 0.4, onUpdate: () => { count.textContent = Math.round(prog.v * 100); bar.style.transform = `scaleX(${prog.v})`; } })
    .to(ldChars, { yPercent: -110, duration: 0.8, ease: 'expo.in', stagger: 0.025 })
    .to(count, { opacity: 0, duration: 0.4 }, '<')
    .to(loader, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.2, ease: 'expo.inOut' }, '-=0.25')
    .to(R, { intro: 0, duration: 2.6, ease: 'expo.out' }, '-=0.75')
    .to(scene, { scale: 1, duration: 2.2, ease: 'expo.out' }, '<')
    .to(heroChars, { yPercent: 0, duration: 1.3, ease: 'expo.out', stagger: 0.05 }, '<0.15')
    .to('.hero-foot > *', { opacity: 1, y: 0, duration: 1, ease: 'expo.out', stagger: 0.08 }, '<0.4');
  tl.call(() => { document.body.classList.remove('is-loading'); lenis && lenis.start(); }, null, '-=1.6');
});

/* nav colour follows the section underneath it */
ScrollTrigger.create({ trigger: '.state', start: 'top top+=40', end: 'bottom top+=40', toggleClass: { targets: '.nav', className: 'on-dark' } });
ScrollTrigger.create({ trigger: '.contact', start: 'top top+=40', end: 'bottom top+=40', toggleClass: { targets: '.nav', className: 'on-blue' } });

/* hero responds to scroll: the ring tips forward and grows as you leave */
if (!RM) {
  gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } })
    .to(R, { tilt: -38, ease: 'none' }, 0)
    .to(scene, { yPercent: 0, y: () => innerHeight * 0.12, ease: 'none' }, 0)
    .to('.hero-name', { opacity: 0, y: -60, ease: 'none' }, 0)
    .to('.hero-foot', { opacity: 0, y: 40, ease: 'none' }, 0);
}
}
