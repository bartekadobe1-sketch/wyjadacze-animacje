/* Engine: szablony animacji + renderowanie klatek (wspólne dla podglądu i eksportu) */
(function () {
  'use strict';
  try { if (!document.querySelector('link[data-kaushan]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Kaushan+Script&display=swap'; l.dataset.kaushan = '1'; document.head.appendChild(l); } } catch (e) {}
  try { [['trG', 'family=Geist+Mono:wght@100..900'], ['fmA', 'family=Anybody:ital,wdth,wght@0,50..150,100..900;1,50..150,100..900'], ['wyB', 'family=Boldonse'], ['wyG4', 'family=Geom'], ['wyG7', 'family=Geom:wght@700'], ['wyG8', 'family=Geom:wght@800'], ['srI', 'family=Inter:ital,wght@0,400..800;1,400..800']].forEach(([k, q]) => { if (!document.querySelector('link[data-' + k + ']')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?' + q + '&display=swap'; l.setAttribute('data-' + k, '1'); document.head.appendChild(l); } }); } catch (e) {}

  /* ---------- matematyka / easing ---------- */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const P = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const lerp = (a, b, t) => a + (b - a) * t;
  const E = {
    outCubic: x => 1 - Math.pow(1 - x, 3),
    inCubic: x => x * x * x,
    inOut: x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
    outBack: (x, s = 1.9) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2),
    inBack: (x, s = 1.7) => (s + 1) * x * x * x - s * x * x,
  };
  // galaretowata sprężyna 0 -> 1 z przestrzeleniem
  const spring = d => (d <= 0 ? 0 : 1 - Math.exp(-d * 7) * Math.cos(d * 15));
  // squish po kliknięciu: zwraca [sx, sy]
  function press(lt, tc, amt = 1) {
    if (SKIN === 'gossip') amt *= 0.3;
    const d = lt - tc;
    if (d < 0 || d > 0.9) return [1, 1];
    const w = Math.exp(-d * 8) * Math.cos(d * 26) * amt;
    return [1 + 0.1 * w, 1 - 0.16 * w];
  }
  // wejście "jelly": skala + squash
  function jellyIn(lt, t0) {
    const d = lt - t0;
    if (d <= 0) return [0, 0];
    if (SKIN === 'gossip') { const s = E.outCubic(P(d, 0, 0.45)); return [s, s]; }
    const s = spring(d);
    const wob = Math.exp(-d * 6) * Math.sin(d * 18) * 0.18;
    return [s * (1 + wob), s * (1 - wob)];
  }
  function outro(lt, dur, len = 0.38) {
    const o = P(lt, dur - len, dur);
    if (o <= 0) return 1;
    return Math.max(0, 1 - E.inBack(o, 2.2));
  }

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  /* ---------- kolory ---------- */
  function hexToRgb(h) {
    h = String(h || '#000');
    if (h.startsWith('rgb')) return (h.match(/\d+/g) || [0, 0, 0]).slice(0, 3).map(Number);
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h.slice(0, 6), 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(h, to, t) {
    const a = hexToRgb(h), b = hexToRgb(to);
    const c = a.map((v, i) => Math.round(lerp(v, b[i], t)));
    return 'rgb(' + c.join(',') + ')';
  }
  const shade = (h, t) => (t < 0 ? mix(h, '#2a0f33', -t) : mix(h, '#ffffff', t));

  /* ---------- czcionki ---------- */
  const FONTS = {
    'Baloo 2': 800,
    'Fredoka': 700,
    'Lilita One': 400,
    'Nunito': 900,
    'Anton': 400,
    'Bebas Neue': 400,
    'Kaushan Script': 400,
    'DM Sans': 800,
    'Inter': 700,
    'Boldonse': 400,
    'Geom': 800,
  };
  let SKIN = 'squishy';
  const NEON = ['#ff3d9a', '#ff8a3d', '#25d9e8', '#ffd23f', '#b44cff', '#ffffff'];
  const GOSSIP = ['#ffffff', '#ffffff', '#ffd1e6', '#f7a8cc', '#e2367f'];
  const GD = '#c2306f', GSH = 'rgba(150,30,85,0.22)';
  // papierowe serce (złożone na pół) jak w identyfikacji Plotkar
  function paperHeart(ctx, x, y, size, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.scale(size / 24, size / 24); ctx.translate(-12, -12);
    ctx.save(); ctx.shadowColor = 'rgba(140,20,70,0.35)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 1.5; ctx.fillStyle = '#e2367f'; ctx.fill(ICON.heart); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 12, 24); ctx.clip();
    const g = ctx.createLinearGradient(2, 4, 12, 20); g.addColorStop(0, '#ff6fa8'); g.addColorStop(1, '#ee4b8d'); ctx.fillStyle = g; ctx.fill(ICON.heart); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(12, 0, 12, 24); ctx.clip();
    const g2 = ctx.createLinearGradient(12, 4, 22, 20); g2.addColorStop(0, '#d81f6a'); g2.addColorStop(1, '#c0185b'); ctx.fillStyle = g2; ctx.fill(ICON.heart); ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(12, 5.2); ctx.lineTo(12, 21); ctx.stroke();
    ctx.restore();
  }
  // papierowa chmurka
  function paperCloud(ctx, x, y, w) {
    const h = w * 0.42;
    const path = () => { ctx.beginPath(); ctx.moveTo(x - w / 2, y + h / 2); ctx.arc(x - w * 0.28, y + h * 0.12, h * 0.38, Math.PI * 0.95, Math.PI * 1.6); ctx.arc(x, y - h * 0.08, h * 0.5, Math.PI * 1.15, Math.PI * 1.9); ctx.arc(x + w * 0.27, y + h * 0.1, h * 0.36, Math.PI * 1.35, Math.PI * 0.1); ctx.lineTo(x + w / 2, y + h / 2); ctx.closePath(); };
    ctx.save(); path(); ctx.shadowColor = 'rgba(150,40,90,0.18)'; ctx.shadowBlur = w * 0.08; ctx.shadowOffsetY = w * 0.03;
    const g = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#f3e6ee'); ctx.fillStyle = g; ctx.fill(); ctx.restore();
  }
  const SKIN_OPT = { k: 'skin', l: 'Styl', t: 'select', o: [['squishy', 'Squishy (Roblox)'], ['neon', 'Neon (GTA 6)'], ['gossip', 'Plotkary (newsy, Y2K)'], ['wyjadacze', 'Wyjadacze (kulinarny)'], ['fightmode', 'Fight Mode (gala)'], ['teraz', 'TERAZ WP (newsowy)']] };
  const F = (font, size, w) => `${w || FONTS[font] || 800} ${Math.round(size)}px "${font}", "Baloo 2", system-ui, sans-serif`;

  /* ---------- obrazki ---------- */
  const imgs = new Map();
  function getImg(src) {
    if (!src) return null;
    let e = imgs.get(src);
    if (!e) {
      const im = new Image();
      e = { im, ok: false, p: null };
      e.p = new Promise(res => {
        im.onload = () => { e.ok = true; res(im); if (Engine.onImage) Engine.onImage(); };
        im.onerror = () => res(null);
      });
      im.src = src;
      imgs.set(src, e);
    }
    return e.ok ? e.im : null;
  }
  function loadImg(src) { if (!src) return Promise.resolve(null); getImg(src); return imgs.get(src).p; }

  /* ---------- prymitywy rysowania ---------- */
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  // "squishy" przycisk 3D: cień, gradient, biały obrys, połysk
  function jelly(ctx, x, y, w, h, r, c1, c2, outline = '#ffffff', ow) {
    if (SKIN === 'gossip') {
      // płaski, spokojny róż z miękkim cieniem
      ctx.save(); ctx.shadowColor = GSH; ctx.shadowBlur = h * 0.4; ctx.shadowOffsetY = h * 0.1;
      rr(ctx, x, y, w, h, r);
      const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, c1); g.addColorStop(1, c2);
      ctx.fillStyle = g; ctx.fill(); ctx.restore();
      rr(ctx, x + h * 0.06, y + h * 0.06, w - h * 0.12, h - h * 0.12, Math.max(2, r - h * 0.06));
      ctx.lineWidth = Math.max(1.5, h * 0.022); ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.stroke();
      return;
    }
    if (SKIN === 'neon') {
      r = Math.min(r, h * 0.24);
      const depth = h * 0.09;
      rr(ctx, x, y + depth, w, h, r); ctx.fillStyle = '#0d0016'; ctx.fill();
      ctx.save(); ctx.shadowColor = c1; ctx.shadowBlur = h * 0.5;
      rr(ctx, x, y, w, h, r);
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, c1); g.addColorStop(1, c2);
      ctx.fillStyle = g; ctx.fill(); ctx.restore();
      rr(ctx, x, y, w, h, r); ctx.lineWidth = Math.max(4, h * 0.06); ctx.strokeStyle = '#12001f'; ctx.stroke();
      rr(ctx, x + h * 0.08, y + h * 0.08, w - h * 0.16, h - h * 0.16, Math.max(2, r - h * 0.08));
      ctx.lineWidth = Math.max(2, h * 0.02); ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.stroke();
      ctx.save(); rr(ctx, x, y, w, h, r); ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.55, y); ctx.lineTo(x + w * 0.4, y + h); ctx.lineTo(x, y + h); ctx.fill();
      ctx.restore();
      return;
    }
    ow = ow == null ? Math.max(4, h * 0.07) : ow;
    const depth = h * 0.11;
    rr(ctx, x, y + depth, w, h, r);
    ctx.fillStyle = shade(c2, -0.35);
    ctx.fill();
    rr(ctx, x, y, w, h, r);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; ctx.fill();
    if (ow > 0) { ctx.lineWidth = ow; ctx.strokeStyle = outline; ctx.stroke(); }
    ctx.save();
    rr(ctx, x + h * 0.14, y + h * 0.1, w - h * 0.28, h * 0.3, h * 0.15);
    ctx.fillStyle = 'rgba(255,255,255,0.42)'; ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + h * 0.34, y + h * 0.3, h * 0.07, h * 0.05, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
    ctx.restore();
  }
  function stickerText(ctx, text, x, y, size, font, fill, stroke, sw, align = 'center', shadow) {
    if (SKIN === 'gossip') {
      ctx.save(); ctx.font = F(font, size); ctx.textAlign = align; ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(140,20,75,0.32)'; ctx.shadowBlur = size * 0.14; ctx.shadowOffsetY = size * 0.04;
      ctx.fillStyle = fill; ctx.fillText(text, x, y);
      ctx.restore();
      return;
    }
    if (SKIN === 'neon') {
      ctx.save(); ctx.translate(x, y); ctx.transform(1, 0, -0.13, 1, 0, 0);
      ctx.font = F(font, size); ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      if (sw) { ctx.lineWidth = sw; ctx.strokeStyle = '#12001f'; ctx.save(); ctx.translate(size * 0.05, size * 0.07); ctx.strokeText(text, 0, 0); ctx.fillStyle = '#12001f'; ctx.fillText(text, 0, 0); ctx.restore(); ctx.strokeText(text, 0, 0); }
      ctx.shadowColor = stroke || '#ff3d9a'; ctx.shadowBlur = size * 0.35;
      ctx.fillStyle = fill; ctx.fillText(text, 0, 0);
      ctx.restore();
      return;
    }
    ctx.font = F(font, size);
    ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.miterLimit = 2;
    if (shadow) { ctx.fillStyle = shadow; ctx.fillText(text, x, y + size * 0.09); if (sw) { ctx.lineWidth = sw; ctx.strokeStyle = shadow; ctx.strokeText(text, x, y + size * 0.09); } }
    if (sw) { ctx.lineWidth = sw; ctx.strokeStyle = stroke; ctx.strokeText(text, x, y); }
    ctx.fillStyle = fill; ctx.fillText(text, x, y);
  }
  function wrap(ctx, text, maxW) {
    const out = [];
    String(text || '').split('\n').forEach(par => {
      const words = par.split(/(\s+)/);
      let line = '';
      for (const w of words) {
        const test = line + w;
        if (ctx.measureText(test).width <= maxW || !line.trim()) {
          if (ctx.measureText(test).width > maxW && !line.trim()) {
            // bardzo długie słowo: tnij po znakach
            let chunk = '';
            for (const ch of Array.from(w)) {
              if (ctx.measureText(chunk + ch).width > maxW && chunk) { out.push(chunk); chunk = ch; } else chunk += ch;
            }
            line = chunk;
          } else line = test;
        } else { out.push(line.trimEnd()); line = w.trimStart(); }
      }
      out.push(line.trimEnd());
    });
    return out;
  }

  /* ---------- ikony (Material Icons, Apache 2.0) ---------- */
  const ICON = {
    thumb: new Path2D('M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z'),
    bell: new Path2D('M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z'),
    check: new Path2D('M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z'),
    heart: new Path2D('M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z'),
    send: new Path2D('M2.01 21L23 12 2.01 3 2 10l15 2-15 2z'),
  };
  function icon(ctx, name, cx, cy, size, fill, stroke, sw) {
    ctx.save();
    ctx.translate(cx - size / 2, cy - size / 2);
    ctx.scale(size / 24, size / 24);
    if (stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = sw * 24 / size; ctx.strokeStyle = stroke; ctx.stroke(ICON[name]); }
    ctx.fillStyle = fill; ctx.fill(ICON[name]);
    ctx.restore();
  }
  function star(ctx, x, y, r, rot, fill) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 ? r * 0.48 : r;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath(); ctx.fillStyle = fill; ctx.lineJoin = 'round'; ctx.lineWidth = r * 0.28; ctx.strokeStyle = fill; ctx.stroke(); ctx.fill();
    ctx.restore();
  }
  function sparkle(ctx, x, y, r, a) {
    if (SKIN === 'gossip') return;
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.quadraticCurveTo(0, 0, r, 0); ctx.quadraticCurveTo(0, 0, 0, r);
    ctx.quadraticCurveTo(0, 0, -r, 0); ctx.quadraticCurveTo(0, 0, 0, -r);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.restore();
  }
  const CONFETTI = ['#ff5fa2', '#ffd23f', '#7ee0c3', '#9b8cff', '#7cc8ff', '#ffffff', '#ff9a5c'];
  // eksplozja serduszek / gwiazdek / kropek
  function burst(ctx, lt, t0, x, y, seed, n = 16, power = 260, kinds = ['heart', 'star', 'dot']) {
    if (SKIN === 'gossip') return;
    const d = lt - t0;
    if (d < 0 || d > 1.4) return;
    const R = rng(seed);
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + R() * 0.6;
      const sp = power * (0.55 + R() * 0.6);
      const life = 0.8 + R() * 0.5;
      const p = d / life; if (p >= 1) { R(); R(); R(); continue; }
      const e = E.outCubic(p);
      const px = x + Math.cos(ang) * sp * e;
      const py = y + Math.sin(ang) * sp * e + 120 * p * p;
      const sz = (14 + R() * 18) * (1 - p * 0.4);
      const pal = SKIN === 'neon' ? NEON : SKIN === 'gossip' ? GOSSIP : CONFETTI;
      const col = pal[Math.floor(R() * pal.length)];
      let kind = kinds[Math.floor(R() * kinds.length)];
      if (SKIN === 'neon' && kind === 'heart') kind = 'cash';
      if (SKIN === 'gossip') kind = kind === 'heart' ? 'paper' : kind === 'star' ? 'spark' : 'dot';
      ctx.save(); ctx.globalAlpha *= 1 - E.inCubic(p);
      if (kind === 'paper') paperHeart(ctx, px, py, sz * 2, ang * 0.3);
      else if (kind === 'spark') sparkle(ctx, px, py, sz * 1.1, 1);
      else if (kind === 'cash') { ctx.font = F('Anton', sz * 2.4); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.strokeStyle = '#08331a'; ctx.strokeText('$', px, py); ctx.fillStyle = '#3cff8f'; ctx.fillText('$', px, py); }
      else if (kind === 'heart') icon(ctx, 'heart', px, py, sz * 2, col, '#ffffff', 3);
      else if (kind === 'star') star(ctx, px, py, sz, ang + d * 4, col);
      else { ctx.beginPath(); ctx.arc(px, py, sz * 0.45, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); }
      ctx.restore();
    }
  }
  // kursor (biała strzałka z ciemnym obrysem) – czubek w (x,y)
  function cursor(ctx, x, y, s, pressed) {
    ctx.save(); ctx.translate(x, y); const k = s * (pressed ? 0.86 : 1); ctx.scale(k, k);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(0, 62); ctx.lineTo(15, 48); ctx.lineTo(26, 72); ctx.lineTo(37, 67);
    ctx.lineTo(26, 43); ctx.lineTo(45, 43); ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.save(); ctx.translate(4, 6); ctx.fillStyle = 'rgba(40,10,50,0.28)'; ctx.fill(); ctx.restore();
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = '#2b1640'; ctx.stroke();
    ctx.restore();
  }
  function ripple(ctx, lt, tc, x, y, col = '#ffffff') {
    const d = lt - tc; if (d < 0 || d > 0.6) return;
    const p = d / 0.6;
    ctx.save(); ctx.globalAlpha *= 1 - p; ctx.lineWidth = 10 * (1 - p) + 2; ctx.strokeStyle = col;
    ctx.beginPath(); ctx.arc(x, y, 20 + 90 * E.outCubic(p), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  // ruch kursora po trasie punktów [t, x, y]
  function path(lt, pts) {
    if (lt <= pts[0][0]) return [pts[0][1], pts[0][2]];
    for (let i = 1; i < pts.length; i++) {
      if (lt <= pts[i][0]) {
        const a = pts[i - 1], b = pts[i];
        const e = E.inOut(P(lt, a[0], b[0]));
        return [lerp(a[1], b[1], e), lerp(a[2], b[2], e)];
      }
    }
    const l = pts[pts.length - 1]; return [l[1], l[2]];
  }
  function avatar(ctx, src, x, y, r, ring = '#ffffff', ringW = 8) {
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    const im = getImg(src);
    if (im) { ctx.save(); ctx.clip(); ctx.drawImage(im, x - r, y - r, r * 2, r * 2); ctx.restore(); }
    else { ctx.fillStyle = '#ffd6ea'; ctx.fill(); }
    if (ringW) { ctx.lineWidth = ringW; ctx.strokeStyle = ring; ctx.stroke(); }
    ctx.restore();
  }

  const mctx = document.createElement('canvas').getContext('2d');

  /* =====================================================================
     SZABLONY
     ===================================================================== */
  const FONT_OPTS = Object.keys(FONTS);
  const TPL = {};

  /* ---------- 1. SUBSKRYBUJ ---------- */
  TPL.subscribe = {
    label: 'Subskrybuj',
    desc: 'Przycisk + kliknięcie + dzwoneczek',
    dur: 4,
    defaults: {
      text: 'SUBSKRYBUJ', textAfter: 'SUBSKRYBUJESZ', c1: '#ff7ab6', c2: '#ff2f86', cAfter: '#b9a6ff',
      font: 'Baloo 2', showAvatar: true, avatar: '', showBell: true, showCursor: true, clickAt: 1.3, confetti: true, skin: 'squishy',
    },
    fields: [
      SKIN_OPT,
      { k: 'text', l: 'Napis na przycisku', t: 'text' },
      { k: 'textAfter', l: 'Napis po kliknięciu', t: 'text' },
      { k: 'c1', l: 'Kolor (góra)', t: 'color' },
      { k: 'c2', l: 'Kolor (dół)', t: 'color' },
      { k: 'cAfter', l: 'Kolor po kliknięciu', t: 'color' },
      { k: 'font', l: 'Czcionka', t: 'select', o: FONT_OPTS },
      { k: 'clickAt', l: 'Kliknięcie (s)', t: 'num', min: 0.4, max: 10, step: 0.05 },
      { k: 'showAvatar', l: 'Profilowe na przycisku', t: 'bool' },
      { k: 'avatar', l: 'Inne profilowe', t: 'image' },
      { k: 'showBell', l: 'Dzwoneczek', t: 'bool' },
      { k: 'showCursor', l: 'Kursor', t: 'bool' },
      { k: 'confetti', l: 'Serduszka i gwiazdki', t: 'bool' },
    ],
    layout(p) {
      mctx.font = F(p.font, 76);
      const w1 = mctx.measureText(p.text).width, w2 = mctx.measureText(p.textAfter).width + 80;
      const av = p.showAvatar ? 118 : 0;
      const bw1 = w1 + 130 + av, bw2 = w2 + 130 + av;
      const bh = 160, bell = p.showBell ? 160 : 0, gap = p.showBell ? 34 : 0;
      return { bw1, bw2, bh, bell, gap, av, W: Math.max(bw1, bw2) + gap + bell };
    },
    box(p) { const L = this.layout(p); return { w: L.W + 40, h: 230 }; },
    draw(ctx, p, lt, dur, env) {
      const L = this.layout(p);
      const tc = p.clickAt, tb = tc + 0.9;
      const clicked = lt >= tc;
      const sw = E.outBack(P(lt, tc, tc + 0.3), 1.2);
      const bw = lerp(L.bw1, L.bw2, sw);
      const total = bw + L.gap + L.bell;
      const x0 = -total / 2, y0 = -L.bh / 2;
      const [jx, jy] = jellyIn(lt, 0);
      const out = outro(lt, dur);
      const seed = hash(env.id || 'sub');

      // --- przycisk
      ctx.save();
      const bcx = x0 + bw / 2;
      const [px, py] = press(lt, tc);
      ctx.translate(bcx, 0); ctx.scale(jx * px * out, jy * py * out); ctx.translate(-bcx, 0);
      const mixT = P(lt, tc, tc + 0.18);
      const c1 = mixT > 0 ? mix(p.c1, p.cAfter, mixT) : p.c1;
      const c2 = mixT > 0 ? mix(p.c2, shade(p.cAfter, -0.15), mixT) : p.c2;
      jelly(ctx, x0, y0, bw, L.bh, L.bh / 2, c1, c2);
      let tx = x0 + bw / 2;
      if (p.showAvatar) {
        avatar(ctx, p.avatar || env.avatar, x0 + 26 + L.av / 2, 0, L.av / 2 - 6, '#ffffff', 8);
        tx += L.av / 2 - 6;
      }
      const label = clicked ? p.textAfter : p.text;
      if (clicked) {
        ctx.font = F(p.font, 76);
        const tw = ctx.measureText(label).width;
        const ck = E.outBack(P(lt, tc + 0.05, tc + 0.35), 2.5);
        if (ck > 0) icon(ctx, 'check', tx - tw / 2 - 12 + 4, 2, 60 * ck, '#ffffff', '#ffffff', 4);
        tx += 38;
      }
      ctx.globalAlpha *= clicked ? P(lt, tc, tc + 0.12) : 1;
      stickerText(ctx, label, tx, 4, 76, p.font, '#ffffff', shade(clicked ? p.cAfter : p.c2, -0.45), 14);
      ctx.restore();

      // --- dzwoneczek
      if (p.showBell) {
        const bx = x0 + bw + L.gap + L.bell / 2;
        const [bjx, bjy] = jellyIn(lt, 0.22);
        const [qx, qy] = press(lt, tb);
        ctx.save();
        ctx.translate(bx, 0); ctx.scale(bjx * qx * out, bjy * qy * out);
        const rung = lt >= tb;
        const nb = SKIN === 'neon';
        jelly(ctx, -L.bell / 2, -L.bell / 2, L.bell, L.bell, L.bell / 2, rung ? (nb ? '#25d9e8' : '#ffe680') : (nb ? '#3a2358' : '#ffffff'), rung ? (nb ? '#b44cff' : '#ffb92e') : (nb ? '#1a0b2e' : '#ece3ff'));
        const d = lt - tb;
        const rot = rung ? 0.55 * Math.exp(-d * 2.6) * Math.sin(d * 28) : 0;
        ctx.save(); ctx.translate(0, -30); ctx.rotate(rot); ctx.translate(0, 30);
        icon(ctx, 'bell', 0, -4, 92, rung ? '#ffffff' : (nb ? '#c9a8ff' : '#b49ad8'), rung ? (nb ? '#12001f' : '#c97a00') : null, 6);
        ctx.restore();
        if (rung && d < 1.2) {
          ctx.save(); ctx.globalAlpha *= 1 - P(d, 0.6, 1.2); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 9; ctx.lineCap = 'round';
          for (const s of [-1, 1]) {
            for (let i = 0; i < 2; i++) {
              ctx.beginPath(); ctx.arc(0, -6, 108 + i * 26, s > 0 ? -0.5 : Math.PI - 0.5 + 0.0, s > 0 ? 0.5 : Math.PI + 0.5); ctx.stroke();
            }
          }
          ctx.restore();
        }
        ctx.restore();
        if (p.confetti) burst(ctx, lt, tb, bx, 0, seed + 7, 10, 190, ['star', 'dot']);
      }

      if (p.confetti) burst(ctx, lt, tc, bcx, 0, seed, 18, 300);
      // migające iskierki
      if (lt > 0.3) for (let i = 0; i < 4; i++) {
        const R = rng(seed + i * 31); const ph = (lt * 1.3 + R()) % 1;
        sparkle(ctx, x0 + R() * total, (R() - 0.5) * 220, 14 + R() * 12, Math.sin(ph * Math.PI) * out);
      }

      // --- kursor
      if (p.showCursor) {
        const pts = [[0.35, total / 2 + 260, 330], [tc - 0.05, bcx + bw * 0.12, 34]];
        if (p.showBell) {
          const bx = x0 + bw + L.gap + L.bell / 2;
          pts.push([tc + 0.35, bcx + bw * 0.12, 34], [tb - 0.05, bx + 10, 20], [tb + 0.4, bx + 10, 20], [tb + 1.1, bx + 240, 300]);
        } else pts.push([tc + 0.45, bcx + bw * 0.12, 34], [tc + 1.1, total / 2 + 240, 300]);
        const [cx, cy] = path(lt, pts);
        const appear = P(lt, 0.35, 0.6), leave = 1 - P(lt, (p.showBell ? tb : tc) + 0.7, (p.showBell ? tb : tc) + 1.1);
        ripple(ctx, lt, tc, bcx + bw * 0.12, 34);
        if (p.showBell) ripple(ctx, lt, tb, x0 + bw + L.gap + L.bell / 2 + 10, 20);
        const pr = Math.abs(lt - tc) < 0.08 || (p.showBell && Math.abs(lt - tb) < 0.08);
        ctx.save(); ctx.globalAlpha *= appear * leave * out; cursor(ctx, cx, cy, 1.25, pr); ctx.restore();
      }
    },
  };

  /* ---------- 2. ŁAPKA W GÓRĘ ---------- */
  TPL.like = {
    label: 'Łapka w górę',
    desc: 'Kliknięcie łapki + wybuch serduszek',
    dur: 3,
    defaults: {
      label: 'ZOSTAW ŁAPKĘ!', showLabel: true, c1: '#ff9ccd', c2: '#ff3f93', bubble: '#ffffff', labelColor: '#ffffff',
      labelStroke: '#ff3f93', font: 'Baloo 2', showCursor: true, clickAt: 1.05, plus: '+1', confetti: true, skin: 'squishy',
    },
    fields: [
      SKIN_OPT,
      { k: 'label', l: 'Podpis', t: 'text' },
      { k: 'showLabel', l: 'Pokaż podpis', t: 'bool' },
      { k: 'c1', l: 'Łapka (góra)', t: 'color' },
      { k: 'c2', l: 'Łapka (dół)', t: 'color' },
      { k: 'bubble', l: 'Kolor bańki', t: 'color' },
      { k: 'labelColor', l: 'Kolor podpisu', t: 'color' },
      { k: 'labelStroke', l: 'Obrys podpisu', t: 'color' },
      { k: 'plus', l: 'Wyskakujący tekst (np. +1)', t: 'text' },
      { k: 'font', l: 'Czcionka', t: 'select', o: FONT_OPTS },
      { k: 'clickAt', l: 'Kliknięcie (s)', t: 'num', min: 0.3, max: 10, step: 0.05 },
      { k: 'showCursor', l: 'Kursor', t: 'bool' },
      { k: 'confetti', l: 'Serduszka i gwiazdki', t: 'bool' },
    ],
    box(p) {
      mctx.font = F(p.font, 84);
      const lw = p.showLabel ? mctx.measureText(p.label).width + 60 : 0;
      return { w: Math.max(400, lw), h: p.showLabel ? 560 : 420, oy: p.showLabel ? 40 : -40 };
    },
    draw(ctx, p, lt, dur, env) {
      const tc = p.clickAt, out = outro(lt, dur), seed = hash(env.id || 'like');
      const by = -40, R = 165;
      const [jx, jy] = jellyIn(lt, 0);
      const [px, py] = press(lt, tc, 1.3);
      const liked = lt >= tc;
      ctx.save();
      ctx.translate(0, by); ctx.scale(jx * px * out, jy * py * out);
      // bańka
      const neon = SKIN === 'neon';
      ctx.beginPath(); ctx.arc(0, 16, R, 0, Math.PI * 2); ctx.fillStyle = neon ? '#0d0016' : 'rgba(60,10,70,0.22)'; ctx.fill();
      if (neon) {
        ctx.save(); ctx.shadowColor = liked ? p.c1 : '#b44cff'; ctx.shadowBlur = 60;
        ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2);
        const ng = ctx.createLinearGradient(0, -R, 0, R); ng.addColorStop(0, shade(p.bubble, 0.12)); ng.addColorStop(1, p.bubble);
        ctx.fillStyle = ng; ctx.fill(); ctx.restore();
        ctx.lineWidth = 12; ctx.strokeStyle = liked ? p.c1 : '#5b3a86'; ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, R - 18, 0, Math.PI * 2); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.stroke();
      } else {
      const g = ctx.createRadialGradient(-50, -60, 20, 0, 0, R);
      g.addColorStop(0, '#ffffff'); g.addColorStop(1, p.bubble === '#ffffff' ? '#f1e8ff' : shade(p.bubble, -0.1));
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fillStyle = p.bubble === '#ffffff' ? g : p.bubble; ctx.fill();
      ctx.lineWidth = 12; ctx.strokeStyle = liked ? p.c2 : '#e6dcf5'; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(-70, -88, 34, 18, -0.6, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
      }
      // łapka
      const d = lt - tc;
      const tilt = liked ? -0.45 * Math.exp(-d * 4) * Math.sin(d * 14 + 0.2) : Math.sin(lt * 5) * 0.04;
      const grow = liked ? 1 + 0.25 * Math.exp(-d * 5) * Math.sin(d * 16) : 1;
      ctx.save(); ctx.translate(0, 6); ctx.rotate(tilt - 0.0); ctx.scale(grow, grow);
      if (liked) {
        ctx.save(); ctx.translate(-95, -95); ctx.scale(190 / 24, 190 / 24);
        const tg = ctx.createLinearGradient(0, 0, 0, 24); tg.addColorStop(0, p.c1); tg.addColorStop(1, p.c2);
        ctx.lineJoin = 'round'; ctx.lineWidth = 2.2; ctx.strokeStyle = neon ? '#12001f' : '#ffffff'; ctx.stroke(ICON.thumb);
        if (neon) { ctx.shadowColor = p.c1; ctx.shadowBlur = 4; }
        ctx.fillStyle = tg; ctx.fill(ICON.thumb);
        ctx.restore();
        ctx.save(); ctx.globalAlpha *= 0.55; ctx.beginPath(); ctx.ellipse(20, -40, 16, 9, -0.7, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
      } else {
        icon(ctx, 'thumb', 0, 0, 190, neon ? '#3a2358' : '#ffffff', neon ? '#8f6bc4' : '#c9b8e6', 14);
      }
      ctx.restore();
      ctx.restore();

      if (p.confetti) burst(ctx, lt, tc, 0, by, seed, 20, 330);
      // +1
      if (p.plus && liked) {
        const q = P(lt, tc + 0.05, tc + 1.1);
        ctx.save(); ctx.globalAlpha *= (1 - E.inCubic(q)) * out;
        const s = E.outBack(P(lt, tc + 0.05, tc + 0.35), 2.4);
        ctx.translate(150, by - 150 - 120 * E.outCubic(q)); ctx.scale(s, s); ctx.rotate(0.15);
        stickerText(ctx, p.plus, 0, 0, 92, p.font, '#ffffff', p.c2, 16);
        ctx.restore();
      }
      // podpis
      if (p.showLabel) {
        const [lx, ly] = jellyIn(lt, 0.28);
        const wob = Math.sin(lt * 4) * 0.03;
        ctx.save(); ctx.translate(0, 238); ctx.rotate(wob); ctx.scale(lx * out, ly * out);
        stickerText(ctx, p.label, 0, 0, 84, p.font, p.labelColor, p.labelStroke, 20, 'center', shade(p.labelStroke, -0.45));
        ctx.restore();
      }
      // kursor
      if (p.showCursor) {
        const pts = [[0.3, 330, 300], [tc - 0.05, 40, by + 30], [tc + 0.35, 40, by + 30], [tc + 1, 330, 320]];
        const [cx, cy] = path(lt, pts);
        ripple(ctx, lt, tc, 40, by + 30);
        ctx.save(); ctx.globalAlpha *= P(lt, 0.3, 0.55) * (1 - P(lt, tc + 0.6, tc + 1)) * out;
        cursor(ctx, cx, cy, 1.25, Math.abs(lt - tc) < 0.08); ctx.restore();
      }
    },
  };

  /* ---------- 3. KOMENTARZ (styl YouTube) ---------- */
  const YT_THUMB_O = new Path2D('M9 21h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.58 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2zM9 9l4.34-4.34L12 10h9v2l-3 7H9V9zM1 9h4v12H1z');
  const YTF = (w, s) => `${w} ${Math.round(s)}px Roboto, Arial, sans-serif`;
  const YT_THEME = {
    light: { bg: '#ffffff', ink: '#0f0f0f', mute: '#606060', line: '#cccccc', lineOn: '#0f0f0f', btnOff: '#f2f2f2', btnOffInk: '#909090', btnOn: '#065fd4', btnOnInk: '#ffffff', hover: '#e5e5e5', caret: '#0f0f0f' },
    dark: { bg: '#0f0f0f', ink: '#f1f1f1', mute: '#aaaaaa', line: '#717171', lineOn: '#f1f1f1', btnOff: '#272727', btnOffInk: '#717171', btnOn: '#3ea6ff', btnOnInk: '#0f0f0f', hover: '#3f3f3f', caret: '#f1f1f1' },
  };
  const typeCache = new Map();
  function fmtLikes(v) {
    if (v < 1000) return String(v);
    if (v < 1e6) { const k = v / 1000; return (k < 10 ? k.toFixed(1).replace('.', ',').replace(',0', '') : Math.floor(k)) + ' tys.'; }
    const m = v / 1e6; return (m < 10 ? m.toFixed(1).replace('.', ',').replace(',0', '') : Math.floor(m)) + ' mln';
  }
  TPL.comment = {
    label: 'Komentarz',
    desc: 'Wpisywanie komentarza jak na YouTube',
    dur: 7,
    defaults: {
      name: '@Shinaah', text: 'Ale słodkie te squishy!! Napiszcie w komentarzu, które jest Wasze ulubione 💕',
      avatar: '', cps: 15, startType: 1.1, theme: 'light', placeholder: 'Dodaj komentarz…',
      btn: 'Skomentuj', cancel: 'Anuluj', showPosted: true, timeAgo: '1 sekundę temu', likes: '',
      likeCount: 30, likeFrom: 0, likeAt: 0.6, likeDur: 1.3,
      showCursor: true, card: true,
    },
    fields: [
      { k: 'name', l: 'Nazwa', t: 'text' },
      { k: 'text', l: 'Treść komentarza', t: 'textarea' },
      { k: 'cps', l: 'Szybkość pisania (znaki/s)', t: 'num', min: 3, max: 60, step: 1 },
      { k: 'startType', l: 'Start pisania (s)', t: 'num', min: 0.5, max: 10, step: 0.05 },
      { k: 'theme', l: 'Motyw YouTube', t: 'select', o: [['light', 'Jasny'], ['dark', 'Ciemny']] },
      { k: 'placeholder', l: 'Podpowiedź w polu', t: 'text' },
      { k: 'btn', l: 'Przycisk wysyłania', t: 'text' },
      { k: 'cancel', l: 'Przycisk anulowania', t: 'text' },
      { k: 'showPosted', l: 'Pokaż opublikowany komentarz', t: 'bool' },
      { k: 'timeAgo', l: 'Czas przy komentarzu', t: 'text' },
      { k: 'likeCount', l: 'Polubienia – licznik do (0 = brak)', t: 'num', min: 0, max: 100000000, step: 1 },
      { k: 'likeFrom', l: 'Polubienia – licznik od', t: 'num', min: 0, max: 100000000, step: 1 },
      { k: 'likeAt', l: 'Start licznika (s po opublikowaniu)', t: 'num', min: 0, max: 10, step: 0.05 },
      { k: 'likeDur', l: 'Czas liczenia (s)', t: 'num', min: 0.2, max: 10, step: 0.05 },
      { k: 'avatar', l: 'Inne profilowe', t: 'image' },
      { k: 'showCursor', l: 'Kursor myszy', t: 'bool' },
      { k: 'card', l: 'Tło karty (wyłącz = sam tekst)', t: 'bool' },
    ],
    // momenty wpisania kolejnych znaków – nierówne tempo jak przy prawdziwym pisaniu
    times(p) {
      const key = p.text + '|' + p.cps + '|' + p.startType;
      let t = typeCache.get(key);
      if (!t) {
        const chars = Array.from(p.text || ''), R = rng(hash(p.text || ''));
        let acc = p.startType; t = [];
        for (const ch of chars) {
          let d = (1 / Math.max(1, p.cps)) * (0.55 + R() * 0.9);
          if (ch === ' ') d *= 1.25; if (/[.,!?]/.test(ch)) d *= 1.8;
          acc += d; t.push(acc);
        }
        if (typeCache.size > 50) typeCache.clear();
        typeCache.set(key, t);
      }
      return t;
    },
    typedEnd(p) { const t = this.times(p); return t.length ? t[t.length - 1] : p.startType; },
    natural(p) {
      const extra = p.showPosted ? Math.max(2.4, (p.likeCount > 0 ? 0.22 + p.likeAt + p.likeDur + 1.4 : 0)) : 1.2;
      return Math.ceil((this.typedEnd(p) + 0.6 + extra) * 10) / 10;
    },
    layout(p) {
      const W = 1100, pad = 40, av = 40, gap = 28, fs = 38, lh = 52;
      const tx = -W / 2 + pad + av * 2 + gap, tw = W / 2 - pad - tx;
      mctx.font = YTF(400, fs);
      const lines = wrap(mctx, p.text, tw);
      const inputH = Math.max(av * 2, lines.length * lh + 22);
      const btnRow = 92;
      const H1 = pad * 2 + inputH + btnRow;
      // opublikowany komentarz
      const pTw = W / 2 - pad - tx;
      const postH = 46 + lines.length * lh + 70;
      const H2 = pad * 2 + av * 2 + 10 + 36 + postH;
      return { W, pad, av, gap, fs, lh, tx, tw, lines, inputH, btnRow, H1, H2, pTw, postH };
    },
    box(p) { const L = this.layout(p); return { w: L.W + 20, h: Math.max(L.H1, p.showPosted ? L.H2 : 0) + 20 }; },
    draw(ctx, p, lt, dur, env) {
      const C = YT_THEME[p.theme] || YT_THEME.light;
      const L = this.layout(p);
      const times = this.times(p), chars = Array.from(p.text || '');
      const tEnd = this.typedEnd(p);
      const tFocus = Math.max(0.35, p.startType - 0.45);
      const tc = tEnd + 0.6, tPost = tc + 0.22;
      const posted = p.showPosted && lt >= tPost;
      const out = outro(lt, dur, 0.3);
      const enter = E.outCubic(P(lt, 0, 0.35));
      // wysokość karty: przed wysłaniem pole + przyciski, potem pole + komentarz
      const hp = p.showPosted ? E.inOut(P(lt, tPost, tPost + 0.35)) : 0;
      const focus = lt >= tFocus && lt < tPost;
      const btnShow = p.showPosted ? (lt < tPost ? E.outCubic(P(lt, tFocus, tFocus + 0.15)) : 1 - P(lt, tPost, tPost + 0.12))
                                   : E.outCubic(P(lt, tFocus, tFocus + 0.15));
      // pole rośnie razem z tekstem, przyciski pojawiają się dopiero po kliknięciu (jak na YT)
      const nNow = times.filter(t => t <= lt).length;
      mctx.font = YTF(400, L.fs);
      const curL = nNow && lt < tPost ? wrap(mctx, chars.slice(0, nNow).join(''), L.tw).length : 1;
      const inH = Math.max(L.av * 2, curL * L.lh + 22);
      const fBtn = E.outCubic(P(lt, tFocus, tFocus + 0.2));
      const Hpre = L.pad * 2 + inH + L.btnRow * fBtn;
      const Hpost = L.pad * 2 + L.av * 2 + 46 + L.postH - 10;
      const H = lerp(Hpre, p.showPosted ? Hpost : Hpre, hp);
      const x0 = -L.W / 2, y0 = -L.H1 / 2;
      ctx.save();
      ctx.globalAlpha *= enter * (out > 0 ? Math.min(1, out * 1.5) : 0);
      ctx.translate(0, (1 - enter) * 40);
      if (p.card) {
        rr(ctx, x0, y0 + 10, L.W, H, 28); ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fill();
        rr(ctx, x0, y0, L.W, H, 28); ctx.fillStyle = C.bg; ctx.fill();
        rr(ctx, x0, y0, L.W, H, 28); ctx.clip();
      }
      // --- pole "Dodaj komentarz"
      const ay = y0 + L.pad + L.av;
      avatar(ctx, p.avatar || env.avatar, x0 + L.pad + L.av, ay, L.av, C.bg, 0);
      const sent = p.showPosted ? lt >= tPost : lt >= tc;
      const n = sent ? 0 : times.filter(t => t <= lt).length;
      const shown = chars.slice(0, n).join('');
      ctx.font = YTF(400, L.fs); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const lines = n ? wrap(ctx, shown, L.tw) : [];
      const ty = y0 + L.pad + 26;
      if (!n) { ctx.fillStyle = C.mute; ctx.fillText(p.placeholder, L.tx, ty); }
      else { ctx.fillStyle = C.ink; lines.forEach((ln, i) => ctx.fillText(ln, L.tx, ty + i * L.lh)); }
      // karetka
      if (focus && !sent) {
        const typingNow = lt > p.startType && lt < tEnd + 0.1;
        if (typingNow || Math.floor((lt - tFocus) * 1.9) % 2 === 0) {
          const li = Math.max(0, lines.length - 1), cw = n ? ctx.measureText(lines[li]).width : 0;
          ctx.fillStyle = C.caret; ctx.fillRect(L.tx + cw + 2, ty + li * L.lh - 22, 3, 44);
        }
      }
      // podkreślenie (rozwija się od środka przy kliknięciu)
      const curLines = sent ? 1 : Math.max(1, lines.length);
      const uy = y0 + L.pad + Math.max(L.av * 2 - 8, curLines * L.lh + 14);
      ctx.fillStyle = C.line; ctx.fillRect(L.tx, uy, L.tw, 2);
      const fl = focus ? E.outCubic(P(lt, tFocus, tFocus + 0.25)) : 0;
      if (fl > 0) { ctx.fillStyle = C.lineOn; const w = L.tw * fl; ctx.fillRect(L.tx + (L.tw - w) / 2, uy - 1, w, 4); }
      // --- przyciski: emoji | Anuluj | Skomentuj
      let bcx = 0, bcy = 0;
      if (btnShow > 0) {
        ctx.save(); ctx.globalAlpha *= btnShow;
        const by = uy + 24 + 30;
        // emotka
        ctx.strokeStyle = C.ink; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(L.tx + 20, by, 18, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(L.tx + 13, by - 5, 2.8, 0, 7); ctx.arc(L.tx + 27, by - 5, 2.8, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(L.tx + 20, by + 2, 9, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        ctx.font = YTF(500, 30);
        const sw2 = ctx.measureText(p.btn).width + 64, cw2 = ctx.measureText(p.cancel).width + 56, bh = 60;
        const sx = L.tx + L.tw - sw2, cx2 = sx - 16 - cw2;
        const enabled = n > 0 || (lt >= tc && lt < tPost);
        const [qx, qy] = press(lt, tc, 0.35);
        // Anuluj
        ctx.fillStyle = C.ink; ctx.textAlign = 'center'; ctx.fillText(p.cancel, cx2 + cw2 / 2, by + 1);
        // Skomentuj
        ctx.save(); ctx.translate(sx + sw2 / 2, by); ctx.scale(qx, qy);
        const pressing = lt >= tc - 0.02 && lt < tc + 0.15;
        rr(ctx, -sw2 / 2, -bh / 2, sw2, bh, bh / 2);
        ctx.fillStyle = enabled ? (pressing ? mix(C.btnOn, '#000000', 0.18) : C.btnOn) : C.btnOff; ctx.fill();
        ctx.fillStyle = enabled ? C.btnOnInk : C.btnOffInk; ctx.fillText(p.btn, 0, 1);
        ctx.restore();
        ctx.restore();
        bcx = sx + sw2 / 2; bcy = by;
      } else {
        ctx.font = YTF(500, 30);
        const sw2 = ctx.measureText(p.btn).width + 64;
        bcx = L.tx + L.tw - sw2 / 2; bcy = uy + 54;
      }
      // --- opublikowany komentarz
      if (p.showPosted && hp > 0) {
        ctx.save(); ctx.globalAlpha *= P(lt, tPost + 0.1, tPost + 0.4);
        const py0 = y0 + L.pad + L.av * 2 + 46 + (1 - hp) * 20;
        const pay = py0 + L.av;
        avatar(ctx, p.avatar || env.avatar, x0 + L.pad + L.av, pay, L.av, C.bg, 0);
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.font = YTF(500, 30); ctx.fillStyle = C.ink;
        ctx.fillText(p.name, L.tx, py0 + 16);
        const nw = ctx.measureText(p.name).width;
        ctx.font = YTF(400, 28); ctx.fillStyle = C.mute; ctx.fillText(p.timeAgo, L.tx + nw + 14, py0 + 17);
        ctx.font = YTF(400, L.fs); ctx.fillStyle = C.ink;
        L.lines.forEach((ln, i) => ctx.fillText(ln, L.tx, py0 + 16 + 46 + i * L.lh));
        const ry = py0 + 16 + 46 + L.lines.length * L.lh + 18;
        // licznik polubień 0 -> N
        let likeTxt = p.likes || '', bump = 0;
        if (p.likeCount > 0) {
          const t0 = tPost + p.likeAt, q = P(lt, t0, t0 + p.likeDur);
          const from = Math.max(0, p.likeFrom || 0), to = Math.max(from, p.likeCount);
          const v = Math.round(from + (to - from) * E.outCubic(q));
          likeTxt = lt >= t0 ? fmtLikes(v) : (from > 0 ? fmtLikes(from) : '');
          if (q > 0 && q < 1) bump = 0.18 * Math.abs(Math.sin(v * 1.7));
          else if (q >= 1) bump = 0.25 * Math.exp(-(lt - t0 - p.likeDur) * 8) * Math.abs(Math.sin((lt - t0 - p.likeDur) * 20));
        }
        ctx.save(); ctx.translate(L.tx + 17, ry); ctx.scale(1 + bump, 1 + bump); ctx.rotate(-bump * 0.8); ctx.translate(-17, -17); ctx.scale(34 / 24, 34 / 24); ctx.fillStyle = C.ink; ctx.fill(YT_THUMB_O); ctx.restore();
        let rx = L.tx + 46;
        if (likeTxt) { ctx.font = YTF(400, 26); ctx.fillStyle = C.mute; ctx.fillText(likeTxt, rx, ry + 1); ctx.font = YTF(400, 26); rx += Math.max(ctx.measureText(likeTxt).width, ctx.measureText(fmtLikes(p.likeCount || 0)).width) + 18; } else rx += 6;
        ctx.save(); ctx.translate(rx + 34, ry + 17); ctx.scale(-34 / 24, -34 / 24); ctx.fillStyle = C.ink; ctx.fill(YT_THUMB_O); ctx.restore();
        ctx.font = YTF(500, 28); ctx.fillStyle = C.ink; ctx.fillText('Odpowiedz', rx + 74, ry + 1);
        ctx.restore();
      }
      ctx.restore();
      // --- kursor myszy: klik w pole, potem w "Skomentuj"
      if (p.showCursor) {
        const fx = L.tx + L.tw * 0.35, fy = y0 + L.pad + 30;
        const pts = [[0.15, L.W / 2 + 120, L.H1 / 2 + 220], [tFocus - 0.02, fx, fy], [tFocus + 0.3, fx, fy], [tFocus + 0.8, fx + 140, fy + 150],
          [tEnd + 0.05, fx + 140, fy + 150], [tc - 0.03, bcx + 6, bcy + 6], [tc + 0.4, bcx + 6, bcy + 6], [tc + 1.1, L.W / 2 + 120, L.H1 / 2 + 240]];
        const [cx, cy] = path(lt, pts);
        const pr = Math.abs(lt - tFocus) < 0.07 || Math.abs(lt - tc) < 0.07;
        ctx.save(); ctx.globalAlpha *= P(lt, 0.15, 0.35) * (1 - P(lt, tc + 0.6, tc + 1.1)) * out;
        cursor(ctx, cx, cy, 0.9, pr); ctx.restore();
      }
    },
  };

  /* ---------- 4. RAMKA Z ODSŁONIĘCIEM ---------- */
  TPL.reveal = {
    label: 'Ramka z odsłonięciem',
    desc: 'Napis w ramce, potem odsłania drugi',
    dur: 4.2,
    defaults: {
      textA: 'ZGADNIJ, CO DZIŚ ROBIMY…', textB: 'MEGA SQUISHY!', style: 'flip', revealAt: 1.9,
      frame: '#ff5fa2', bgA: '#fff3fa', bgB: '#ffe36e', inkA: '#3a1d4f', inkB: '#3a1d4f',
      w: 920, h: 400, font: 'Baloo 2', stitch: true, confetti: true, skin: 'squishy',
    },
    fields: [
      SKIN_OPT,
      { k: 'textA', l: 'Napis 1 (przed)', t: 'textarea' },
      { k: 'textB', l: 'Napis 2 (odsłonięty)', t: 'textarea' },
      { k: 'style', l: 'Rodzaj odsłonięcia', t: 'select', o: [['flip', 'Obrót (squish)'], ['doors', 'Drzwiczki'], ['zip', 'Zamek / rozdarcie']] },
      { k: 'revealAt', l: 'Odsłonięcie (s)', t: 'num', min: 0.3, max: 20, step: 0.05 },
      { k: 'frame', l: 'Kolor ramki', t: 'color' },
      { k: 'bgA', l: 'Tło 1', t: 'color' },
      { k: 'inkA', l: 'Tekst 1', t: 'color' },
      { k: 'bgB', l: 'Tło 2', t: 'color' },
      { k: 'inkB', l: 'Tekst 2', t: 'color' },
      { k: 'w', l: 'Szerokość ramki', t: 'num', min: 300, max: 1800, step: 10 },
      { k: 'h', l: 'Wysokość ramki', t: 'num', min: 160, max: 1400, step: 10 },
      { k: 'font', l: 'Czcionka', t: 'select', o: FONT_OPTS },
      { k: 'stitch', l: 'Szew (pluszowy wygląd)', t: 'bool' },
      { k: 'confetti', l: 'Konfetti przy odsłonięciu', t: 'bool' },
    ],
    box(p) { return { w: p.w + 40, h: p.h + 60 }; },
    face(ctx, p, which) {
      const w = p.w, h = p.h, r = Math.min(70, h / 3);
      const bg = which ? p.bgB : p.bgA, ink = which ? p.inkB : p.inkA, txt = which ? p.textB : p.textA;
      if (SKIN === 'gossip') {
        const r2 = Math.min(28, h / 6);
        ctx.save(); ctx.shadowColor = GSH; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14;
        rr(ctx, -w / 2, -h / 2, w, h, r2); const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, mix(bg, '#ffffff', 0.12)); g.addColorStop(1, bg); ctx.fillStyle = g; ctx.fill(); ctx.restore();
        rr(ctx, -w / 2 + 16, -h / 2 + 16, w - 32, h - 32, Math.max(6, r2 - 12)); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.stroke();
        let size = 120, lines;
        const maxW = w - 140, maxH = h - 110;
        for (; size > 24; size -= 4) {
          ctx.font = F(p.font, size); lines = wrap(ctx, txt, maxW);
          if (lines.length * size * 1.05 <= maxH && lines.every(l => ctx.measureText(l).width <= maxW)) break;
        }
        const lh = size * 1.05, top = -((lines.length - 1) * lh) / 2;
        lines.forEach((ln, i) => stickerText(ctx, ln, 0, top + i * lh + 4, size, p.font, ink, null, 0));
        // cienki pasek akcentu jak w grafikach newsowych
        ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(-w / 2 + 40, h / 2 - 30, 120, 6);
        return;
      }
      if (SKIN === 'neon') {
        const r2 = Math.min(28, h / 6);
        rr(ctx, -w / 2 + 10, -h / 2 + 18, w, h, r2); ctx.fillStyle = '#0d0016'; ctx.fill();
        ctx.save(); ctx.shadowColor = p.frame; ctx.shadowBlur = 50;
        rr(ctx, -w / 2, -h / 2, w, h, r2);
        const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, shade(bg, 0.12)); g.addColorStop(1, shade(bg, -0.25));
        ctx.fillStyle = g; ctx.fill(); ctx.restore();
        rr(ctx, -w / 2, -h / 2, w, h, r2);
        const bgr = ctx.createLinearGradient(-w / 2, 0, w / 2, 0); bgr.addColorStop(0, p.frame); bgr.addColorStop(1, '#ff8a3d');
        ctx.lineWidth = 14; ctx.strokeStyle = bgr; ctx.stroke();
        rr(ctx, -w / 2 + 24, -h / 2 + 24, w - 48, h - 48, Math.max(6, r2 - 18)); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(37,217,232,0.8)'; ctx.stroke();
        // linie "retro" u dołu
        ctx.save(); rr(ctx, -w / 2, -h / 2, w, h, r2); ctx.clip();
        for (let i = 0; i < 4; i++) { ctx.fillStyle = `rgba(255,61,154,${0.16 - i * 0.03})`; ctx.fillRect(-w / 2, h / 2 - 30 - i * 26, w, 10 - i * 2); }
        ctx.restore();
        let size = 120, lines;
        const maxW = w - 150, maxH = h - 110;
        for (; size > 24; size -= 4) {
          ctx.font = F(p.font, size); lines = wrap(ctx, txt, maxW);
          if (lines.length * size * 1.02 <= maxH && lines.every(l => ctx.measureText(l).width <= maxW)) break;
        }
        const lh = size * 1.02, top = -((lines.length - 1) * lh) / 2;
        lines.forEach((ln, i) => stickerText(ctx, ln, 0, top + i * lh + 4, size, p.font, ink, p.frame, size * 0.12));
        return;
      }
      rr(ctx, -w / 2, -h / 2 + 20, w, h, r); ctx.fillStyle = shade(p.frame, -0.4); ctx.fill();
      rr(ctx, -w / 2, -h / 2, w, h, r); ctx.fillStyle = bg; ctx.fill();
      ctx.lineWidth = 24; ctx.strokeStyle = p.frame; ctx.stroke();
      ctx.save(); rr(ctx, -w / 2, -h / 2, w, h, r); ctx.clip();
      const g = ctx.createLinearGradient(0, -h / 2, 0, 0); g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(-w / 2, -h / 2, w, h / 2);
      ctx.restore();
      if (p.stitch) {
        ctx.save(); rr(ctx, -w / 2 + 30, -h / 2 + 30, w - 60, h - 60, Math.max(10, r - 26));
        ctx.setLineDash([22, 16]); ctx.lineCap = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = mix(p.frame, '#ffffff', 0.35); ctx.stroke(); ctx.restore();
      }
      // dopasuj tekst
      let size = 110, lines;
      const maxW = w - 130, maxH = h - 110;
      for (; size > 24; size -= 4) {
        ctx.font = F(p.font, size); lines = wrap(ctx, txt, maxW);
        if (lines.length * size * 1.08 <= maxH && lines.every(l => ctx.measureText(l).width <= maxW)) break;
      }
      const lh = size * 1.08, top = -((lines.length - 1) * lh) / 2;
      lines.forEach((ln, i) => stickerText(ctx, ln, 0, top + i * lh + 4, size, p.font, ink, which ? '#ffffff' : null, which ? size * 0.14 : 0));
    },
    draw(ctx, p, lt, dur, env) {
      const ta = p.revealAt, out = outro(lt, dur), seed = hash(env.id || 'rv');
      const [jx, jy] = jellyIn(lt, 0);
      ctx.save(); ctx.scale(jx * out, jy * out);
      const wob = lt < ta ? Math.sin(lt * 3.2) * 0.012 : 0;
      ctx.rotate(wob);
      if (p.style === 'doors' || p.style === 'zip') {
        const q = P(lt, ta, ta + 0.7);
        if (q > 0) {
          const s = 0.85 + 0.15 * spring((lt - ta) * 1.1);
          ctx.save(); ctx.scale(s, s); this.face(ctx, p, 1); ctx.restore();
        }
        if (q < 1) {
          const e = E.inCubic(q);
          for (const side of [-1, 1]) {
            ctx.save();
            const shift = side * (p.w * 0.62) * e;
            ctx.translate(shift, (p.style === 'zip' ? 260 : 60) * e * e);
            ctx.rotate(side * (p.style === 'zip' ? 0.5 : 0.18) * e);
            ctx.globalAlpha *= 1 - P(q, 0.6, 1);
            ctx.beginPath();
            if (p.style === 'zip') {
              // poszarpana krawędź
              const teeth = 9, H = p.h + 60;
              ctx.moveTo(0, -H / 2);
              for (let i = 0; i <= teeth; i++) ctx.lineTo((i % 2 ? 22 : -22), -H / 2 + (H * i) / teeth);
              ctx.lineTo(side * (p.w + 80), H / 2); ctx.lineTo(side * (p.w + 80), -H / 2); ctx.closePath();
            } else ctx.rect(side < 0 ? -p.w : 0, -p.h, p.w, p.h * 2 + 40);
            ctx.clip();
            this.face(ctx, p, 0);
            ctx.restore();
          }
        }
      } else {
        // flip ze squishem
        const a = P(lt, ta, ta + 0.26), b = lt - (ta + 0.26);
        if (lt < ta + 0.26) {
          ctx.save(); ctx.scale(1 + 0.12 * E.inCubic(a), 1 - 0.98 * E.inCubic(a)); this.face(ctx, p, 0); ctx.restore();
        } else {
          const s = spring(b * 1.2);
          ctx.save(); ctx.scale(1 + 0.12 * (1 - s), Math.max(0.02, s)); this.face(ctx, p, 1); ctx.restore();
        }
      }
      ctx.restore();
      if (p.confetti) {
        burst(ctx, lt, ta + 0.2, -p.w * 0.35, -p.h * 0.2, seed, 14, 300);
        burst(ctx, lt, ta + 0.25, p.w * 0.35, -p.h * 0.2, seed + 3, 14, 300);
      }
      for (let i = 0; i < 5; i++) {
        const R = rng(seed + i * 17); const ph = (lt * 1.1 + R()) % 1;
        const cx = (R() - 0.5) * (p.w + 80), cy = (R() < 0.5 ? -1 : 1) * (p.h / 2 + 10 + R() * 30);
        sparkle(ctx, cx, cy, 16 + R() * 14, Math.sin(ph * Math.PI) * out * P(lt, 0.3, 0.6));
      }
    },
  };

  /* ---------- 5. TIMER ---------- */
  function parseTime(s) {
    if (typeof s === 'number') return Math.max(0, s);
    const parts = String(s || '0').trim().replace(',', '.').split(':').map(x => parseFloat(x) || 0);
    let v = 0; for (const x of parts) v = v * 60 + x;
    return Math.max(0, v);
  }
  // zwraca [{ch, unit}] – unit = ile sekund "waży" znak (do animacji zmiany)
  function fmtTimer(v, mode, ms, maxV) {
    const out = [];
    const push = (str, unit) => { for (let i = 0; i < str.length; i++) out.push({ ch: str[i], unit: unit == null ? null : unit * Math.pow(10, str.length - 1 - i) }); };
    let total = ms ? Math.floor(v * 100 + 1e-6) / 100 : v;
    const whole = Math.floor(total + 1e-9), cs = Math.round((total - whole) * 100) % 100;
    if (mode === 'ss') push(String(whole), 1);
    else {
      const h = Math.floor(whole / 3600), m = Math.floor((whole % 3600) / 60), sec = whole % 60;
      const useH = mode === 'hh:mm:ss' || (mode === 'auto' && maxV >= 3600);
      if (useH) { push(String(h).padStart(2, '0'), 3600); out.push({ ch: ':', unit: null }); push(String(m).padStart(2, '0'), 60); }
      else push(String(Math.floor(whole / 60)).padStart(2, '0'), 60);
      out.push({ ch: ':', unit: null }); push(String(sec).padStart(2, '0'), 1);
    }
    if (ms) { out.push({ ch: '.', unit: null }); push(String(cs).padStart(2, '0'), 0.01); }
    return out;
  }
  TPL.timer = {
    label: 'Timer',
    desc: 'Licznik czasu – od/do, z przyspieszeniem',
    dur: 12,
    defaults: {
      from: '00:00', to: '01:00', countDur: 10, startAt: 0.6, format: 'auto', showMs: false,
      label: 'CZAS', endText: 'KONIEC!', showIcon: true,
      c1: '#ff9ccd', c2: '#ff3f93', ink: '#ffffff', done: '#ffd23f', warn: true, warnColor: '#ff3b3b',
      font: 'Baloo 2', confetti: true, skin: 'squishy',
    },
    fields: [
      SKIN_OPT,
      { k: 'from', l: 'Od (np. 00:00, 1:30, 90)', t: 'text' },
      { k: 'to', l: 'Do (np. 01:00)', t: 'text' },
      { k: 'countDur', l: 'Czas liczenia w filmie (s)', t: 'num', min: 0.2, max: 600, step: 0.1 },
      { k: 'startAt', l: 'Start liczenia (s)', t: 'num', min: 0, max: 60, step: 0.05 },
      { k: 'format', l: 'Format', t: 'select', o: [['auto', 'Automatyczny'], ['mm:ss', 'MM:SS'], ['hh:mm:ss', 'GG:MM:SS'], ['ss', 'Same sekundy']] },
      { k: 'showMs', l: 'Setne sekundy (.00)', t: 'bool' },
      { k: 'label', l: 'Napis nad licznikiem (puste = brak)', t: 'text' },
      { k: 'endText', l: 'Napis na koniec (puste = brak)', t: 'text' },
      { k: 'showIcon', l: 'Ikona stopera', t: 'bool' },
      { k: 'c1', l: 'Kolor (góra)', t: 'color' },
      { k: 'c2', l: 'Kolor (dół)', t: 'color' },
      { k: 'ink', l: 'Kolor cyfr', t: 'color' },
      { k: 'done', l: 'Kolor po zakończeniu', t: 'color' },
      { k: 'warn', l: 'Ostatnie 3 s na czerwono (odliczanie)', t: 'bool' },
      { k: 'warnColor', l: 'Kolor ostrzeżenia', t: 'color' },
      { k: 'font', l: 'Czcionka', t: 'select', o: FONT_OPTS },
      { k: 'confetti', l: 'Konfetti na koniec', t: 'bool' },
    ],
    natural(p) { return Math.ceil((p.startAt + p.countDur + (p.endText ? 1.8 : 1.2)) * 10) / 10; },
    speedInfo(p) { const a = parseTime(p.from), b = parseTime(p.to); return Math.abs(b - a) / Math.max(0.01, p.countDur); },
    layout(p) {
      const a = parseTime(p.from), b = parseTime(p.to), mx = Math.max(a, b);
      const fs = 150;
      mctx.font = F(p.font, fs);
      let dw = 0; for (const d of '0123456789') dw = Math.max(dw, mctx.measureText(d).width);
      const sep = mctx.measureText(':').width * 1.15;
      const cells = fmtTimer(mx, p.format, p.showMs, mx).map(c => (c.ch === ':' || c.ch === '.' ? sep : dw));
      const tw = cells.reduce((s, w) => s + w, 0);
      const H = 230, icon = p.showIcon ? 170 : 0, pad = 60, gap = p.showIcon ? 34 : 0;
      return { a, b, mx, fs, dw, sep, tw, H, icon, pad, gap, W: pad + icon + gap + tw + pad };
    },
    box(p) { const L = this.layout(p); const top = p.label ? 120 : 0, bot = p.endText ? 120 : 0; return { w: L.W + 40, h: L.H + top + bot + 40, oy: (bot - top) / 2 }; },
    value(p, L, lt) {
      const q = clamp((lt - p.startAt) / Math.max(0.01, p.countDur), 0, 1);
      return L.a + (L.b - L.a) * q;
    },
    disp(p, L, v) {
      const down = L.b < L.a;
      // przy odliczaniu w dół bez setnych pokazuj "w górę" (10 → 9 dopiero po pełnej sekundzie)
      const dv = down && !p.showMs ? Math.ceil(v - 1e-6) : v;
      return fmtTimer(Math.max(0, dv), p.format, p.showMs, L.mx);
    },
    draw(ctx, p, lt, dur, env) {
      const L = this.layout(p), seed = hash(env.id || 'tm');
      const out = outro(lt, dur), tEnd = p.startAt + p.countDur;
      const v = this.value(p, L, lt), down = L.b < L.a;
      const speed = this.speedInfo(p);
      const finished = lt >= tEnd;
      const [jx, jy] = jellyIn(lt, 0);
      const [px, py] = press(lt, tEnd, 1.2);
      const warnOn = p.warn && down && !finished && v <= Math.min(3, L.a) + 1e-6 && lt >= p.startAt;
      const shake = warnOn ? Math.sin(lt * 60) * 3 : 0;
      ctx.save();
      ctx.translate(shake, 0); ctx.scale(jx * px * out, jy * py * out);
      const x0 = -L.W / 2, y0 = -L.H / 2;
      jelly(ctx, x0, y0, L.W, L.H, L.H / 2, warnOn ? mix(p.c1, p.warnColor, 0.6) : p.c1, warnOn ? p.warnColor : p.c2);
      // --- stoper
      if (p.showIcon) {
        const cx = x0 + L.pad + L.icon / 2 - 10, cy = 6, r = 66;
        const neon = SKIN === 'neon';
        ctx.save();
        ctx.fillStyle = neon ? '#12001f' : '#ffffff';
        rr(ctx, cx - 14, cy - r - 30, 28, 22, 6); ctx.fill();
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(0.75); rr(ctx, -8, -r - 18, 16, 18, 5); ctx.fill(); ctx.restore();
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = neon ? '#1a0b2e' : '#ffffff'; ctx.fill();
        ctx.lineWidth = 10; ctx.strokeStyle = neon ? '#12001f' : shade(p.c2, -0.3); ctx.stroke();
        const frac = clamp((lt - p.startAt) / p.countDur, 0, 1);
        if (frac > 0) {
          ctx.beginPath(); ctx.arc(cx, cy, r - 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
          ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.strokeStyle = finished ? p.done : p.c2;
          if (neon) { ctx.shadowColor = p.c1; ctx.shadowBlur = 16; }
          ctx.stroke(); ctx.shadowBlur = 0;
        }
        const ang = ((v % 60) / 60) * Math.PI * 2;
        ctx.translate(cx, cy); ctx.rotate(ang);
        ctx.lineCap = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = neon ? '#ffffff' : '#3a1d4f';
        ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, -r + 26); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fillStyle = p.c2; ctx.fill();
        ctx.restore();
      }
      // --- cyfry
      const chars = this.disp(p, L, v);
      let x = x0 + L.pad + L.icon + L.gap;
      const flash = finished ? Math.max(0, Math.cos((lt - tEnd) * 10)) * Math.exp(-(lt - tEnd) * 1.5) : 0;
      const ink = finished ? mix(p.ink, p.done, 0.65 + 0.35 * flash) : warnOn ? '#ffffff' : p.ink;
      // wiek zmiany każdego znaku (do "pop" przy zmianie)
      const prev = [];
      for (let k = 1; k <= 6; k++) prev.push(this.disp(p, L, this.value(p, L, lt - k * 0.03)));
      const strokeC = SKIN === 'neon' ? (warnOn ? p.warnColor : p.c1) : shade(warnOn ? p.warnColor : p.c2, -0.5);
      ctx.save();
      // wyrównanie do prawej, gdy długość tekstu się zmienia (np. same sekundy)
      const totalW = chars.reduce((s, c) => s + (c.ch === ':' || c.ch === '.' ? L.sep : L.dw), 0);
      x += L.tw - totalW;
      chars.forEach((c, i) => {
        const cw = (c.ch === ':' || c.ch === '.') ? L.sep : L.dw;
        let sc = 1, dy = 0;
        const slow = c.unit != null && speed > 0 && c.unit / speed >= 0.22;
        if (slow) {
          for (let k = 0; k < prev.length; k++) {
            const pc = prev[k][i - (chars.length - prev[k].length)];
            if (!pc || pc.ch !== c.ch) { const age = k * 0.03; sc = 1 + 0.28 * Math.exp(-age * 14); dy = -18 * Math.exp(-age * 14); break; }
          }
        }
        const isSep = c.ch === ':' || c.ch === '.';
        const blink = isSep && !finished && lt >= p.startAt && !p.showMs && speed <= 3 ? 0.55 + 0.45 * Math.cos(lt * Math.PI * 2) : 1;
        ctx.save(); ctx.translate(x + cw / 2, 6 + dy + (c.ch === '.' ? 20 : 0)); ctx.scale(sc, sc);
        ctx.globalAlpha *= blink;
        stickerText(ctx, c.ch, 0, 0, L.fs, p.font, ink, strokeC, 22, 'center', SKIN === 'neon' ? null : shade(p.c2, -0.55));
        ctx.restore();
        x += cw;
      });
      ctx.restore();
      ctx.restore();
      // --- napis nad
      if (p.label) {
        const [lx, ly] = jellyIn(lt, 0.18);
        ctx.save(); ctx.translate(0, -L.H / 2 - 62); ctx.rotate(Math.sin(lt * 3) * 0.025); ctx.scale(lx * out, ly * out);
        stickerText(ctx, p.label, 0, 0, 78, p.font, '#ffffff', p.c2, 18, 'center', shade(p.c2, -0.45));
        ctx.restore();
      }
      // --- koniec
      if (finished && p.endText) {
        const [ex, ey] = jellyIn(lt, tEnd + 0.12);
        ctx.save(); ctx.translate(0, L.H / 2 + 78); ctx.rotate(-0.04); ctx.scale(ex * out, ey * out);
        stickerText(ctx, p.endText, 0, 0, 86, p.font, p.done, shade(p.c2, -0.45), 20, 'center', shade(p.c2, -0.6));
        ctx.restore();
      }
      if (p.confetti) {
        burst(ctx, lt, tEnd, -L.W * 0.3, 0, seed, 16, 330);
        burst(ctx, lt, tEnd + 0.05, L.W * 0.3, 0, seed + 5, 16, 330);
      }
      if (lt > 0.3) for (let i = 0; i < 4; i++) {
        const R = rng(seed + i * 13); const ph = (lt * 1.2 + R()) % 1;
        sparkle(ctx, (R() - 0.5) * (L.W + 60), (R() < 0.5 ? -1 : 1) * (L.H / 2 + 14 + R() * 20), 14 + R() * 12, Math.sin(ph * Math.PI) * out);
      }
    },
  };

  /* ---------- 6. SCREENSHOT Z FILMIKU ---------- */
  TPL.shot = {
    label: 'Screenshot z filmiku',
    desc: 'Cofka w czasie + odtwarzacz z Twoim screenem',
    dur: 6.5,
    defaults: {
      img: '', title: 'Mój stary filmik', caption: 'PAMIĘTACIE TO?!', date: '2023', length: '3:12',
      introText: 'COFAMY SIĘ W CZASIE…', showIntro: true, showPlayer: true, showCursor: true,
      revealAt: 1.3, clickAt: 2.0, zoom: 1.08, w: 1000,
      c1: '#ff7ab6', c2: '#ff2f86', card: '#ffffff', ink: '#3a1d4f', font: 'Baloo 2', confetti: true, skin: 'squishy',
    },
    fields: [
      SKIN_OPT,
      { k: 'img', l: 'Screenshot', t: 'image' },
      { k: 'title', l: 'Tytuł na pasku', t: 'text' },
      { k: 'caption', l: 'Napis (puste = brak)', t: 'text' },
      { k: 'date', l: 'Data / rok (puste = brak)', t: 'text' },
      { k: 'length', l: 'Długość filmiku na pasku', t: 'text' },
      { k: 'introText', l: 'Tekst cofki', t: 'text' },
      { k: 'showIntro', l: 'Efekt cofania w czasie', t: 'bool' },
      { k: 'showPlayer', l: 'Przycisk Play + pasek postępu', t: 'bool' },
      { k: 'showCursor', l: 'Kursor', t: 'bool' },
      { k: 'revealAt', l: 'Odsłonięcie (s)', t: 'num', min: 0, max: 10, step: 0.05 },
      { k: 'clickAt', l: 'Kliknięcie Play (s)', t: 'num', min: 0.3, max: 20, step: 0.05 },
      { k: 'zoom', l: 'Najazd kamery (zoom)', t: 'num', min: 1, max: 1.6, step: 0.01 },
      { k: 'w', l: 'Szerokość obrazka', t: 'num', min: 300, max: 1800, step: 10 },
      { k: 'c1', l: 'Kolor (góra)', t: 'color' },
      { k: 'c2', l: 'Kolor (dół)', t: 'color' },
      { k: 'card', l: 'Kolor ramki odtwarzacza', t: 'color' },
      { k: 'ink', l: 'Kolor tekstu na pasku', t: 'color' },
      { k: 'font', l: 'Czcionka', t: 'select', o: FONT_OPTS },
      { k: 'confetti', l: 'Konfetti przy Play', t: 'bool' },
    ],
    layout(p) {
      const im = getImg(p.img);
      const ar = im ? im.naturalHeight / im.naturalWidth : 9 / 16;
      let iw = p.w, ih = iw * ar;
      const maxH = 1000; if (ih > maxH) { ih = maxH; iw = ih / ar; }
      const pad = 20, top = 76, bot = p.showPlayer ? 76 : pad;
      const W = iw + pad * 2, H = top + ih + bot;
      return { im, iw, ih, pad, top, bot, W, H, ix: -W / 2 + pad, iy: -H / 2 + top };
    },
    box(p) { const L = this.layout(p); const cap = p.caption ? 150 : 0; return { w: L.W + 60, h: L.H + cap + 60, oy: cap / 2 }; },
    draw(ctx, p, lt, dur, env) {
      const L = this.layout(p), neon = SKIN === 'neon', seed = hash(env.id || 'shot');
      const out = outro(lt, dur);
      const tR = p.showIntro ? p.revealAt : 0;
      const tc = Math.max(p.clickAt, tR + 0.3);
      const [jx, jy] = jellyIn(lt, 0);
      const [px, py] = press(lt, tc, 0.5);
      const x0 = -L.W / 2, y0 = -L.H / 2, R = neon ? 22 : 44;
      ctx.save();
      ctx.rotate(Math.sin(lt * 1.6) * 0.008);
      ctx.scale(jx * out * px, jy * out * py);
      // --- karta odtwarzacza
      rr(ctx, x0 + (neon ? 10 : 0), y0 + 18, L.W, L.H, R); ctx.fillStyle = neon ? '#0d0016' : 'rgba(70,20,90,0.25)'; ctx.fill();
      ctx.save();
      if (neon) { ctx.shadowColor = p.c1; ctx.shadowBlur = 60; }
      rr(ctx, x0, y0, L.W, L.H, R);
      ctx.fillStyle = neon ? '#1a0b2e' : p.card; ctx.fill(); ctx.restore();
      rr(ctx, x0, y0, L.W, L.H, R);
      if (neon) { const g = ctx.createLinearGradient(x0, 0, x0 + L.W, 0); g.addColorStop(0, p.c1); g.addColorStop(1, p.c2); ctx.lineWidth = 12; ctx.strokeStyle = g; ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = '#12001f'; rr(ctx, x0 - 6, y0 - 6, L.W + 12, L.H + 12, R + 6); ctx.stroke(); }
      else { ctx.lineWidth = 12; ctx.strokeStyle = mix(p.c1, '#ffffff', 0.3); ctx.stroke(); }
      // --- pasek tytułu
      const ty = y0 + L.top / 2 + 2;
      if (neon) {
        ctx.font = '400 40px VT323, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#25d9e8'; ctx.shadowColor = '#25d9e8'; ctx.shadowBlur = 12; ctx.fillText('VHS ◉', x0 + 28, ty); ctx.shadowBlur = 0;
        ctx.font = F(p.font, 38); ctx.fillStyle = '#ffffff'; ctx.textAlign = 'right'; ctx.fillText(p.title, x0 + L.W - 28, ty + 2);
      } else {
        ['#ff6b9a', '#ffd23f', '#7ee0c3'].forEach((c, i) => { ctx.beginPath(); ctx.arc(x0 + 40 + i * 36, ty, 12, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill(); });
        ctx.font = F(p.font, 38); ctx.fillStyle = p.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.title, x0 + L.W / 2 + 40, ty + 2);
      }
      // --- obrazek
      const ix = L.ix, iy = L.iy, iw = L.iw, ih = L.ih, ir = neon ? 8 : 24;
      ctx.save(); rr(ctx, ix, iy, iw, ih, ir); ctx.clip();
      const z = 1 + (p.zoom - 1) * E.inOut(P(lt, tc, dur));
      const drawImgAt = (dx, sy0, sy1) => {
        if (L.im) {
          const sw = L.im.naturalWidth, sh = L.im.naturalHeight;
          const zw = iw * z, zh = ih * z, ox = ix - (zw - iw) / 2 + dx, oy = iy - (zh - ih) / 2;
          if (sy0 == null) ctx.drawImage(L.im, ox, oy, zw, zh);
          else ctx.drawImage(L.im, 0, sh * sy0, sw, sh * (sy1 - sy0), ox, oy + zh * sy0, zw, zh * (sy1 - sy0));
        } else {
          const g = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih); g.addColorStop(0, p.c1); g.addColorStop(1, neon ? '#2a0f4a' : p.c2);
          ctx.fillStyle = g; ctx.fillRect(ix + dx, iy, iw, ih);
          ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = F(p.font, 54); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('Wgraj screenshot', ix + iw / 2 + dx, iy + ih / 2);
          ctx.font = F(p.font, 30, 600); ctx.fillText('Panel po prawej → Screenshot → Wybierz…', ix + iw / 2 + dx, iy + ih / 2 + 56);
        }
      };
      const rewinding = p.showIntro && lt < tR;
      if (rewinding) {
        // przewijanie: poszarpane paski obrazu + przebarwienie
        const fr = Math.floor(lt * 15), Rr = rng(seed + fr), N = 14;
        for (let i = 0; i < N; i++) {
          const a = i / N, b = (i + 1) / N, off = (Rr() - 0.5) * 90 * (Rr() < 0.5 ? 1 : 0.2);
          ctx.save(); ctx.beginPath(); ctx.rect(ix - 100, iy + ih * a, iw + 200, ih / N + 1); ctx.clip(); drawImgAt(off, null, null); ctx.restore();
        }
        ctx.fillStyle = neon ? 'rgba(37,217,232,0.28)' : 'rgba(255,120,190,0.35)'; ctx.fillRect(ix, iy, iw, ih);
        ctx.fillStyle = 'rgba(20,0,40,0.35)'; ctx.fillRect(ix, iy, iw, ih);
        // biegnący pasek zakłóceń
        const by = iy + ((lt * 1.7) % 1) * ih;
        ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(ix, by, iw, 26);
      } else drawImgAt(0);
      if (neon || rewinding) { ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = iy; y < iy + ih; y += 6) ctx.fillRect(ix, y, iw, 2); }
      // przyciemnienie przed Play
      if (p.showPlayer && !rewinding) { const d = 1 - P(lt, tc, tc + 0.3); if (d > 0) { ctx.fillStyle = `rgba(20,0,40,${0.32 * d})`; ctx.fillRect(ix, iy, iw, ih); } }
      // błysk przy odsłonięciu
      if (p.showIntro) { const f = 1 - P(lt, tR, tR + 0.3); if (lt >= tR && f > 0) { ctx.fillStyle = `rgba(255,255,255,${0.85 * f})`; ctx.fillRect(ix, iy, iw, ih); } }
      // VHS napisy w rogu (neon)
      if (neon && !rewinding && lt >= tR) {
        ctx.font = '400 46px VT323, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#000'; ctx.shadowBlur = 6;
        ctx.fillText(lt < tc ? '❚❚ PAUZA' : '▶ PLAY', ix + 26, iy + 22);
        if (p.date) { ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText(p.date, ix + iw - 26, iy + ih - 18); }
        ctx.shadowBlur = 0;
      }
      ctx.restore();
      // tekst cofki
      if (rewinding) {
        const k = Math.min(1, spring(lt * 1.2));
        ctx.save(); ctx.translate(ix + iw / 2, iy + ih / 2); ctx.scale(k, k);
        const blink = Math.floor(lt * 4) % 2 === 0 ? 1 : 0.75;
        ctx.globalAlpha *= blink;
        ctx.fillStyle = '#ffffff';
        for (const sx of [-46, 6]) { ctx.beginPath(); ctx.moveTo(sx + 40, -110); ctx.lineTo(sx + 40, -10); ctx.lineTo(sx - 20, -60); ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = 12; ctx.strokeStyle = neon ? '#12001f' : shade(p.c2, -0.4); ctx.stroke(); ctx.fill(); }
        ctx.globalAlpha /= blink;
        stickerText(ctx, p.introText, 0, 60, Math.min(78, iw / Math.max(6, p.introText.length) * 1.7), p.font, '#ffffff', neon ? p.c1 : shade(p.c2, -0.45), 16);
        ctx.restore();
      }
      // --- przycisk Play
      let bx = ix + iw / 2, by2 = iy + ih / 2;
      if (p.showPlayer && !rewinding) {
        const appear = spring((lt - tR) * 1.3), gone = P(lt, tc + 0.05, tc + 0.4);
        if (gone < 1) {
          const [qx, qy] = press(lt, tc, 1.4);
          const s = appear * (1 + gone * 0.6), r = 92;
          ctx.save(); ctx.translate(bx, by2); ctx.scale(s * qx, s * qy); ctx.globalAlpha *= 1 - gone;
          ctx.beginPath(); ctx.arc(0, 10, r, 0, Math.PI * 2); ctx.fillStyle = neon ? '#0d0016' : 'rgba(70,20,90,0.35)'; ctx.fill();
          ctx.save(); if (neon) { ctx.shadowColor = p.c1; ctx.shadowBlur = 40; }
          ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
          const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, neon ? p.c1 : '#ffffff'); g.addColorStop(1, neon ? p.c2 : '#f3e8ff'); ctx.fillStyle = g; ctx.fill(); ctx.restore();
          ctx.lineWidth = 10; ctx.strokeStyle = neon ? '#12001f' : '#ffffff'; ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-26, -42); ctx.lineTo(-26, 42); ctx.lineTo(44, 0); ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = 12;
          ctx.strokeStyle = neon ? '#ffffff' : p.c2; ctx.stroke(); ctx.fillStyle = neon ? '#ffffff' : p.c2; ctx.fill();
          if (!neon) { ctx.beginPath(); ctx.ellipse(-36, -50, 22, 12, -0.6, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill(); }
          ctx.restore();
        }
      }
      // --- pasek postępu
      if (p.showPlayer) {
        const yb = iy + ih + L.bot / 2, x1 = ix + 150, x2 = ix + iw - 20;
        const lenS = (() => { const pr = String(p.length || '0').split(':').map(Number); let v = 0; for (const n of pr) v = v * 60 + (n || 0); return v || 192; })();
        const prog = 0.03 + 0.5 * P(lt, tc, dur);
        const cur = Math.floor(prog * lenS);
        ctx.font = neon ? '400 38px VT323, monospace' : F(p.font, 30, 700); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillStyle = neon ? '#ffffff' : p.ink;
        ctx.fillText(`${Math.floor(cur / 60)}:${String(cur % 60).padStart(2, '0')}`, ix + 4, yb + 2);
        rr(ctx, x1, yb - 8, x2 - x1, 16, 8); ctx.fillStyle = neon ? '#3a2358' : mix(p.c1, '#ffffff', 0.75); ctx.fill();
        const xp = x1 + (x2 - x1) * prog;
        ctx.save(); if (neon) { ctx.shadowColor = '#25d9e8'; ctx.shadowBlur = 14; }
        rr(ctx, x1, yb - 8, Math.max(16, xp - x1), 16, 8); ctx.fillStyle = neon ? '#25d9e8' : p.c2; ctx.fill(); ctx.restore();
        ctx.beginPath(); ctx.arc(xp, yb, 16, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = neon ? '#25d9e8' : p.c2; ctx.stroke();
        ctx.font = neon ? '400 32px VT323, monospace' : F(p.font, 26, 600); ctx.textAlign = 'right'; ctx.fillStyle = neon ? '#c9a8ff' : mix(p.ink, '#ffffff', 0.35);
        ctx.fillText(p.length, x2, yb - 30);
      }
      // --- znacznik z datą (squishy: kawałek taśmy)
      if (p.date && !neon) {
        const [dx, dy] = jellyIn(lt, tc + 0.4);
        ctx.save(); ctx.translate(ix + 70, iy - 4); ctx.rotate(-0.18); ctx.scale(dx, dy);
        ctx.font = F(p.font, 52); const tw = ctx.measureText(p.date).width + 70;
        rr(ctx, -tw / 2, -40, tw, 80, 10); ctx.fillStyle = 'rgba(255,224,102,0.93)'; ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-tw / 2, -40, tw, 14);
        stickerText(ctx, p.date, 0, 3, 52, p.font, p.ink, null, 0);
        ctx.restore();
      }
      ctx.restore();
      // --- napis
      if (p.caption) {
        const [cx, cy] = jellyIn(lt, (p.showPlayer ? tc : tR) + 0.25);
        ctx.save(); ctx.translate(0, L.H / 2 + 92); ctx.rotate(-0.04 + Math.sin(lt * 3) * 0.02); ctx.scale(cx * out, cy * out);
        const cs = Math.min(110, (L.W * 1.6) / Math.max(4, p.caption.length));
        stickerText(ctx, p.caption, 0, 0, cs, p.font, '#ffffff', neon ? p.c1 : p.c2, 20, 'center', neon ? null : shade(p.c2, -0.5));
        ctx.restore();
      }
      if (p.confetti && p.showPlayer) burst(ctx, lt, tc, bx, by2, seed, 18, 360);
      if (p.showIntro && p.confetti) burst(ctx, lt, tR, 0, -L.H / 2, seed + 9, 10, 260, ['star', 'dot']);
      // --- kursor
      if (p.showPlayer && p.showCursor) {
        const pts = [[tR - 0.1, L.W / 2 + 150, L.H / 2 + 200], [tc - 0.05, bx + 20, by2 + 18], [tc + 0.35, bx + 20, by2 + 18], [tc + 1, L.W / 2 + 160, L.H / 2 + 220]];
        const [cx, cy] = path(lt, pts);
        ripple(ctx, lt, tc, bx + 20, by2 + 18);
        ctx.save(); ctx.globalAlpha *= P(lt, tR - 0.1, tR + 0.15) * (1 - P(lt, tc + 0.6, tc + 1)) * out;
        cursor(ctx, cx, cy, 1.25, Math.abs(lt - tc) < 0.08); ctx.restore();
      }
    },
  };

  /* ---------- 7. PASEK NEWSÓW ---------- */
  TPL.news = {
    label: 'Pasek newsów',
    desc: 'PILNE! + nagłówek + przewijany pasek',
    dur: 6,
    defaults: {
      tag: 'PILNE!', headline: 'ZNANA INFLUENCERKA ZDRADZIŁA SEKRET…', ticker: 'NAJNOWSZE PLOTKI ZE ŚWIATA INFLUENCERÓW • ZOSTAŃ Z NAMI DO KOŃCA • ',
      source: '@plotkary', photo: '', cps: 32, typing: true, showTicker: true, tickerSpeed: 260,
      c1: '#e2367f', c2: '#f77fb3', bar: '#ffffff', ink: '#2b1a24', outline: '#f29bc4', tickerBg: '#3d1f2e', tickerInk: '#ffffff',
      font: 'Bebas Neue', confetti: true, skin: 'gossip',
    },
    fields: [
      SKIN_OPT,
      { k: 'tag', l: 'Etykieta (np. PILNE!, PLOTKA DNIA)', t: 'text' },
      { k: 'headline', l: 'Nagłówek', t: 'textarea' },
      { k: 'ticker', l: 'Pasek przewijany (puste = brak)', t: 'text' },
      { k: 'source', l: 'Podpis / źródło (puste = brak)', t: 'text' },
      { k: 'photo', l: 'Zdjęcie w kółku (opcjonalnie)', t: 'image' },
      { k: 'typing', l: 'Nagłówek się wpisuje', t: 'bool' },
      { k: 'cps', l: 'Szybkość wpisywania (znaki/s)', t: 'num', min: 5, max: 120, step: 1 },
      { k: 'tickerSpeed', l: 'Szybkość paska (px/s)', t: 'num', min: 40, max: 1000, step: 10 },
      { k: 'c1', l: 'Kolor etykiety', t: 'color' },
      { k: 'c2', l: 'Kolor akcentu', t: 'color' },
      { k: 'bar', l: 'Tło nagłówka', t: 'color' },
      { k: 'ink', l: 'Tekst nagłówka', t: 'color' },
      { k: 'outline', l: 'Obrysy', t: 'color' },
      { k: 'tickerBg', l: 'Tło paska', t: 'color' },
      { k: 'tickerInk', l: 'Tekst paska', t: 'color' },
      { k: 'font', l: 'Czcionka', t: 'select', o: FONT_OPTS },
      { k: 'confetti', l: 'Serduszka i iskierki', t: 'bool' },
    ],
    layout(p) {
      const W = 1500, ph = p.photo ? 130 : 0, x0 = -W / 2 + (p.photo ? ph * 2 + 30 : 0);
      mctx.font = F(p.font, 78);
      const lines = wrap(mctx, p.headline, W / 2 - x0 - 70);
      const hh = Math.max(130, lines.length * 82 + 40);
      return { W, ph, x0, lines, hh, tagH: 88, tkH: p.ticker && p.showTicker ? 62 : 0 };
    },
    box(p) { const L = this.layout(p); const h = L.tagH + L.hh + L.tkH + 40; return { w: L.W + 60, h: Math.max(h, L.ph * 2 + 40) + 40, oy: 0 }; },
    natural(p) { return Math.ceil(((p.typing ? 0.75 + Array.from(p.headline || '').length / p.cps : 1) + 3.2) * 10) / 10; },
    draw(ctx, p, lt, dur, env) {
      const L = this.layout(p), seed = hash(env.id || 'news'), neon = SKIN === 'neon', goss = SKIN === 'gossip';
      const out = outro(lt, dur, 0.35);
      const H = L.tagH + L.hh + L.tkH;
      const yTag = -H / 2, yHead = yTag + L.tagH - 10, yTk = yHead + L.hh;
      const xR = L.W / 2;
      const shadowOff = 0;
      ctx.save();
      ctx.globalAlpha *= out > 0 ? Math.min(1, out * 2) : 0;
      // --- nagłówek (wjeżdża jak wipe)
      const wip = E.outCubic(P(lt, 0.25, 0.7)) * (out < 1 ? E.outCubic(out) : 1);
      if (wip > 0) {
        const bw = (xR - L.x0) * wip;
        ctx.save(); if (neon) { ctx.shadowColor = p.c1; ctx.shadowBlur = 40; } else if (goss) { ctx.shadowColor = GSH; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10; }
        rr(ctx, L.x0, yHead, bw, L.hh, goss ? 14 : neon ? 10 : 30); ctx.fillStyle = p.bar; ctx.fill(); ctx.restore();
        ctx.lineWidth = goss ? 5 : 7; ctx.strokeStyle = p.outline; ctx.stroke();
        // tekst
        ctx.save(); rr(ctx, L.x0, yHead, bw, L.hh, 14); ctx.clip();
        const chars = Array.from(p.headline || '');
        const n = p.typing ? clamp(Math.floor((lt - 0.75) * p.cps), 0, chars.length) : chars.length;
        mctx.font = F(p.font, 78);
        const shown = wrap(mctx, chars.slice(0, n).join(''), xR - L.x0 - 70);
        ctx.font = F(p.font, 78); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = p.ink;
        const ty0 = yHead + L.hh / 2 - ((L.lines.length - 1) * 82) / 2 + 4;
        const slide = p.typing ? 0 : (1 - E.outCubic(P(lt, 0.55, 0.9))) * 60;
        shown.forEach((ln, i) => ctx.fillText(ln, L.x0 + 36, ty0 + i * 82 + slide));
        if (p.typing && n < chars.length && lt > 0.6 && Math.floor(lt * 3) % 2 === 0) {
          const li = Math.max(0, shown.length - 1), cw = shown.length ? ctx.measureText(shown[li]).width : 0;
          ctx.fillStyle = p.c1; ctx.fillRect(L.x0 + 40 + cw, ty0 + li * 82 - 34, 8, 66);
        }
        ctx.restore();
      }
      // --- pasek przewijany
      if (L.tkH && lt > 0.55) {
        const kw = E.outCubic(P(lt, 0.55, 0.95)) * (out < 1 ? E.outCubic(out) : 1);
        const bw = (xR - L.x0) * kw;
        ctx.save();
        rr(ctx, L.x0, yTk - 2, bw, L.tkH, 8); ctx.fillStyle = p.tickerBg; ctx.fill();
        ctx.clip();
        ctx.font = F(p.font, 46); ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = p.tickerInk;
        const unit = p.ticker + '   ';
        const uw = Math.max(50, ctx.measureText(unit).width);
        let x = L.x0 + bw - ((lt - 0.55) * p.tickerSpeed) % uw - uw * Math.ceil(bw / uw);
        for (; x < L.x0 + bw; x += uw) ctx.fillText(unit, x, yTk - 2 + L.tkH / 2 + 2);
        ctx.restore();
      }
      // --- źródło
      if (p.source && wip > 0.9) {
        const a = P(lt, 0.9, 1.2);
        ctx.save(); ctx.globalAlpha *= a; ctx.font = F(p.font, 44); ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.fillStyle = goss ? '#ffffff' : neon ? '#25d9e8' : p.c1;
        ctx.lineWidth = 8; ctx.strokeStyle = p.outline; ctx.lineJoin = 'round';
        ctx.strokeText(p.source, xR - 20, yTag + L.tagH / 2 - 6); ctx.fillText(p.source, xR - 20, yTag + L.tagH / 2 - 6);
        ctx.restore();
      }
      // --- etykieta PILNE!
      const [jx, jy] = jellyIn(lt, 0);
      ctx.save(); ctx.translate(L.x0 + 10, yTag + L.tagH / 2 - 6); ctx.rotate(-0.04); ctx.scale(jx * out, jy * out);
      ctx.font = F(p.font, 66); const tw = ctx.measureText(p.tag).width + 110;
      jelly(ctx, 0, -L.tagH / 2, tw, L.tagH, L.tagH / 2, p.c2, p.c1, '#ffffff');
      const blink = Math.floor(lt * 2.5) % 2 === 0;
      ctx.beginPath(); ctx.arc(40, 2, 13, 0, Math.PI * 2); ctx.fillStyle = blink ? '#ffffff' : 'rgba(255,255,255,0.35)'; ctx.fill();
      stickerText(ctx, p.tag, 62 + (tw - 62) / 2 - 8, 4, 66, p.font, '#ffffff', /^#fff(fff)?$/i.test(p.outline) ? shade(p.c1, -0.45) : p.outline, 12, 'center');
      ctx.restore();
      // --- zdjęcie w kółku
      if (p.photo) {
        const [px, py] = jellyIn(lt, 0.15);
        const cx = -L.W / 2 + L.ph, cy = yHead + L.hh / 2 - 10;
        ctx.save(); ctx.translate(cx, cy); ctx.scale(px * out, py * out);
        if (goss) { ctx.beginPath(); ctx.arc(10, 10, L.ph, 0, Math.PI * 2); ctx.fillStyle = p.c1; ctx.fill(); }
        avatar(ctx, p.photo, 0, 0, L.ph, p.outline, 10);
        ctx.restore();
        if (p.confetti) burst(ctx, lt, 0.4, cx, cy, seed + 3, 10, 230, ['heart', 'star']);
      }
      if (p.confetti) burst(ctx, lt, 0.2, L.x0 + 120, yTag + 30, seed, 14, 260, ['heart', 'star', 'dot']);
      for (let i = 0; i < 5; i++) {
        const R = rng(seed + i * 21); const ph = (lt * 1.3 + R()) % 1;
        sparkle(ctx, L.x0 + R() * (xR - L.x0), yTag - 30 + R() * (H + 60), 12 + R() * 14, Math.sin(ph * Math.PI) * out * P(lt, 0.6, 1));
      }
      ctx.restore();
    },
  };

  /* ---------- 11. NAZWA SKLEPU ---------- */
  TPL.shop = {
    label: 'Nazwa sklepu',
    desc: 'Szyld sklepu z markizą i torbą zakupów',
    dur: 4,
    defaults: {
      name: 'SQUISHY SHOP', label: 'KUPIONE W:', sub: '', showBag: true, stripes: '#ff9ccd', stripes2: '#ffffff',
      board: '#fff4fb', ink: '#3a1d4f', accent: '#ff3f93', font: 'Baloo 2', confetti: true, skin: 'squishy',
    },
    fields: [
      SKIN_OPT,
      { k: 'name', l: 'Nazwa sklepu', t: 'text' },
      { k: 'label', l: 'Napis nad szyldem (puste = brak)', t: 'text' },
      { k: 'sub', l: 'Druga linia (np. miasto, @konto – puste = brak)', t: 'text' },
      { k: 'showBag', l: 'Torba zakupów', t: 'bool' },
      { k: 'stripes', l: 'Markiza – kolor 1', t: 'color' },
      { k: 'stripes2', l: 'Markiza – kolor 2', t: 'color' },
      { k: 'board', l: 'Tło szyldu', t: 'color' },
      { k: 'ink', l: 'Kolor nazwy', t: 'color' },
      { k: 'accent', l: 'Akcent (obrys, etykieta)', t: 'color' },
      { k: 'font', l: 'Czcionka', t: 'select', o: FONT_OPTS },
      { k: 'confetti', l: 'Serduszka i gwiazdki', t: 'bool' },
    ],
    layout(p) {
      mctx.font = F(p.font, 120);
      const nw = mctx.measureText(p.name || ' ').width;
      const W = Math.max(720, nw + 170), aw = 150, bh = p.sub ? 250 : 200;
      return { W, nw, aw, bh, H: aw + bh };
    },
    box(p) { const L = this.layout(p); return { w: L.W + (p.showBag ? 220 : 60), h: L.H + (p.label ? 140 : 40), oy: p.label ? -50 : 0 }; },
    draw(ctx, p, lt, dur, env) {
      const L = this.layout(p), seed = hash(env.id || 'shop'), out = outro(lt, dur);
      const neon = SKIN === 'neon', goss = SKIN === 'gossip';
      const x0 = -L.W / 2, yA = -L.H / 2, yB = yA + L.aw - 20;
      const dark = goss ? GD : neon ? '#12001f' : shade(p.accent, -0.35);
      // --- szyld
      const [bx, by] = jellyIn(lt, 0.12);
      ctx.save(); ctx.translate(0, yB + L.bh / 2); ctx.scale(bx * out, by * out); ctx.translate(0, -(yB + L.bh / 2));
      rr(ctx, x0 + 14, yB + 18, L.W - 28, L.bh, 40); ctx.fillStyle = goss ? GSH : 'rgba(70,20,90,0.25)'; ctx.fill();
      ctx.save(); if (neon) { ctx.shadowColor = p.accent; ctx.shadowBlur = 40; }
      rr(ctx, x0 + 14, yB, L.W - 28, L.bh, 40); ctx.fillStyle = p.board; ctx.fill(); ctx.restore();
      ctx.lineWidth = goss ? 5 : 12; ctx.strokeStyle = goss ? mix(p.accent, '#ffffff', 0.4) : p.accent; ctx.stroke();
      // napis literka po literce
      const chars = Array.from(p.name || '');
      ctx.font = F(p.font, 120);
      let tx = -L.nw / 2;
      const ny = yB + (p.sub ? L.bh * 0.42 : L.bh / 2) + 8;
      chars.forEach((ch, i) => {
        const w = ctx.measureText(ch).width;
        const [cx, cy] = jellyIn(lt, 0.35 + i * 0.045);
        if (cx > 0) {
          ctx.save(); ctx.translate(tx + w / 2, ny); ctx.scale(cx, cy);
          stickerText(ctx, ch, 0, 0, 120, p.font, p.ink, '#ffffff', 16, 'center', neon || goss ? null : mix(p.accent, '#ffffff', 0.45));
          ctx.restore();
        }
        tx += w;
      });
      if (p.sub) {
        const a = P(lt, 0.6 + chars.length * 0.045, 0.9 + chars.length * 0.045);
        ctx.save(); ctx.globalAlpha *= a; ctx.font = F(p.font, 54, 700); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = p.accent; ctx.fillText(p.sub, 0, yB + L.bh * 0.78 + (1 - a) * 20); ctx.restore();
      }
      ctx.restore();
      // --- markiza (opada z góry)
      const drop = spring((lt - 0) * 1.1);
      ctx.save(); ctx.translate(0, yA); ctx.scale(out, Math.max(0, drop) * out);
      const n = Math.max(6, Math.round(L.W / 110)), sw = L.W / n, ah = L.aw;
      for (let i = 0; i < n; i++) {
        const xs = x0 + i * sw;
        ctx.beginPath(); ctx.moveTo(xs, 0); ctx.lineTo(xs + sw, 0); ctx.lineTo(xs + sw, ah - sw / 2);
        ctx.arc(xs + sw / 2, ah - sw / 2, sw / 2, 0, Math.PI); ctx.closePath();
        ctx.fillStyle = i % 2 ? p.stripes2 : p.stripes; ctx.fill();
      }
      // obrys + połysk markizy
      ctx.beginPath(); ctx.moveTo(x0, ah - sw / 2); ctx.lineTo(x0, 0); ctx.lineTo(x0 + L.W, 0); ctx.lineTo(x0 + L.W, ah - sw / 2);
      for (let i = n - 1; i >= 0; i--) { const xs = x0 + i * sw; ctx.arc(xs + sw / 2, ah - sw / 2, sw / 2, 0, Math.PI); }
      ctx.lineJoin = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = dark; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; rr(ctx, x0 + 20, 14, L.W - 40, 22, 11); ctx.fill();
      rr(ctx, x0 - 18, -26, L.W + 36, 34, 17); ctx.fillStyle = dark; ctx.fill();
      ctx.restore();
      // --- etykieta "KUPIONE W:"
      if (p.label) {
        const [lx, ly] = jellyIn(lt, 0.55);
        ctx.save(); ctx.translate(x0 + 70, yA - 62); ctx.rotate(-0.08 + Math.sin(lt * 3) * 0.02); ctx.scale(lx * out, ly * out);
        ctx.font = F(p.font, 58); const tw = ctx.measureText(p.label).width + 70;
        jelly(ctx, 0, -40, tw, 80, 40, mix(p.accent, '#ffffff', 0.25), p.accent);
        stickerText(ctx, p.label, tw / 2, 3, 58, p.font, '#ffffff', shade(p.accent, -0.45), 12);
        ctx.restore();
      }
      // --- torba zakupów
      if (p.showBag) {
        const [gx, gy] = jellyIn(lt, 0.75);
        const hop = lt > 1.2 ? Math.abs(Math.sin((lt - 1.2) * 3.2)) * 18 * Math.exp(-(lt - 1.2) * 0.6) : 0;
        ctx.save(); ctx.translate(L.W / 2 + 40, yB + L.bh - 70 - hop); ctx.rotate(0.12 + Math.sin(lt * 2.6) * 0.05); ctx.scale(gx * out, gy * out);
        ctx.beginPath(); ctx.arc(0, -78, 38, Math.PI, 0); ctx.lineWidth = 14; ctx.strokeStyle = dark; ctx.stroke();
        ctx.lineWidth = 7; ctx.strokeStyle = '#ffffff'; ctx.stroke();
        jelly(ctx, -75, -80, 150, 160, 26, mix(p.stripes, '#ffffff', 0.15), p.accent);
        if (!goss) icon(ctx, 'heart', 0, 6, 74, '#ffffff', dark, 4);
        ctx.restore();
      }
      if (p.confetti) burst(ctx, lt, 0.35 + chars.length * 0.045, 0, yB + L.bh / 2, seed, 16, 340);
      if (lt > 0.4) for (let i = 0; i < 5; i++) {
        const R = rng(seed + i * 19); const ph = (lt * 1.2 + R()) % 1;
        sparkle(ctx, x0 + R() * L.W, yA - 20 + R() * (L.H + 40), 14 + R() * 12, Math.sin(ph * Math.PI) * out);
      }
    },
  };

  /* ---------- 12. CENA ---------- */
  function parsePrice(s) {
    const t = String(s || '').trim().replace(/\s/g, '').replace(',', '.');
    if (!/^\d+(\.\d+)?$/.test(t)) return null;
    const dec = t.includes('.') ? t.split('.')[1].length : 0;
    return { v: parseFloat(t), dec };
  }
  const fmtPrice = (v, dec) => { const [i, d] = v.toFixed(dec).split('.'); return i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (d ? ',' + d : ''); };
  TPL.price = {
    label: 'Cena',
    desc: 'Metka z ceną – buja się, cena się nalicza',
    dur: 4,
    defaults: {
      price: '29,99', currency: 'zł', oldPrice: '', badge: 'PROMOCJA!', countUp: true, countDur: 1.1,
      c1: '#ff9ccd', c2: '#ff3f93', ink: '#ffffff', badgeColor: '#ffd23f', font: 'Baloo 2', confetti: true, skin: 'squishy',
    },
    fields: [
      SKIN_OPT,
      { k: 'price', l: 'Cena (np. 29,99 albo GRATIS)', t: 'text' },
      { k: 'currency', l: 'Waluta', t: 'text' },
      { k: 'oldPrice', l: 'Stara cena – przekreślona (puste = brak)', t: 'text' },
      { k: 'badge', l: 'Naklejka (puste = brak)', t: 'text' },
      { k: 'countUp', l: 'Cena nalicza się od zera', t: 'bool' },
      { k: 'countDur', l: 'Czas naliczania (s)', t: 'num', min: 0.2, max: 5, step: 0.05 },
      { k: 'c1', l: 'Metka (góra)', t: 'color' },
      { k: 'c2', l: 'Metka (dół)', t: 'color' },
      { k: 'ink', l: 'Kolor ceny', t: 'color' },
      { k: 'badgeColor', l: 'Kolor naklejki', t: 'color' },
      { k: 'font', l: 'Czcionka', t: 'select', o: FONT_OPTS },
      { k: 'confetti', l: 'Monety / serduszka', t: 'bool' },
    ],
    layout(p) {
      const pr = parsePrice(p.price);
      const full = pr ? fmtPrice(pr.v, pr.dec) : String(p.price || '');
      mctx.font = F(p.font, 140); const pw = mctx.measureText(full).width;
      mctx.font = F(p.font, 70); const cw = p.currency && pr ? mctx.measureText(p.currency).width + 18 : 0;
      const W = Math.max(520, pw + cw + 230), H = 230;
      return { pr, full, pw, cw, W, H };
    },
    box(p) { const L = this.layout(p); return { w: L.W + 120, h: L.H + 330, oy: -80 }; },
    draw(ctx, p, lt, dur, env) {
      const L = this.layout(p), seed = hash(env.id || 'price'), out = outro(lt, dur);
      const neon = SKIN === 'neon', goss = SKIN === 'gossip';
      const dark = goss ? '#111111' : neon ? '#12001f' : shade(p.c2, -0.45);
      const x0 = -L.W / 2, x1 = L.W / 2, h = L.H, pv = { x: x0 + 60, y: -h / 2 - 230 };
      // bujanie metki wokół zaczepu
      const d = lt - 0.05;
      const swing = d < 0 ? 0 : 0.55 * Math.exp(-d * 2.3) * Math.cos(d * 7.5 + 0.3);
      const fall = 1 - E.outBack(P(lt, 0, 0.45), 1.4);
      ctx.save();
      ctx.scale(out, out);
      ctx.translate(pv.x, pv.y - fall * 260); ctx.rotate(swing); ctx.translate(-pv.x, -pv.y);
      ctx.globalAlpha *= P(lt, 0, 0.12);
      // sznurek
      const hole = { x: x0 + 62, y: 0 };
      ctx.beginPath(); ctx.moveTo(pv.x, pv.y); ctx.quadraticCurveTo(pv.x - 30, (pv.y + hole.y) / 2, hole.x, hole.y);
      ctx.lineWidth = 8; ctx.strokeStyle = dark; ctx.lineCap = 'round'; ctx.stroke();
      ctx.beginPath(); ctx.arc(pv.x, pv.y, 12, 0, Math.PI * 2); ctx.fillStyle = dark; ctx.fill();
      // kształt metki
      const tag = (ox, oy) => {
        ctx.beginPath();
        ctx.moveTo(x0 + ox, oy);
        ctx.lineTo(x0 + 90 + ox, -h / 2 + oy);
        ctx.arcTo(x1 + ox, -h / 2 + oy, x1 + ox, h / 2 + oy, 36);
        ctx.arcTo(x1 + ox, h / 2 + oy, x0 + 90 + ox, h / 2 + oy, 36);
        ctx.lineTo(x0 + 90 + ox, h / 2 + oy); ctx.closePath();
        ctx.moveTo(hole.x + 18 + ox, oy); ctx.arc(hole.x + ox, oy, 18, 0, Math.PI * 2, true);
      };
      tag(0, 18); ctx.fillStyle = goss ? GSH : neon ? '#0d0016' : 'rgba(70,20,90,0.25)'; ctx.fill('evenodd');
      ctx.save(); if (neon) { ctx.shadowColor = p.c1; ctx.shadowBlur = 50; }
      tag(0, 0); const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, p.c1); g.addColorStop(1, p.c2); ctx.fillStyle = g; ctx.fill('evenodd'); ctx.restore();
      tag(0, 0); ctx.lineJoin = 'round'; ctx.lineWidth = 10; ctx.strokeStyle = goss || neon ? dark : '#ffffff'; ctx.stroke();
      if (!neon) { ctx.save(); tag(0, 0); ctx.clip('evenodd'); rr(ctx, x0 + 110, -h / 2 + 18, L.W - 150, h * 0.3, h * 0.15); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill(); ctx.restore(); }
      // przerywana linia jak na metce
      ctx.save(); ctx.setLineDash([14, 12]); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath(); ctx.moveTo(x0 + 115, -h / 2 + 22); ctx.lineTo(x0 + 115, h / 2 - 22); ctx.stroke(); ctx.restore();
      // cena
      let txt = L.full, sc = 1;
      if (L.pr && p.countUp) {
        const q = P(lt, 0.35, 0.35 + p.countDur);
        txt = fmtPrice(L.pr.v * E.outCubic(q), L.pr.dec);
        if (q >= 1) { const e = lt - 0.35 - p.countDur; sc = 1 + 0.22 * Math.exp(-e * 7) * Math.abs(Math.cos(e * 14)); }
      }
      const cx = x0 + 115 + (L.W - 115) / 2 + 6;
      ctx.save(); ctx.translate(cx, 6); ctx.scale(sc, sc);
      ctx.font = F(p.font, 140); const tw = ctx.measureText(txt).width;
      const left = -(L.pw + L.cw) / 2;
      stickerText(ctx, txt, left + L.pw - tw / 2 - (L.pw - tw) * 0, 0, 140, p.font, p.ink, dark, 20, 'center', neon || goss ? null : shade(p.c2, -0.55));
      if (L.cw) stickerText(ctx, p.currency, left + L.pw + 18 + (L.cw - 18) / 2, 22, 70, p.font, p.ink, dark, 14, 'center');
      ctx.restore();
      ctx.restore();
      // stara cena (przekreślona)
      if (p.oldPrice) {
        const [ox, oy] = jellyIn(lt, 0.2);
        ctx.save(); ctx.translate(x1 - 140, -h / 2 - 90); ctx.rotate(-0.06); ctx.scale(ox * out, oy * out);
        ctx.font = F(p.font, 68); const ow = ctx.measureText(p.oldPrice).width;
        stickerText(ctx, p.oldPrice, 0, 0, 68, p.font, '#ffffff', dark, 14, 'center');
        const k = E.outCubic(P(lt, 0.5, 0.8));
        if (k > 0) { ctx.lineCap = 'round'; ctx.lineWidth = 12; ctx.strokeStyle = '#ff3b3b'; ctx.beginPath(); ctx.moveTo(-ow / 2 - 14, 18); ctx.lineTo(-ow / 2 - 14 + (ow + 28) * k, -14 * k + 18 - 18 * k); ctx.stroke(); }
        ctx.restore();
      }
      // naklejka
      const tEnd = 0.35 + (L.pr && p.countUp ? p.countDur : 0);
      if (p.badge) {
        const [bx, by] = jellyIn(lt, tEnd + 0.1);
        ctx.save(); ctx.translate(x1 + 30, h / 2 + 50); ctx.rotate(0.18 + Math.sin(lt * 2.5) * 0.04); ctx.scale(bx * out, by * out);
        ctx.font = F(p.font, 52); const bw = ctx.measureText(p.badge).width;
        const r = Math.max(90, bw / 2 + 34);
        if (goss) { rr(ctx, -r, -r * 0.42, r * 2, r * 0.84, 10); } else { ctx.beginPath(); for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, rad = i % 2 ? r * 0.88 : r; ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad * 0.62); } ctx.closePath(); }
        ctx.fillStyle = dark; ctx.save(); ctx.translate(6, 8); ctx.fill(); ctx.restore();
        ctx.fillStyle = p.badgeColor; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = goss || neon ? dark : '#ffffff'; ctx.stroke();
        ctx.fillStyle = neon ? '#111111' : goss ? GD : shade(p.c2, -0.45); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.badge, 0, 3);
        ctx.restore();
      }
      if (p.confetti) burst(ctx, lt, tEnd, cx, 0, seed, 18, 330, neon ? ['cash', 'star'] : ['heart', 'star', 'dot']);
      if (lt > 0.4) for (let i = 0; i < 4; i++) {
        const R = rng(seed + i * 23); const ph = (lt * 1.2 + R()) % 1;
        sparkle(ctx, x0 + R() * L.W, (R() - 0.5) * (h + 120), 14 + R() * 10, Math.sin(ph * Math.PI) * out);
      }
    },
  };

  /* ---------- 13. RANKING ---------- */
  const MEDAL = { 1: ['#fff0a3', '#f5b400', 'ZŁOTO'], 2: ['#ffffff', '#a9b4c4', 'SREBRO'], 3: ['#ffd2a6', '#c9732f', 'BRĄZ'] };
  TPL.rank = {
    label: 'Ranking',
    desc: 'Medal z miejscem, losowanie numeru, gwiazdki',
    dur: 4.5,
    defaults: {
      place: 1, prefix: '#', label: 'MOJE ULUBIONE', showRoll: true, rollDur: 0.9, stars: 5, showStars: true,
      autoColor: true, c1: '#ff9ccd', c2: '#ff3f93', ribbon: '#ff3f93', ink: '#3a1d4f', font: 'Baloo 2', confetti: true, skin: 'squishy',
    },
    fields: [
      SKIN_OPT,
      { k: 'place', l: 'Miejsce', t: 'num', min: 1, max: 999, step: 1 },
      { k: 'prefix', l: 'Przed numerem (np. #, TOP, nr)', t: 'text' },
      { k: 'label', l: 'Napis na wstędze (puste = brak)', t: 'text' },
      { k: 'showRoll', l: 'Losowanie numeru (bęben)', t: 'bool' },
      { k: 'rollDur', l: 'Czas losowania (s)', t: 'num', min: 0.2, max: 4, step: 0.05 },
      { k: 'showStars', l: 'Gwiazdki oceny', t: 'bool' },
      { k: 'stars', l: 'Ocena (0–5, np. 4,5)', t: 'num', min: 0, max: 5, step: 0.5 },
      { k: 'autoColor', l: 'Kolor medalu wg miejsca (złoto/srebro/brąz)', t: 'bool' },
      { k: 'c1', l: 'Medal (jasny)', t: 'color' },
      { k: 'c2', l: 'Medal (ciemny)', t: 'color' },
      { k: 'ribbon', l: 'Wstęga', t: 'color' },
      { k: 'ink', l: 'Kolor numeru', t: 'color' },
      { k: 'font', l: 'Czcionka', t: 'select', o: FONT_OPTS },
      { k: 'confetti', l: 'Konfetti', t: 'bool' },
    ],
    tLand(p) { return 0.35 + (p.showRoll ? p.rollDur : 0); },
    natural(p) { return Math.ceil((this.tLand(p) + 0.5 + (p.showStars ? Math.ceil(p.stars) * 0.16 : 0) + 1.8) * 10) / 10; },
    box(p) { return { w: 760, h: 560 + (p.label ? 110 : 0) + (p.showStars ? 110 : 0), oy: (p.label ? 55 : 0) + (p.showStars ? 55 : 0) - 40 }; },
    draw(ctx, p, lt, dur, env) {
      const seed = hash(env.id || 'rank'), out = outro(lt, dur);
      const neon = SKIN === 'neon', goss = SKIN === 'gossip';
      const place = Math.max(1, Math.round(p.place || 1));
      const md = p.autoColor && MEDAL[place] ? MEDAL[place] : [p.c1, p.c2];
      const dark = goss ? '#111111' : neon ? '#12001f' : shade(md[1], -0.5);
      const tL = this.tLand(p), R = 170, cy = -60;
      const landed = lt >= tL;
      // wstążki medalu
      const [jx, jy] = jellyIn(lt, 0);
      ctx.save(); ctx.scale(out, out);
      ctx.save(); ctx.translate(0, cy); ctx.scale(jx, jy);
      for (const s of [-1, 1]) {
        ctx.save(); ctx.rotate(s * 0.32);
        ctx.beginPath(); ctx.moveTo(-46, 60); ctx.lineTo(46, 60); ctx.lineTo(46, 300); ctx.lineTo(0, 262); ctx.lineTo(-46, 300); ctx.closePath();
        ctx.fillStyle = s < 0 ? p.ribbon : shade(p.ribbon, -0.15); ctx.fill(); ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = dark; ctx.stroke();
        ctx.restore();
      }
      // obrót medalu w trakcie losowania (jak moneta)
      const spin = p.showRoll && !landed ? Math.cos((lt - 0.2) * 16) : 1;
      const sx = landed ? 1 + 0.12 * Math.exp(-(lt - tL) * 6) * Math.cos((lt - tL) * 18) : Math.max(0.08, Math.abs(spin));
      ctx.scale(sx, landed ? 2 - sx : 1);
      // rozeta
      ctx.beginPath();
      for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, rad = i % 2 ? R : R * 0.9; ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
      ctx.closePath(); ctx.save(); ctx.translate(0, 12); ctx.fillStyle = goss ? GSH : neon ? '#0d0016' : 'rgba(70,20,90,0.25)'; ctx.fill(); ctx.restore();
      ctx.save(); if (neon) { ctx.shadowColor = md[1]; ctx.shadowBlur = 50; }
      ctx.fillStyle = mix(md[0], md[1], 0.35); ctx.fill(); ctx.restore();
      ctx.lineWidth = 8; ctx.strokeStyle = dark; ctx.stroke();
      // tarcza
      ctx.beginPath(); ctx.arc(0, 0, R * 0.74, 0, Math.PI * 2);
      const g = ctx.createLinearGradient(0, -R, 0, R); g.addColorStop(0, md[0]); g.addColorStop(1, md[1]);
      ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = dark; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, R * 0.62, 0, Math.PI * 2); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.stroke();
      // błysk przesuwający się po medalu
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R * 0.74, 0, Math.PI * 2); ctx.clip();
      const sh = ((lt - tL) * 0.8) % 2.2;
      if (landed && sh < 1) { ctx.rotate(-0.5); const xx = -R + sh * 2 * R; const sg = ctx.createLinearGradient(xx - 40, 0, xx + 40, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.75)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = sg; ctx.fillRect(xx - 40, -R, 80, 2 * R); }
      ctx.restore();
      // numer
      let num = place;
      if (p.showRoll && !landed && lt > 0.2) { const r2 = rng(seed + Math.floor(lt * 16)); num = 1 + Math.floor(r2() * Math.max(10, place + 5)); }
      const label = (p.prefix || '') + num;
      const fs = Math.min(150, (R * 1.3) / Math.max(1, label.length * 0.55));
      const pop = landed ? 1 + 0.35 * Math.exp(-(lt - tL) * 8) : 1;
      ctx.save(); ctx.scale(pop, pop);
      stickerText(ctx, label, 0, 8, fs, p.font, p.autoColor && MEDAL[place] ? '#ffffff' : p.ink, dark, 18, 'center', neon || goss ? null : shade(md[1], -0.45));
      ctx.restore();
      ctx.restore();
      // wstęga z napisem
      let yy = cy + R + 40;
      if (p.label) {
        const k = E.outBack(P(lt, tL + 0.1, tL + 0.45), 1.6);
        if (k > 0) {
          ctx.save(); ctx.translate(0, yy); ctx.scale(k, 1);
          ctx.font = F(p.font, 64); const tw = Math.max(360, ctx.measureText(p.label).width + 120), bh = 96;
          for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * (tw / 2 - 20), -bh / 2 + 18); ctx.lineTo(s * (tw / 2 + 60), -bh / 2 + 18); ctx.lineTo(s * (tw / 2 + 30), 18); ctx.lineTo(s * (tw / 2 + 60), bh / 2 + 18); ctx.lineTo(s * (tw / 2 - 20), bh / 2 + 18); ctx.closePath(); ctx.fillStyle = shade(p.ribbon, -0.25); ctx.fill(); ctx.lineJoin = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = dark; ctx.stroke(); }
          jelly(ctx, -tw / 2, -bh / 2, tw, bh, 22, mix(p.ribbon, '#ffffff', 0.25), p.ribbon);
          stickerText(ctx, p.label, 0, 4, 64, p.font, '#ffffff', dark, 12);
          ctx.restore();
        }
        yy += 110;
      }
      // gwiazdki
      if (p.showStars) {
        const n = 5, gap = 104, sx0 = -((n - 1) * gap) / 2, val = clamp(p.stars, 0, 5);
        for (let i = 0; i < n; i++) {
          const t0 = tL + 0.45 + i * 0.16;
          const [kx, ky] = jellyIn(lt, t0 - 0.12);
          if (kx <= 0) continue;
          ctx.save(); ctx.translate(sx0 + i * gap, yy); ctx.scale(kx, ky); ctx.rotate(Math.sin(lt * 2 + i) * 0.06);
          star(ctx, 0, 4, 48, 0, dark);
          star(ctx, 0, 0, 44, 0, neon ? '#3a2358' : '#f1e6ff');
          const fill = clamp(val - i, 0, 1) * (lt >= t0 ? 1 : 0);
          if (fill > 0) { ctx.save(); ctx.beginPath(); ctx.rect(-50, -50, 100 * fill, 100); ctx.clip(); star(ctx, 0, 0, 44, 0, '#ffd23f'); ctx.restore(); }
          ctx.restore();
        }
      }
      ctx.restore();
      if (p.confetti) burst(ctx, lt, tL, 0, cy, seed, 22, 380);
      if (lt > 0.3) for (let i = 0; i < 5; i++) {
        const Rr = rng(seed + i * 29); const ph = (lt * 1.2 + Rr()) % 1;
        sparkle(ctx, (Rr() - 0.5) * 620, cy + (Rr() - 0.5) * 420, 14 + Rr() * 12, Math.sin(ph * Math.PI) * out);
      }
    },
  };

  /* ---------- 14. MINI-MAPA ---------- */
  TPL.map = {
    label: 'Mini-mapa',
    desc: 'Mapka do rogu: trasa do celu + pinezka',
    dur: 5,
    defaults: {
      dest: 'KASA', start: '', title: '', place: 'shop', shape: 'rounded', routeAt: 0.6, routeDur: 2.2, variant: 1,
      ground: '#c9f2e0', road: '#ffffff', block1: '#ffc6e0', block2: '#e3d4ff', block3: '#fff1a8', water: '#a8dcff',
      route: '#ff3f93', pin: '#ff3f93', frame: '#ff7ab6', font: 'Baloo 2', confetti: true, skin: 'squishy',
    },
    fields: [
      SKIN_OPT,
      { k: 'dest', l: 'Cel (np. KASA)', t: 'text' },
      { k: 'start', l: 'Start (np. TY – puste = brak)', t: 'text' },
      { k: 'title', l: 'Napis nad mapą (puste = brak)', t: 'text' },
      { k: 'place', l: 'Rodzaj mapy', t: 'select', o: [['shop', 'Sklep (plan sklepu)'], ['city', 'Miasto (ulice)']] },
      { k: 'shape', l: 'Kształt', t: 'select', o: [['rounded', 'Zaokrąglony kwadrat'], ['circle', 'Koło (radar)']] },
      { k: 'variant', l: 'Układ mapy / trasy (1–6)', t: 'num', min: 1, max: 6, step: 1 },
      { k: 'routeAt', l: 'Start trasy (s)', t: 'num', min: 0, max: 10, step: 0.05 },
      { k: 'routeDur', l: 'Czas dojścia (s)', t: 'num', min: 0.3, max: 15, step: 0.1 },
      { k: 'route', l: 'Kolor trasy', t: 'color' },
      { k: 'pin', l: 'Kolor pinezki', t: 'color' },
      { k: 'frame', l: 'Ramka', t: 'color' },
      { k: 'ground', l: 'Teren', t: 'color' },
      { k: 'road', l: 'Ulice', t: 'color' },
      { k: 'font', l: 'Czcionka', t: 'select', o: FONT_OPTS },
      { k: 'confetti', l: 'Konfetti na mecie', t: 'bool' },
    ],
    S: 560,
    natural(p) { return Math.ceil((p.routeAt + p.routeDur + 2) * 10) / 10; },
    box(p) { return { w: this.S + 160, h: this.S + (p.title ? 220 : 140), oy: p.title ? -40 : 0 }; },
    // siatka ulic + trasa zależna od wariantu
    plan(p) {
      const S = this.S, n = 4, cell = S / n;
      const v = Math.max(1, Math.round(p.variant || 1));
      const R = rng(1000 + v * 7);
      const xs = [], ys = [];
      for (let i = 0; i <= n; i++) { xs.push(-S / 2 + i * cell + (i > 0 && i < n ? (R() - 0.5) * cell * 0.3 : 0)); ys.push(-S / 2 + i * cell + (i > 0 && i < n ? (R() - 0.5) * cell * 0.3 : 0)); }
      // trasa po skrzyżowaniach: start na dole po lewej, cel na górze po prawej (różnie wg wariantu)
      const routes = [
        [[1, 3], [1, 2], [3, 2], [3, 1]],
        [[1, 3], [2, 3], [2, 1], [3, 1]],
        [[1, 3], [3, 3], [3, 1]],
        [[3, 3], [1, 3], [1, 1], [2, 1]],
        [[1, 1], [1, 2], [3, 2], [3, 3]],
        [[3, 3], [2, 3], [2, 1], [1, 1]],
      ];
      let rt = routes[(v - 1) % routes.length].map(([c, r]) => [xs[c], ys[r]]);
      if (p.place === 'shop') {
        const SH = [
          [[-205, 255], [-205, 190], [0, 190], [0, -185], [90, -185]],
          [[-205, 255], [-205, 190], [100, 190], [100, -185], [-30, -185]],
          [[-205, 255], [-225, 190], [-225, -185], [-150, -185]],
          [[-205, 255], [-205, 190], [-100, 190], [-100, -185], [90, -185]],
          [[-205, 255], [-205, 190], [225, 190], [225, -185], [90, -185]],
          [[-205, 255], [-205, 190], [0, 190], [0, -185], [-150, -185]],
        ];
        rt = SH[(v - 1) % SH.length].map(([x, y]) => [x * S / 560, y * S / 560]);
      }
      let len = 0; const segs = [];
      for (let i = 1; i < rt.length; i++) { const l = Math.hypot(rt[i][0] - rt[i - 1][0], rt[i][1] - rt[i - 1][1]); segs.push(l); len += l; }
      return { S, n, xs, ys, rt, segs, len, R: rng(2000 + v * 13) };
    },
    shopFloor(ctx, p, S, neon, goss) {
      const k = S / 560, R = rng(4242 + Math.round(p.variant || 1));
      // podłoga w kafelki
      ctx.fillStyle = neon ? '#24252c' : goss ? '#fff0f7' : '#fff7fb'; ctx.fillRect(-S / 2, -S / 2, S, S);
      ctx.strokeStyle = neon ? 'rgba(255,255,255,0.05)' : 'rgba(255,140,190,0.13)'; ctx.lineWidth = 2;
      for (let x = -S / 2; x <= S / 2; x += 40 * k) { ctx.beginPath(); ctx.moveTo(x, -S / 2); ctx.lineTo(x, S / 2); ctx.stroke(); }
      for (let y = -S / 2; y <= S / 2; y += 40 * k) { ctx.beginPath(); ctx.moveTo(-S / 2, y); ctx.lineTo(S / 2, y); ctx.stroke(); }
      const prod = neon ? ['#ff3d9a', '#25d9e8', '#ffd640', '#b44cff', '#58c26b'] : ['#ff7ab6', '#7ee0c3', '#ffd23f', '#9b8cff', '#7cc8ff', '#ff9a5c'];
      const shelfCol = neon ? '#3b3d46' : goss ? '#ffc2e2' : '#e9dcff';
      const edge = neon ? '#5b5e6b' : goss ? '#f2a9c9' : '#c9b3f0';
      // regały
      for (const cx of [-150, -50, 50, 150]) {
        const x = cx * k - 22 * k, y = -140 * k, w = 44 * k, h = 280 * k;
        rr(ctx, x, y + 6 * k, w, h, 10 * k); ctx.fillStyle = neon ? '#141419' : 'rgba(120,60,150,0.18)'; ctx.fill();
        rr(ctx, x, y, w, h, 10 * k); ctx.fillStyle = shelfCol; ctx.fill(); ctx.lineWidth = 4 * k; ctx.strokeStyle = edge; ctx.stroke();
        for (let yy = y + 18 * k; yy < y + h - 10 * k; yy += 24 * k) for (const xx of [x + 12 * k, x + w - 12 * k]) {
          ctx.beginPath(); ctx.arc(xx, yy, 7 * k, 0, Math.PI * 2); ctx.fillStyle = prod[Math.floor(R() * prod.length)]; ctx.fill();
        }
      }
      // lodówki przy prawej ścianie
      rr(ctx, 236 * k, -120 * k, 30 * k, 240 * k, 8 * k); ctx.fillStyle = neon ? '#1d4f73' : '#bfe6ff'; ctx.fill(); ctx.lineWidth = 4 * k; ctx.strokeStyle = neon ? '#25d9e8' : '#7cc8ff'; ctx.stroke();
      for (let yy = -90; yy < 120; yy += 48) { ctx.beginPath(); ctx.moveTo(240 * k, yy * k); ctx.lineTo(262 * k, yy * k); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2 * k; ctx.stroke(); }
      // kasy u góry
      for (const cx of [-150, -30, 90]) {
        const x = cx * k - 40 * k, y = -268 * k;
        rr(ctx, x, y, 80 * k, 44 * k, 10 * k); ctx.fillStyle = neon ? '#41434c' : goss ? '#ffffff' : '#ffe9a8'; ctx.fill(); ctx.lineWidth = 4 * k; ctx.strokeStyle = edge; ctx.stroke();
        rr(ctx, x + 8 * k, y + 8 * k, 40 * k, 12 * k, 6 * k); ctx.fillStyle = neon ? '#2a2c33' : '#c9b3f0'; ctx.fill();
        rr(ctx, x + 54 * k, y + 6 * k, 18 * k, 18 * k, 4 * k); ctx.fillStyle = neon ? '#58c26b' : '#7ee0c3'; ctx.fill();
      }
      // wejście (drzwi na dole po lewej)
      ctx.fillStyle = neon ? '#58c26b' : '#7ee0c3';
      rr(ctx, -250 * k, 264 * k, 90 * k, 14 * k, 6 * k); ctx.fill();
      ctx.font = F(p.font, 22 * k, 700); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = neon ? '#ffffff' : '#3a1d4f'; ctx.fillText('WEJŚCIE', -148 * k, 266 * k);
    },
    at(pl, f) {
      let d = f * pl.len;
      for (let i = 0; i < pl.segs.length; i++) {
        if (d <= pl.segs[i] || i === pl.segs.length - 1) {
          const a = pl.rt[i], b = pl.rt[i + 1], u = pl.segs[i] ? clamp(d / pl.segs[i], 0, 1) : 0;
          return { x: lerp(a[0], b[0], u), y: lerp(a[1], b[1], u), ang: Math.atan2(b[1] - a[1], b[0] - a[0]), i, u };
        }
        d -= pl.segs[i];
      }
      const l = pl.rt[pl.rt.length - 1]; return { x: l[0], y: l[1], ang: 0, i: pl.segs.length - 1, u: 1 };
    },
    draw(ctx, p, lt, dur, env) {
      const neon = SKIN === 'neon', goss = SKIN === 'gossip', seed = hash(env.id || 'map');
      const pl = this.plan(p), S = pl.S, out = outro(lt, dur);
      const dark = neon ? '#0b0b10' : goss ? GD : shade(p.frame, -0.4);
      const t0 = p.routeAt, t1 = p.routeAt + p.routeDur;
      const f = E.inOut(P(lt, t0, t1));
      const arrived = lt >= t1;
      const [jx, jy] = jellyIn(lt, 0);
      const [px, py] = press(lt, t1, 0.4);
      ctx.save(); ctx.scale(jx * out * px, jy * out * py);
      const shapePath = (o = 0) => { if (p.shape === 'circle') { ctx.beginPath(); ctx.arc(0, o, S / 2, 0, Math.PI * 2); } else rr(ctx, -S / 2, -S / 2 + o, S, S, neon ? 34 : 70); };
      // cień + ramka
      shapePath(neon ? 14 : 18); ctx.fillStyle = neon ? 'rgba(0,0,0,0.55)' : goss ? GSH : 'rgba(70,20,90,0.25)'; ctx.fill();
      ctx.save(); shapePath(); ctx.clip();
      if (p.place === 'shop') this.shopFloor(ctx, p, S, neon, goss);
      else {
      // teren
      ctx.fillStyle = neon ? '#2a2c33' : p.ground; ctx.fillRect(-S / 2, -S / 2, S, S);
      // woda w rogu
      ctx.beginPath(); ctx.ellipse(-S / 2 + 30, S / 2 - 20, S * 0.32, S * 0.2, -0.4, 0, Math.PI * 2); ctx.fillStyle = neon ? '#1d4f73' : p.water; ctx.fill();
      // kwartały
      const R = pl.R, cols = neon ? ['#3b3d46', '#35373f', '#41434c'] : [p.block1, p.block2, p.block3];
      for (let i = 0; i < pl.n; i++) for (let j = 0; j < pl.n; j++) {
        const x0 = pl.xs[i] + 16, x1 = pl.xs[i + 1] - 16, y0 = pl.ys[j] + 16, y1 = pl.ys[j + 1] - 16;
        if (x1 - x0 < 20 || y1 - y0 < 20) continue;
        const k = R();
        if (k < 0.18 && !neon) { // park z drzewkami
          rr(ctx, x0, y0, x1 - x0, y1 - y0, 18); ctx.fillStyle = '#9fe3b8'; ctx.fill();
          for (let q = 0; q < 3; q++) { ctx.beginPath(); ctx.arc(x0 + (x1 - x0) * (0.25 + q * 0.25), y0 + (y1 - y0) * (0.35 + (q % 2) * 0.3), 13, 0, Math.PI * 2); ctx.fillStyle = '#4cc77a'; ctx.fill(); }
          continue;
        }
        rr(ctx, x0, y0, x1 - x0, y1 - y0, neon ? 4 : 18); ctx.fillStyle = cols[Math.floor(R() * 3)]; ctx.fill();
        if (!neon) { rr(ctx, x0 + 8, y0 + 6, x1 - x0 - 16, 10, 5); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill(); }
      }
      // ulice
      ctx.lineCap = 'round'; ctx.strokeStyle = neon ? '#6b6d78' : p.road; ctx.lineWidth = neon ? 14 : 22;
      for (let i = 1; i < pl.n; i++) { ctx.beginPath(); ctx.moveTo(pl.xs[i], -S); ctx.lineTo(pl.xs[i], S); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-S, pl.ys[i]); ctx.lineTo(S, pl.ys[i]); ctx.stroke(); }
      if (neon) { ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2; ctx.setLineDash([10, 12]); for (let i = 1; i < pl.n; i++) { ctx.beginPath(); ctx.moveTo(pl.xs[i], -S); ctx.lineTo(pl.xs[i], S); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-S, pl.ys[i]); ctx.lineTo(S, pl.ys[i]); ctx.stroke(); } ctx.setLineDash([]); }
      }
      // trasa: cała (przezroczysta) + przebyta
      const drawRoute = (frac, col, w, alpha) => {
        ctx.save(); ctx.globalAlpha *= alpha; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(pl.rt[0][0], pl.rt[0][1]);
        const e = this.at(pl, frac);
        for (let i = 1; i <= e.i; i++) ctx.lineTo(pl.rt[i][0], pl.rt[i][1]);
        ctx.lineTo(e.x, e.y); ctx.stroke(); ctx.restore();
      };
      const rc = neon ? '#b44cff' : p.route;
      if (lt >= t0 - 0.3) {
        ctx.save(); ctx.setLineDash([2, 22]); drawRoute(1, neon ? '#e3c4ff' : '#ffffff', 10, P(lt, t0 - 0.3, t0) * (arrived ? 0 : 1)); ctx.restore();
        if (neon) { ctx.save(); ctx.shadowColor = rc; ctx.shadowBlur = 18; drawRoute(f, rc, 14, 1); ctx.restore(); }
        else { drawRoute(f, '#ffffff', 26, 1); drawRoute(f, rc, 16, 1); }
      }
      ctx.restore();
      // obramowanie
      shapePath(); ctx.lineWidth = neon ? 10 : 16;
      if (neon) { ctx.strokeStyle = '#0b0b10'; ctx.stroke(); shapePath(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.stroke(); }
      else if (goss) { ctx.strokeStyle = '#ffffff'; ctx.stroke(); }
      else { ctx.strokeStyle = p.frame; ctx.stroke(); shapePath(); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.stroke(); }
      if (neon && p.shape !== 'circle') {
        // pasek HP / pancerza jak pod radarem w grze
        rr(ctx, -S / 2, S / 2 + 14, S * 0.5 - 6, 16, 4); ctx.fillStyle = '#0b0b10'; ctx.fill(); rr(ctx, -S / 2 + 3, S / 2 + 17, S * 0.5 - 12, 10, 3); ctx.fillStyle = '#58c26b'; ctx.fill();
        rr(ctx, 6, S / 2 + 14, S * 0.5 - 6, 16, 4); ctx.fillStyle = '#0b0b10'; ctx.fill(); rr(ctx, 9, S / 2 + 17, S * 0.5 - 12, 10, 3); ctx.fillStyle = '#4aa3df'; ctx.fill();
      }
      // cel (pinezka)
      const end = pl.rt[pl.rt.length - 1];
      const bounce = arrived ? Math.abs(Math.sin((lt - t1) * 7)) * 26 * Math.exp(-(lt - t1) * 2.5) : Math.abs(Math.sin(lt * 3)) * 8;
      if (neon) {
        // żółty blip z pulsującymi kręgami
        for (let k = 0; k < 2; k++) { const ph = ((lt * 0.9 + k * 0.5) % 1); ctx.beginPath(); ctx.arc(end[0], end[1], 18 + ph * 46, 0, Math.PI * 2); ctx.lineWidth = 4; ctx.strokeStyle = `rgba(255,214,64,${1 - ph})`; ctx.stroke(); }
        ctx.beginPath(); ctx.arc(end[0], end[1], 20, 0, Math.PI * 2); ctx.fillStyle = '#ffd640'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#0b0b10'; ctx.stroke();
      } else {
        ctx.save(); ctx.translate(end[0], end[1] - bounce);
        ctx.beginPath(); ctx.ellipse(0, bounce + 4, 22, 8, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-44, -46, -38, -96, 0, -96); ctx.bezierCurveTo(38, -96, 44, -46, 0, 0); ctx.closePath();
        ctx.fillStyle = goss ? '#e2367f' : p.pin; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = '#ffffff'; ctx.stroke();
        icon(ctx, 'heart', 0, -60, 34, '#ffffff');
        ctx.restore();
      }
      // gracz (strzałka)
      const me = this.at(pl, f);
      const ang = lt < t0 ? me.ang : me.ang;
      ctx.save(); ctx.translate(me.x, me.y); ctx.rotate(ang + Math.PI / 2);
      if (!arrived) { const ph = (lt * 1.4) % 1; ctx.beginPath(); ctx.arc(0, 0, 16 + ph * 26, 0, Math.PI * 2); ctx.lineWidth = 3; ctx.strokeStyle = neon ? `rgba(255,255,255,${1 - ph})` : `rgba(255,63,147,${1 - ph})`; ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(20, 20); ctx.lineTo(0, 10); ctx.lineTo(-20, 20); ctx.closePath();
      ctx.lineJoin = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = neon ? '#0b0b10' : dark; ctx.stroke(); ctx.fillStyle = neon ? '#ffffff' : goss ? '#ffffff' : '#ffffff'; ctx.fill();
      ctx.restore();
      ctx.restore();
      // etykieta celu
      if (p.dest) {
        const [lx, ly] = jellyIn(lt, arrived ? t1 + 0.05 : 0.35);
        const big = arrived ? 1.25 : 1;
        ctx.save(); ctx.translate(end[0], end[1] - (neon ? 70 : 150) - bounce); ctx.scale(lx * out * big * 0.9, ly * out * big * 0.9); ctx.rotate(-0.05);
        ctx.font = F(p.font, 64); const tw = ctx.measureText(p.dest).width + 64;
        jelly(ctx, -tw / 2, -42, tw, 84, 42, neon ? '#ffe680' : mix(p.pin, '#ffffff', 0.3), neon ? '#ffb400' : p.pin, '#ffffff');
        stickerText(ctx, p.dest, 0, 4, 64, p.font, neon ? '#12001f' : '#ffffff', neon ? '#ffd640' : shade(p.pin, -0.45), neon ? 0 : 12);
        ctx.restore();
      }
      // etykieta startu
      if (p.start) {
        const st = pl.rt[0], a = 1 - P(lt, t0 + 0.2, t0 + 0.6);
        if (a > 0) {
          const [sx, sy] = jellyIn(lt, 0.3);
          ctx.save(); ctx.globalAlpha *= a; ctx.translate(st[0], st[1] + 62); ctx.scale(sx * out * 0.8, sy * out * 0.8);
          stickerText(ctx, p.start, 0, 0, 56, p.font, '#ffffff', neon ? '#b44cff' : dark, 12);
          ctx.restore();
        }
      }
      // tytuł
      if (p.title) {
        const [tx, ty] = jellyIn(lt, 0.15);
        ctx.save(); ctx.translate(0, -S / 2 - 70); ctx.rotate(-0.03); ctx.scale(tx * out, ty * out);
        stickerText(ctx, p.title, 0, 0, 72, p.font, '#ffffff', neon ? '#b44cff' : goss ? GD : shade(p.frame, -0.4), 16, 'center', neon || goss ? null : shade(p.frame, -0.55));
        ctx.restore();
      }
      if (p.confetti) burst(ctx, lt, t1, end[0], end[1] - 60, seed, 18, 300);
    },
  };

  /* ---------- 15. PARAGON / KONTO BANKOWE ---------- */
  function parseItems(txt) {
    return String(txt || '').split('\n').map(l => l.trim()).filter(Boolean).slice(0, 12).map(l => {
      const m = l.split(/\s*[;|]\s*|\s+[-–]\s+(?=[\d,. ]+$)/);
      const name = (m.length > 1 ? m.slice(0, -1).join(' ') : l).trim();
      const pr = m.length > 1 ? parsePrice(m[m.length - 1]) : null;
      return { name, pr, raw: m.length > 1 ? m[m.length - 1] : '' };
    });
  }
  TPL.receipt = {
    label: 'Paragon / konto',
    desc: 'Paragon z produktami (Squishy) albo konto bankowe (GTA)',
    dur: 6,
    defaults: {
      title: 'SQUISHY SHOP', items: 'Squishy kotek; 24,99\nSquishy truskawka; 19,99\nMega squishy jednorożec; 49,99',
      currency: 'zł', showTotal: true, totalLabel: 'RAZEM', footer: 'DZIĘKUJEMY! ♥', stamp: 'ZAPŁACONO',
      date: '08.12.2026', balance: '1500,00', startAt: 0.4, lineDelay: 0.45,
      paper: '#ffffff', accent: '#ff3f93', ink: '#3a1d4f', font: 'Baloo 2', confetti: true, skin: 'squishy',
    },
    fields: [
      SKIN_OPT,
      { k: 'title', l: 'Nazwa sklepu / banku', t: 'text' },
      { k: 'items', l: 'Produkty – każdy w nowej linii: nazwa; cena', t: 'textarea' },
      { k: 'currency', l: 'Waluta', t: 'text' },
      { k: 'showTotal', l: 'Suma na dole', t: 'bool' },
      { k: 'totalLabel', l: 'Napis przy sumie', t: 'text' },
      { k: 'footer', l: 'Stopka (puste = brak)', t: 'text' },
      { k: 'stamp', l: 'Pieczątka / potwierdzenie (puste = brak)', t: 'text' },
      { k: 'date', l: 'Data', t: 'text' },
      { k: 'balance', l: 'Saldo konta na start (styl GTA)', t: 'text' },
      { k: 'startAt', l: 'Start (s)', t: 'num', min: 0, max: 10, step: 0.05 },
      { k: 'lineDelay', l: 'Odstęp między produktami (s)', t: 'num', min: 0.1, max: 3, step: 0.05 },
      { k: 'paper', l: 'Papier / tło', t: 'color' },
      { k: 'accent', l: 'Akcent', t: 'color' },
      { k: 'ink', l: 'Tekst', t: 'color' },
      { k: 'font', l: 'Czcionka', t: 'select', o: FONT_OPTS },
      { k: 'confetti', l: 'Konfetti na koniec', t: 'bool' },
    ],
    natural(p) { return Math.ceil((p.startAt + Math.max(1, parseItems(p.items).length) * p.lineDelay + 2.8) * 10) / 10; },
    sum(items) { let s = 0, dec = 2; items.forEach(i => { if (i.pr) { s += i.pr.v; dec = Math.max(dec, i.pr.dec); } }); return { s, dec }; },
    geo(p) {
      const items = parseItems(p.items), n = Math.max(1, items.length);
      if (p.skin === 'neon') { const H = 330 + n * 112 + 140; return { items, n, W: 760, H }; }
      const W = 640, head = 190, row = 74, tot = p.showTotal ? 120 : 0, foot = p.footer ? 80 : 0, bar = 120;
      return { items, n, W, head, row, tot, foot, bar, H: head + n * row + tot + foot + bar + 40 };
    },
    box(p) { const g = this.geo(p); return { w: g.W + 160, h: g.H + 140, oy: 0 }; },
    draw(ctx, p, lt, dur, env) { if (SKIN === 'neon') return this.bank(ctx, p, lt, dur, env); return this.paper(ctx, p, lt, dur, env); },
    paper(ctx, p, lt, dur, env) {
      const g = this.geo(p), seed = hash(env.id || 'rcpt'), out = outro(lt, dur), goss = SKIN === 'gossip';
      const dark = goss ? '#111111' : shade(p.accent, -0.4);
      const top = -g.H / 2, W = g.W, x0 = -W / 2;
      const tLine = i => p.startAt + 0.35 + i * p.lineDelay;
      const tTot = tLine(g.n) + 0.1, tEnd = tTot + 0.6;
      // ile papieru wysunięte (podąża za kolejnymi liniami)
      const yOf = i => g.head + i * g.row;
      const want = lt < p.startAt ? 0 : lt < tLine(0) ? g.head * P(lt, p.startAt, tLine(0)) :
        lt < tTot ? yOf(Math.min(g.n, (lt - tLine(0)) / p.lineDelay + 1)) : yOf(g.n) + (g.H - yOf(g.n)) * E.outCubic(P(lt, tTot, tEnd));
      const vis = Math.min(g.H, want);
      const [jx, jy] = jellyIn(lt, 0);
      ctx.save(); ctx.scale(jx * out, jy * out);
      // drukarka (szczelina)
      const sw = W + 90;
      jelly(ctx, -sw / 2, top - 70, sw, 84, 42, mix(p.accent, '#ffffff', 0.3), p.accent);
      ctx.save(); ctx.rotate(Math.sin(lt * 1.7) * 0.012);
      // papier
      if (vis > 2) {
        ctx.save();
        ctx.beginPath(); ctx.rect(x0 - 40, top, W + 80, vis + 30); ctx.clip();
        const zig = (yb, off) => { ctx.beginPath(); ctx.moveTo(x0 + off, top); ctx.lineTo(x0 + W + off, top); ctx.lineTo(x0 + W + off, yb); const z = 16; for (let x = x0 + W; x >= x0; x -= z) ctx.lineTo(x + off, yb + ((Math.round((x - x0) / z)) % 2 ? 14 : 0)); ctx.closePath(); };
        zig(top + vis, 0); ctx.fillStyle = goss ? GSH : 'rgba(70,20,90,0.18)'; ctx.save(); ctx.translate(0, 14); ctx.fill(); ctx.restore();
        zig(top + vis, 0); ctx.fillStyle = p.paper; ctx.fill();
        if (goss) { ctx.lineWidth = 3; ctx.strokeStyle = '#f2c4d9'; ctx.stroke(); }
        // treść
        ctx.save(); zig(top + vis, 0); ctx.clip();
        ctx.textBaseline = 'middle';
        ctx.fillStyle = p.ink; ctx.textAlign = 'center';
        stickerText(ctx, p.title, 0, top + 62, Math.min(70, (W - 60) / Math.max(4, p.title.length) * 1.7), p.font, p.accent, '#ffffff', 12);
        ctx.font = F(p.font, 30, 600); ctx.fillStyle = mix(p.ink, '#ffffff', 0.4); ctx.textAlign = 'center';
        ctx.fillText(p.date ? 'PARAGON · ' + p.date : 'PARAGON', 0, top + 120);
        ctx.save(); ctx.setLineDash([10, 10]); ctx.lineWidth = 3; ctx.strokeStyle = mix(p.ink, '#ffffff', 0.6);
        ctx.beginPath(); ctx.moveTo(x0 + 30, top + 156); ctx.lineTo(x0 + W - 30, top + 156); ctx.stroke(); ctx.restore();
        g.items.forEach((it, i) => {
          const y = top + yOf(i) + g.row / 2 + 4, a = P(lt, tLine(i), tLine(i) + 0.2);
          if (a <= 0) return;
          ctx.save(); ctx.globalAlpha *= a; ctx.translate((1 - E.outCubic(a)) * -30, 0);
          ctx.font = F(p.font, 36, 600); ctx.textAlign = 'left'; ctx.fillStyle = p.ink;
          let name = it.name; const maxN = W - 260;
          while (ctx.measureText(name).width > maxN && name.length > 3) name = name.slice(0, -2) + '…';
          ctx.fillText(name, x0 + 36, y);
          const pt = it.pr ? fmtPrice(it.pr.v, it.pr.dec) + ' ' + p.currency : it.raw;
          ctx.font = F(p.font, 38); ctx.textAlign = 'right'; ctx.fillStyle = p.ink; ctx.fillText(pt, x0 + W - 36, y);
          // kropki prowadzące
          const nw = ctx.measureText(pt).width; ctx.font = F(p.font, 36, 600); const lw = ctx.measureText(name).width;
          ctx.fillStyle = mix(p.ink, '#ffffff', 0.65);
          for (let x = x0 + 36 + lw + 14; x < x0 + W - 36 - nw - 14; x += 14) { ctx.beginPath(); ctx.arc(x, y + 10, 2.2, 0, Math.PI * 2); ctx.fill(); }
          ctx.restore();
        });
        let y = top + yOf(g.n);
        if (p.showTotal) {
          const sm = this.sum(g.items), a = P(lt, tTot, tTot + 0.2);
          if (a > 0) {
            ctx.save(); ctx.globalAlpha *= a;
            ctx.lineWidth = 5; ctx.strokeStyle = p.ink; ctx.beginPath(); ctx.moveTo(x0 + 30, y + 12); ctx.lineTo(x0 + W - 30, y + 12); ctx.stroke();
            const v = sm.s * E.outCubic(P(lt, tTot, tTot + 0.8));
            ctx.font = F(p.font, 50); ctx.textAlign = 'left'; ctx.fillStyle = p.ink; ctx.fillText(p.totalLabel, x0 + 36, y + 66);
            const bump = lt > tTot + 0.8 ? 1 + 0.2 * Math.exp(-(lt - tTot - 0.8) * 7) : 1;
            ctx.save(); ctx.translate(x0 + W - 36, y + 66); ctx.scale(bump, bump);
            ctx.textAlign = 'right'; ctx.font = F(p.font, 56); ctx.fillStyle = p.accent; ctx.fillText(fmtPrice(v, sm.dec) + ' ' + p.currency, 0, 0);
            ctx.restore(); ctx.restore();
          }
          y += g.tot;
        }
        if (p.footer) { ctx.font = F(p.font, 40); ctx.textAlign = 'center'; ctx.fillStyle = p.accent; ctx.fillText(p.footer, 0, y + 40); y += g.foot; }
        // kod kreskowy
        const R = rng(seed); let bx = -170;
        ctx.fillStyle = p.ink;
        while (bx < 170) { const w = 3 + Math.floor(R() * 3) * 3; ctx.fillRect(bx, y + 14, w, 70); bx += w + 4 + Math.floor(R() * 3) * 3; }
        ctx.restore();
        ctx.restore();
      }
      ctx.restore();
      // szczelina – ciemny pasek na wierzchu (papier wychodzi spod niej)
      rr(ctx, -W / 2 - 16, top - 20, W + 32, 22, 11); ctx.fillStyle = dark; ctx.fill();
      // pieczątka
      if (p.stamp && lt >= tEnd) {
        const k = lt - tEnd, s = k < 0.18 ? 2.2 - 1.2 * (k / 0.18) : 1 + 0.06 * Math.exp(-(k - 0.18) * 8) * Math.cos((k - 0.18) * 30);
        ctx.save(); ctx.translate(W * 0.2, top + g.H - 95); ctx.rotate(-0.2); ctx.scale(s * 0.85, s * 0.85);
        ctx.globalAlpha *= Math.min(1, k / 0.12) * 0.92;
        ctx.font = F(p.font, 74); const tw = ctx.measureText(p.stamp).width + 60;
        rr(ctx, -tw / 2, -56, tw, 112, 20); ctx.lineWidth = 9; ctx.strokeStyle = goss ? '#e2367f' : '#ff3b6b'; ctx.stroke();
        rr(ctx, -tw / 2 + 12, -44, tw - 24, 88, 12); ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = goss ? '#e2367f' : '#ff3b6b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.stamp, 0, 6);
        ctx.restore();
      }
      ctx.restore();
      if (p.confetti) burst(ctx, lt, tEnd, 0, top + g.H * 0.4, seed + 1, 20, 360);
      if (lt > 0.5) for (let i = 0; i < 4; i++) {
        const R2 = rng(seed + i * 31); const ph = (lt * 1.2 + R2()) % 1;
        sparkle(ctx, (R2() - 0.5) * (W + 120), top + R2() * vis, 14 + R2() * 12, Math.sin(ph * Math.PI) * out);
      }
    },
    bank(ctx, p, lt, dur, env) {
      const g = this.geo(p), seed = hash(env.id || 'bank'), out = outro(lt, dur);
      const W = g.W, H = g.H, x0 = -W / 2, y0 = -H / 2;
      const tLine = i => p.startAt + 0.6 + i * p.lineDelay;
      const tEnd = tLine(g.n) + 0.3;
      const bal0 = parsePrice(p.balance) || { v: 1500, dec: 2 };
      const [jx, jy] = jellyIn(lt, 0);
      ctx.save(); ctx.scale(jx * out, jy * out);
      // panel
      rr(ctx, x0 + 10, y0 + 16, W, H, 40); ctx.fillStyle = '#05040a'; ctx.fill();
      ctx.save(); ctx.shadowColor = p.accent; ctx.shadowBlur = 50;
      rr(ctx, x0, y0, W, H, 40); const bg = ctx.createLinearGradient(0, y0, 0, y0 + H); bg.addColorStop(0, '#1d1033'); bg.addColorStop(1, '#0d0718'); ctx.fillStyle = bg; ctx.fill(); ctx.restore();
      rr(ctx, x0, y0, W, H, 40); const bgr = ctx.createLinearGradient(x0, 0, x0 + W, 0); bgr.addColorStop(0, p.accent); bgr.addColorStop(1, '#ff8a3d'); ctx.lineWidth = 8; ctx.strokeStyle = bgr; ctx.stroke();
      // nagłówek: logo banku
      ctx.save(); ctx.beginPath(); ctx.arc(x0 + 70, y0 + 70, 30, 0, Math.PI * 2); ctx.fillStyle = p.accent; ctx.shadowColor = p.accent; ctx.shadowBlur = 20; ctx.fill(); ctx.restore();
      stickerText(ctx, '$', x0 + 70, y0 + 72, 44, 'Anton', '#ffffff', p.accent, 0);
      ctx.save(); ctx.font = F(p.font, 46); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffffff'; ctx.fillText(p.title, x0 + 120, y0 + 72); ctx.restore();
      ctx.font = '400 34px VT323, monospace'; ctx.textAlign = 'right'; ctx.fillStyle = '#9d8cc0'; ctx.fillText('•••• 4417', x0 + W - 40, y0 + 72);
      // saldo
      let spent = 0; g.items.forEach((it, i) => { if (it.pr) spent += it.pr.v * E.outCubic(P(lt, tLine(i), tLine(i) + 0.35)); });
      const bal = bal0.v - spent;
      ctx.font = F(p.font, 30, 400); ctx.textAlign = 'left'; ctx.fillStyle = '#9d8cc0'; ctx.fillText('SALDO', x0 + 50, y0 + 150);
      const flash = g.items.some((it, i) => lt > tLine(i) && lt < tLine(i) + 0.25);
      ctx.save(); ctx.translate(x0 + 50, y0 + 215); ctx.transform(1, 0, -0.1, 1, 0, 0);
      ctx.font = F(p.font, 96); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.shadowColor = flash ? '#ff3b6b' : '#25d9e8'; ctx.shadowBlur = 24; ctx.fillStyle = flash ? '#ff7a9a' : '#ffffff';
      ctx.fillText(fmtPrice(Math.max(0, bal), bal0.dec) + ' ' + p.currency, 0, 0); ctx.restore();
      // linia
      ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(x0 + 40, y0 + 290, W - 80, 2);
      // transakcje
      g.items.forEach((it, i) => {
        const a = P(lt, tLine(i), tLine(i) + 0.3); if (a <= 0) return;
        const y = y0 + 330 + i * 112 + 46;
        ctx.save(); ctx.globalAlpha *= a; ctx.translate((1 - E.outCubic(a)) * 160, 0);
        rr(ctx, x0 + 30, y - 46, W - 60, 92, 22); ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill();
        ctx.beginPath(); ctx.arc(x0 + 82, y, 30, 0, Math.PI * 2); ctx.fillStyle = ['#ff3d9a', '#25d9e8', '#ffd640', '#b44cff', '#58c26b'][i % 5]; ctx.fill();
        ctx.font = F(p.font, 34); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#12001f'; ctx.fillText((it.name[0] || '?').toUpperCase(), x0 + 82, y + 2);
        let name = it.name; ctx.font = F(p.font, 36, 400); while (ctx.measureText(name).width > W - 420 && name.length > 3) name = name.slice(0, -2) + '…';
        ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff'; ctx.fillText(name, x0 + 132, y - 12);
        ctx.font = '400 30px VT323, monospace'; ctx.fillStyle = '#9d8cc0'; ctx.fillText(p.date || 'płatność kartą', x0 + 132, y + 24);
        const pt = it.pr ? '−' + fmtPrice(it.pr.v, it.pr.dec) + ' ' + p.currency : it.raw;
        ctx.font = F(p.font, 40); ctx.textAlign = 'right'; ctx.fillStyle = '#ff5c86'; ctx.fillText(pt, x0 + W - 56, y + 2);
        ctx.restore();
      });
      // potwierdzenie
      if (p.stamp && lt >= tEnd) {
        const [sx, sy] = jellyIn(lt, tEnd);
        ctx.save(); ctx.translate(0, y0 + H - 70); ctx.scale(sx, sy);
        ctx.font = F(p.font, 40); const tw = ctx.measureText('✓ ' + p.stamp).width + 70;
        ctx.save(); ctx.shadowColor = '#25d9e8'; ctx.shadowBlur = 24; rr(ctx, -tw / 2, -36, tw, 72, 36); ctx.fillStyle = '#25d9e8'; ctx.fill(); ctx.restore();
        ctx.fillStyle = '#12001f'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('✓ ' + p.stamp, 0, 3);
        ctx.restore();
      }
      // skanlinie
      ctx.save(); rr(ctx, x0, y0, W, H, 40); ctx.clip(); ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = y0; y < y0 + H; y += 6) ctx.fillRect(x0, y, W, 2); ctx.restore();
      ctx.restore();
      if (p.confetti) burst(ctx, lt, tEnd, 0, y0 + H - 70, seed, 16, 320, ['cash', 'star', 'dot']);
    },
  };

  /* ---------- 16. TŁUMACZ ---------- */
  TPL.translate = {
    label: 'Tłumacz',
    desc: 'Oryginał ze screena → skaner → tłumaczenie',
    dur: 6,
    defaults: {
      img: '', original: 'OMG I can\'t believe they finally broke up 😭 who saw this coming??',
      translated: 'OMG nie wierzę, że w końcu się rozstali 😭 kto się tego spodziewał??',
      from: 'EN', to: 'PL', source: '@influencerka', tag: 'TŁUMACZENIE', keepImage: false,
      transAt: 1.8, scanDur: 1.0, accent: '#ff2e93', card: '#ffffff', ink: '#111111', font: 'Bebas Neue', bodyFont: 'Nunito',
      confetti: true, skin: 'gossip',
    },
    fields: [
      SKIN_OPT,
      { k: 'img', l: 'Screenshot (opcjonalnie)', t: 'image' },
      { k: 'original', l: 'Tekst oryginalny', t: 'textarea' },
      { k: 'translated', l: 'Tłumaczenie', t: 'textarea' },
      { k: 'from', l: 'Język oryginału (np. EN, KR, ES)', t: 'text' },
      { k: 'to', l: 'Język tłumaczenia', t: 'text' },
      { k: 'source', l: 'Autor / źródło (puste = brak)', t: 'text' },
      { k: 'tag', l: 'Etykieta', t: 'text' },
      { k: 'keepImage', l: 'Screen zostaje (tłumaczenie pod nim)', t: 'bool' },
      { k: 'transAt', l: 'Start tłumaczenia (s)', t: 'num', min: 0.3, max: 20, step: 0.05 },
      { k: 'scanDur', l: 'Czas skanowania (s)', t: 'num', min: 0.2, max: 5, step: 0.05 },
      { k: 'accent', l: 'Akcent', t: 'color' },
      { k: 'card', l: 'Tło karty', t: 'color' },
      { k: 'ink', l: 'Kolor tekstu', t: 'color' },
      { k: 'font', l: 'Czcionka nagłówka', t: 'select', o: FONT_OPTS },
      { k: 'bodyFont', l: 'Czcionka tekstu', t: 'select', o: FONT_OPTS },
      { k: 'confetti', l: 'Iskierki po tłumaczeniu', t: 'bool' },
    ],
    natural(p) { return Math.ceil((p.transAt + p.scanDur + Math.max(2.2, String(p.translated || '').length / 22)) * 10) / 10; },
    fitText(txt, maxW, maxH, font, maxSize) {
      let size = maxSize, lines = [];
      for (; size > 18; size -= 2) { mctx.font = F(font, size, 700); lines = wrap(mctx, txt, maxW); if (lines.length * size * 1.25 <= maxH) break; }
      return { size, lines };
    },
    layout(p) {
      const W = 1000, pad = 50, head = 110, src = p.source ? 56 : 0;
      const tw = W - pad * 2;
      const im = getImg(p.img);
      let ih = 0, iw = tw;
      if (im) { ih = tw * im.naturalHeight / im.naturalWidth; if (ih > 640) { ih = 640; iw = ih * im.naturalWidth / im.naturalHeight; } }
      const o = this.fitText(p.original || '', tw, 420, p.bodyFont, 54), t = this.fitText(p.translated || '', tw, 460, p.bodyFont, 54);
      const oh = im && !p.original ? ih : Math.max(im ? ih + (p.original ? o.lines.length * o.size * 1.25 + 24 : 0) : o.lines.length * o.size * 1.25, 80);
      const th = t.lines.length * t.size * 1.25 + (im && p.keepImage ? ih + 24 : 0);
      const bodyH = Math.max(oh, th, 120);
      return { W, pad, head, src, tw, im, iw, ih, o, t, bodyH, H: head + src + bodyH + pad * 1.4 };
    },
    box(p) { const L = this.layout(p); return { w: L.W + 60, h: L.H + 120, oy: 20 }; },
    draw(ctx, p, lt, dur, env) {
      const L = this.layout(p), seed = hash(env.id || 'tr'), out = outro(lt, dur);
      const neon = SKIN === 'neon', goss = SKIN === 'gossip';
      const dark = goss ? '#111111' : neon ? '#12001f' : shade(p.accent, -0.45);
      const x0 = -L.W / 2, y0 = -L.H / 2, R = neon ? 24 : 40;
      const t0 = p.transAt, t1 = p.transAt + p.scanDur;
      const prog = E.inOut(P(lt, t0, t1));
      const [jx, jy] = jellyIn(lt, 0);
      const [px, py] = press(lt, t1, 0.4);
      ctx.save(); ctx.scale(jx * out * px, jy * out * py);
      // karta
      if (goss) { ctx.save(); ctx.shadowColor = GSH; ctx.shadowBlur = 50; ctx.shadowOffsetY = 18; rr(ctx, x0, y0, L.W, L.H, R); ctx.fillStyle = p.card; ctx.fill(); ctx.restore(); }
      else { rr(ctx, x0, y0 + 18, L.W, L.H, R); ctx.fillStyle = neon ? '#05040a' : 'rgba(70,20,90,0.22)'; ctx.fill(); }
      ctx.save(); if (neon) { ctx.shadowColor = p.accent; ctx.shadowBlur = 50; }
      rr(ctx, x0, y0, L.W, L.H, R); ctx.fillStyle = neon ? '#160c26' : p.card; ctx.fill(); ctx.restore();
      ctx.lineWidth = goss ? 4 : 10; ctx.strokeStyle = goss ? mix(p.accent, '#ffffff', 0.55) : neon ? p.accent : mix(p.accent, '#ffffff', 0.5); rr(ctx, x0, y0, L.W, L.H, R); ctx.stroke();
      // nagłówek: etykieta + języki
      const hy = y0 + L.head / 2 + 6;
      ctx.font = F(p.font, 52); const tgw = ctx.measureText(p.tag).width + 60;
      ctx.save(); ctx.translate(x0 + L.pad, hy); ctx.rotate(-0.03);
      jelly(ctx, 0, -36, tgw, 72, 36, mix(p.accent, '#ffffff', 0.25), p.accent, '#ffffff');
      stickerText(ctx, p.tag, tgw / 2, 3, 52, p.font, '#ffffff', dark, 10);
      ctx.restore();
      // EN → PL
      const lx = x0 + L.W - L.pad, flipT = P(lt, t0, t0 + 0.35), done = lt >= t1;
      const chip = (txt, cx, on, sc) => {
        ctx.save(); ctx.translate(cx, hy); ctx.scale(sc, sc);
        ctx.font = F(p.font, 44); const w = Math.max(84, ctx.measureText(txt).width + 44);
        rr(ctx, -w / 2, -32, w, 64, 32); ctx.fillStyle = on ? p.accent : (neon ? '#2a1d40' : mix(p.ink, '#ffffff', 0.88)); ctx.fill();
        ctx.lineWidth = 5; ctx.strokeStyle = on ? dark : (neon ? '#3a2a55' : mix(p.ink, '#ffffff', 0.75)); ctx.stroke();
        ctx.fillStyle = on ? '#ffffff' : (neon ? '#9d8cc0' : mix(p.ink, '#ffffff', 0.35)); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 0, 3);
        ctx.restore(); return w;
      };
      const popTo = done ? 1 + 0.25 * Math.exp(-(lt - t1) * 7) : 1;
      chip(p.to, lx - 50, lt >= t0 + 0.3, popTo);
      // strzałka
      ctx.save(); ctx.translate(lx - 140, hy); const ar = lt >= t0 && lt < t1 ? Math.sin((lt - t0) * 14) * 6 : 0;
      ctx.translate(ar, 0); ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(14, 0); ctx.moveTo(4, -12); ctx.lineTo(16, 0); ctx.lineTo(4, 12);
      ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = neon ? '#ffffff' : p.ink; ctx.stroke(); ctx.restore();
      chip(p.from, lx - 230, lt < t0 + 0.3, 1 - 0.1 * flipT);
      // źródło
      let by = y0 + L.head;
      if (p.source) {
        ctx.font = F(p.bodyFont, 36, 800); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = neon ? '#25d9e8' : p.accent;
        ctx.fillText(p.source, x0 + L.pad, by + 20); by += L.src;
      }
      // treść: oryginał (pod skanerem) i tłumaczenie (nad skanerem)
      const bx = x0 + L.pad, bodyTop = by + 10, bodyH = L.bodyH;
      const scanY = bodyTop + (bodyH + 30) * prog - 15;
      const ink = neon ? '#ffffff' : p.ink;
      const drawOriginal = () => {
        let y = bodyTop;
        if (L.im) { const ix = bx + (L.tw - L.iw) / 2; ctx.save(); rr(ctx, ix, y, L.iw, L.ih, 18); ctx.clip(); ctx.drawImage(L.im, ix, y, L.iw, L.ih); ctx.restore(); rr(ctx, ix, y, L.iw, L.ih, 18); ctx.lineWidth = 4; ctx.strokeStyle = neon ? '#3a2a55' : mix(p.ink, '#ffffff', 0.8); ctx.stroke(); y += L.ih + 24; }
        if (p.original && (!L.im || L.ih + 24 + L.o.lines.length * L.o.size * 1.25 <= L.bodyH + 1)) {
          ctx.font = F(p.bodyFont, L.o.size, 700); ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = neon ? '#c9b8e6' : mix(ink, '#ffffff', 0.15);
          L.o.lines.forEach((ln, i) => ctx.fillText(ln, bx, y + i * L.o.size * 1.25));
        }
      };
      const drawTranslated = () => {
        let y = bodyTop;
        if (L.im && !p.keepImage) y += Math.max(0, (L.bodyH - L.t.lines.length * L.t.size * 1.25) / 2);
        if (L.im && p.keepImage) { const ix = bx + (L.tw - L.iw) / 2; ctx.save(); rr(ctx, ix, y, L.iw, L.ih, 18); ctx.clip(); ctx.drawImage(L.im, ix, y, L.iw, L.ih); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(ix, y, L.iw, L.ih); ctx.restore(); y += L.ih + 24; }
        ctx.font = F(p.bodyFont, L.t.size, 800); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        L.t.lines.forEach((ln, i) => {
          const ly = y + i * L.t.size * 1.25, w = ctx.measureText(ln).width;
          // zakreślacz pod tłumaczeniem
          const hl = E.outCubic(P(lt, t1 + 0.1 + i * 0.12, t1 + 0.45 + i * 0.12));
          if (hl > 0) { ctx.fillStyle = neon ? 'rgba(255,61,154,0.35)' : goss ? 'rgba(255,46,147,0.25)' : mix(p.accent, '#ffffff', 0.75); rr(ctx, bx - 6, ly + L.t.size * 0.45, (w + 12) * hl, L.t.size * 0.62, 8); ctx.fill(); }
          ctx.fillStyle = ink; ctx.fillText(ln, bx, ly);
        });
      };
      // oryginał pod linią skanera
      ctx.save(); ctx.beginPath(); ctx.rect(x0, scanY, L.W, L.H); ctx.clip(); drawOriginal(); ctx.restore();
      // tłumaczenie nad linią
      if (prog > 0) { ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, L.W, scanY - y0); ctx.clip(); drawTranslated(); ctx.restore(); }
      // pasek skanera
      if (lt >= t0 && lt < t1 + 0.15) {
        const a = 1 - P(lt, t1, t1 + 0.15);
        ctx.save(); ctx.globalAlpha *= a;
        const g = ctx.createLinearGradient(0, scanY - 60, 0, scanY);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, neon ? 'rgba(37,217,232,0.35)' : 'rgba(255,46,147,0.25)');
        ctx.fillStyle = g; ctx.fillRect(x0 + 12, scanY - 60, L.W - 24, 60);
        ctx.shadowColor = neon ? '#25d9e8' : p.accent; ctx.shadowBlur = 24;
        rr(ctx, x0 + 12, scanY - 4, L.W - 24, 8, 4); ctx.fillStyle = neon ? '#25d9e8' : p.accent; ctx.fill();
        ctx.restore();
        sparkle(ctx, x0 + 40 + ((lt * 900) % (L.W - 80)), scanY, 20, a);
      }
      ctx.restore();
      // potwierdzenie
      if (done) {
        const [sx, sy] = jellyIn(lt, t1 + 0.05);
        ctx.save(); ctx.translate(x0 + L.W - 120, y0 + L.H + 6); ctx.rotate(-0.08); ctx.scale(sx * out, sy * out);
        ctx.font = F(p.font, 46); const w = ctx.measureText('✓ ' + p.to).width + 50;
        jelly(ctx, -w / 2, -34, w, 68, 34, neon ? '#7ff3ff' : '#9ff0c9', neon ? '#25d9e8' : '#3fd48c', '#ffffff');
        stickerText(ctx, '✓ ' + p.to, 0, 3, 46, p.font, '#ffffff', dark, 10);
        ctx.restore();
      }
      if (p.confetti) burst(ctx, lt, t1, 0, y0 + L.H * 0.5, seed, 16, 380, ['heart', 'star', 'dot']);
      if (lt > 0.4) for (let i = 0; i < 4; i++) {
        const R2 = rng(seed + i * 37); const ph = (lt * 1.2 + R2()) % 1;
        sparkle(ctx, (R2() - 0.5) * (L.W + 80), y0 + R2() * L.H, 14 + R2() * 12, Math.sin(ph * Math.PI) * out);
      }
    },
  };

  /* ---------- 17. PRZEJŚCIE TEMATU (styl Plotkar) ---------- */
  TPL.topic = {
    label: 'Przejście tematu',
    desc: 'Mleczne przejście + plansza z tytułem (pełny ekran)',
    dur: 3.4,
    defaults: {
      style: 'news', title: 'PLOTKARY', sub: 'NAJNOWSZE INFORMACJE', watermark: 'NA CZASIE', heart: false, clouds: false,
      bg: '#f29bc4', bg2: '#f6b3d2', accent: '#e2367f', liquid: '#ffffff', titleColor: '#ffffff', titleFont: 'Bebas Neue', subFont: 'Bebas Neue',
      inDur: 0.75, outDur: 0.65, skin: 'gossip',
    },
    fields: [
      { k: 'style', l: 'Rodzaj przejścia', t: 'select', o: [['news', 'Wiadomości – ukośne cięcie'], ['milk', 'Spływające mleko']] },
      { k: 'title', l: 'Tytuł (np. nazwa tematu)', t: 'text' },
      { k: 'sub', l: 'Podtytuł (np. TEMAT DNIA – puste = brak)', t: 'text' },
      { k: 'watermark', l: 'Duży napis w tle (puste = brak)', t: 'text' },
      { k: 'heart', l: 'Papierowe serce zamiast litery „o”', t: 'bool' },
      { k: 'clouds', l: 'Chmurki', t: 'bool' },
      { k: 'inDur', l: 'Wejście – czas (s)', t: 'num', min: 0.2, max: 3, step: 0.05 },
      { k: 'outDur', l: 'Wyjście – czas (s, 0 = bez wyjścia)', t: 'num', min: 0, max: 3, step: 0.05 },
      { k: 'bg', l: 'Tło', t: 'color' },
      { k: 'bg2', l: 'Tło (jaśniejsze)', t: 'color' },
      { k: 'accent', l: 'Akcent (pas przejścia)', t: 'color' },
      { k: 'liquid', l: 'Kolor „mleka”', t: 'color' },
      { k: 'titleColor', l: 'Kolor tytułu', t: 'color' },
      { k: 'titleFont', l: 'Czcionka tytułu', t: 'select', o: FONT_OPTS },
      { k: 'subFont', l: 'Czcionka podtytułu', t: 'select', o: FONT_OPTS },
    ],
    box(p) { return { w: 1920, h: 1080 }; },
    // brzeg "spływającego mleka": fala + krople
    edge(x, base, seed, amp) {
      const R = rng(seed);
      let y = base + Math.sin(x * 0.006 + R() * 6) * 14 * amp + Math.sin(x * 0.017 + R() * 6) * 8 * amp;
      for (let i = 0; i < 9; i++) {
        const cx = (R() - 0.5) * 2200, w = 40 + R() * 70, len = (60 + R() * 220) * amp;
        const d = (x - cx) / w; y += len * Math.exp(-d * d * 1.6);
      }
      return y;
    },
    liquidPath(ctx, fw, fh, base, seed, amp, down) {
      const x0 = -fw / 2 - 60, x1 = fw / 2 + 60;
      ctx.beginPath();
      if (down) { ctx.moveTo(x0, -fh / 2 - 400); ctx.lineTo(x1, -fh / 2 - 400); }
      else { ctx.moveTo(x0, fh / 2 + 400); ctx.lineTo(x1, fh / 2 + 400); }
      for (let x = x1; x >= x0; x -= 14) ctx.lineTo(x, this.edge(x, base, seed, amp) * (down ? 1 : 1));
      ctx.closePath();
    },
    news(ctx, p, lt, dur, env) {
      const fw = env.fw || 1920, fh = env.fh || 1080;
      const tin = p.inDur, tout = p.outDur > 0 ? dur - p.outDur : dur + 1;
      const sk = fh * 0.35, span = fw + sk * 2 + 200;
      // pozycja prawego brzegu pasów (wejście z lewej, wyjście w prawo)
      const inA = E.inOut(P(lt, 0, tin)), inB = E.inOut(P(lt, tin * 0.18, tin));
      const outA = E.inOut(P(lt, tout, dur)), outB = E.inOut(P(lt, tout - (dur - tout) * 0.15, dur - (dur - tout) * 0.1));
      const band = (rightX, leftX) => { ctx.beginPath(); ctx.moveTo(leftX + sk, -fh / 2 - 10); ctx.lineTo(rightX + sk, -fh / 2 - 10); ctx.lineTo(rightX - sk, fh / 2 + 10); ctx.lineTo(leftX - sk, fh / 2 + 10); ctx.closePath(); };
      const L0 = -fw / 2 - sk - 100;
      const rA = L0 + span * inA, rB = L0 + span * inB;           // prawe brzegi: akcent, tło
      const lA = L0 + span * outB, lB = L0 + span * outA;         // lewe brzegi przy wyjściu
      ctx.save();
      // pas akcentu (wyprzedza tło)
      band(rA, Math.max(L0, lA)); ctx.fillStyle = p.accent; ctx.fill();
      // tło z treścią
      band(rB, Math.max(L0, lB)); ctx.clip();
      const g = ctx.createLinearGradient(-fw / 2, -fh / 2, fw / 2, fh / 2); g.addColorStop(0, p.bg2); g.addColorStop(1, p.bg);
      ctx.fillStyle = g; ctx.fillRect(-fw / 2 - 20, -fh / 2 - 20, fw + 40, fh + 40);
      if (p.watermark) {
        ctx.save(); ctx.globalAlpha = 0.1; ctx.fillStyle = '#ffffff'; ctx.font = F('Anton', fh * 0.5); ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(p.watermark, fw / 2 + 40 - lt * 25, fh / 2 + fh * 0.06); ctx.restore();
      }
      // cienkie linie prowadzące
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-fw / 2, -fh * 0.34, fw, 2); ctx.fillRect(-fw / 2, fh * 0.34, fw, 2);
      // tytuł wyjeżdża spod maski
      let fs = fh * 0.26; ctx.font = F(p.titleFont, fs); const tw0 = ctx.measureText(p.title || ' ').width; if (tw0 > fw * 0.72) fs *= (fw * 0.72) / tw0;
      const tq = E.outCubic(P(lt, tin * 0.75, tin * 0.75 + 0.5));
      const x0 = -fw * 0.36;
      ctx.save(); ctx.beginPath(); ctx.rect(-fw / 2, -fs * 0.62, fw, fs * 1.18); ctx.clip();
      ctx.font = F(p.titleFont, fs); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = p.titleColor;
      ctx.fillText(p.title, x0, (1 - tq) * fs * 1.1); ctx.restore();
      // linia pod tytułem + podtytuł
      const lq = E.inOut(P(lt, tin * 0.75 + 0.2, tin * 0.75 + 0.7));
      ctx.fillStyle = p.titleColor; ctx.fillRect(x0, fs * 0.62, fw * 0.32 * lq, Math.max(4, fh * 0.006));
      ctx.fillStyle = p.accent; ctx.fillRect(x0, fs * 0.62, Math.min(fw * 0.32 * lq, fw * 0.06), Math.max(4, fh * 0.006));
      if (p.sub) {
        const sq = E.outCubic(P(lt, tin * 0.75 + 0.4, tin * 0.75 + 0.85));
        ctx.save(); ctx.globalAlpha = sq; ctx.font = F(p.subFont, fs * 0.3); ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = p.titleColor;
        if ('letterSpacing' in ctx) ctx.letterSpacing = Math.round(fs * 0.03) + 'px';
        ctx.fillText(p.sub, x0 + (1 - sq) * 30, fs * 0.62 + fh * 0.03); ctx.restore();
      }
      ctx.restore();
    },
    draw(ctx, p, lt, dur, env) {
      if (p.style !== 'milk') { ctx.save(); ctx.translate(env.fx || 0, env.fy || 0); this.news(ctx, p, lt, dur, env); ctx.restore(); return; }
      const fw = env.fw || 1920, fh = env.fh || 1080, seed = hash(env.id || 'topic');
      const cx = env.fx || 0, cy = env.fy || 0;
      ctx.save(); ctx.translate(cx, cy);
      const tin = p.inDur, tout = p.outDur > 0 ? dur - p.outDur : dur + 1;
      const H = fh + 700;
      // pozycje brzegów (od góry w dół)
      const eW = -fh / 2 - 400 + H * E.inOut(P(lt, 0, tin));              // białe mleko
      const eP = -fh / 2 - 400 + H * E.inOut(P(lt, tin * 0.28, tin * 1.15)); // róż za nim
      const outT = P(lt, tout, dur);
      const eOut = -fh / 2 - 420 + (H + 120) * E.inOut(outT);             // wyjście: zasłona spływa w dół
      // --- warstwa całości (przycięta przy wyjściu)
      ctx.save();
      if (outT > 0) {
        // podczas wyjścia: wszystko poniżej brzegu (białe mleko na brzegu)
        ctx.beginPath(); ctx.rect(-fw, -fh, 0, 0);
        ctx.save(); this.liquidPath(ctx, fw, fh, eOut + 60, seed + 5, 0.8, false); ctx.fillStyle = p.liquid; ctx.fill(); ctx.restore();
        this.liquidPath(ctx, fw, fh, eOut + 130, seed + 6, 0.7, false); ctx.clip();
      }
      // białe mleko (wejście)
      if (lt < tin * 1.2 || outT > 0) { ctx.save(); this.liquidPath(ctx, fw, fh, eW, seed, 1, true); ctx.fillStyle = p.liquid; ctx.fill(); ctx.restore(); }
      // różowe tło
      ctx.save();
      if (lt < tin * 1.2) { this.liquidPath(ctx, fw, fh, eP, seed + 1, 0.9, true); ctx.clip(); }
      const g = ctx.createLinearGradient(0, -fh / 2, 0, fh / 2); g.addColorStop(0, p.bg2); g.addColorStop(1, p.bg);
      ctx.fillStyle = g; ctx.fillRect(-fw / 2 - 60, -fh / 2 - 60, fw + 120, fh + 120);
      // napis w tle
      if (p.watermark) {
        ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = '#ffffff';
        ctx.font = F('Anton', fh * 0.42); ctx.textBaseline = 'middle';
        const tw = ctx.measureText(p.watermark + '  ').width;
        const off = (lt * 60) % tw;
        ctx.textAlign = 'left';
        for (let row = -1; row <= 1; row++) {
          const y = row * fh * 0.42, sh = row % 2 ? off : -off;
          for (let x = -fw / 2 - tw + sh; x < fw / 2 + tw; x += tw) ctx.fillText(p.watermark, x, y);
        }
        ctx.restore();
      }
      // chmurki
      if (p.clouds) {
        const R = rng(seed + 9);
        for (let i = 0; i < 3; i++) {
          const k = P(lt, tin * 0.6 + i * 0.12, tin * 0.6 + i * 0.12 + 0.5);
          const pos = [[-0.36, -0.3], [0.37, -0.24], [-0.26, 0.33]][i];
          const x = pos[0] * fw + lt * (10 + i * 6), y = pos[1] * fh; R();
          ctx.save(); ctx.globalAlpha = k; ctx.translate(0, (1 - E.outCubic(k)) * 30);
          paperCloud(ctx, x, y, 200 + R() * 140); ctx.restore();
        }
      }
      // tytuł literka po literce (serce zamiast "o")
      const chars = Array.from(p.title || '');
      const fs = Math.min(fh * 0.3, (fw * 0.78) / Math.max(3, chars.length * 0.55));
      ctx.font = F(p.titleFont, fs);
      const widths = chars.map(c => ctx.measureText(c).width), total = widths.reduce((a, b) => a + b, 0);
      let x = -total / 2;
      const hi = p.heart ? chars.findIndex(c => c === 'o' || c === 'O') : -1;
      const ty = p.sub ? -fs * 0.12 : 0;
      chars.forEach((c, i) => {
        const t0 = tin * 0.7 + i * 0.05;
        const k = P(lt, t0, t0 + 0.35);
        if (k > 0) {
          if (i === hi) {
            const s2 = E.outBack(P(lt, t0 + 0.15, t0 + 0.6), 2.2);
            paperHeart(ctx, x + widths[i] / 2, ty + fs * 0.08, fs * 0.82 * s2, -0.08 + Math.sin(lt * 2) * 0.04);
          } else {
            ctx.save(); ctx.globalAlpha = E.outCubic(k); ctx.translate(x + widths[i] / 2, ty + (1 - E.outCubic(k)) * fs * 0.25);
            ctx.shadowColor = 'rgba(140,20,75,0.3)'; ctx.shadowBlur = fs * 0.06; ctx.shadowOffsetY = fs * 0.02;
            ctx.font = F(p.titleFont, fs); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = p.titleColor; ctx.fillText(c, 0, 0);
            ctx.restore();
          }
        }
        x += widths[i];
      });
      if (p.sub) {
        const k = P(lt, tin * 0.7 + chars.length * 0.05 + 0.1, tin * 0.7 + chars.length * 0.05 + 0.5);
        ctx.save(); ctx.globalAlpha = k; ctx.font = F(p.subFont, fs * 0.34); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = p.titleColor; if ('letterSpacing' in ctx) ctx.letterSpacing = Math.round(fs * 0.03) + 'px';
        ctx.fillText(p.sub, 0, fs * 0.62 + (1 - k) * 14); ctx.restore();
      }
      // krople spadające z mleka
      const R2 = rng(seed + 3);
      for (let i = 0; i < 14; i++) {
        const st = tin * 0.55 + R2() * 0.6, x2 = (R2() - 0.5) * fw, sp = 600 + R2() * 700, sz = 8 + R2() * 14;
        const d = lt - st; if (d < 0 || d > 1.4) continue;
        const y2 = -fh / 2 - 20 + sp * d + 500 * d * d;
        ctx.beginPath(); ctx.ellipse(x2, y2, sz * 0.6, sz * 1.3, 0, 0, Math.PI * 2); ctx.fillStyle = p.liquid; ctx.globalAlpha = 1 - P(d, 1, 1.4); ctx.fill(); ctx.globalAlpha = 1;
      }
      ctx.restore();
      ctx.restore();
      ctx.restore();
    },
  };

  /* =====================================================================
     SFX – efekty nakładane na to, co pod spodem (kamera, kolor, zamrożenie)
     ===================================================================== */
  const noise = (t, s) => Math.sin(t * 1.7 + s) * 0.5 + Math.sin(t * 3.1 + s * 2.3) * 0.3 + Math.sin(t * 7.3 + s * 4.1) * 0.2;
  function angerMark(ctx, x, y, r, col) {
    ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round'; ctx.lineWidth = r * 0.22; ctx.strokeStyle = col;
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.rotate(i * Math.PI / 2 + Math.PI / 4);
      ctx.beginPath(); ctx.moveTo(r * 0.25, -r * 0.55); ctx.quadraticCurveTo(r * 0.32, -r * 0.3, r * 0.55, -r * 0.25); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  function snowflake(ctx, x, y, r, rot, a) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha *= a; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = r * 0.14; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r); ctx.moveTo(0, -r * 0.55); ctx.lineTo(r * 0.25, -r * 0.78); ctx.moveTo(0, -r * 0.55); ctx.lineTo(-r * 0.25, -r * 0.78); ctx.stroke(); }
    ctx.restore();
  }
  const SFX_INT = { k: 'intensity', l: 'Siła efektu', t: 'num', min: 0, max: 2, step: 0.05 };

  /* ---------- SFX: WKURW (RAGE) ---------- */
  TPL.sfx_rage = {
    label: 'SFX: Wkurw', group: 'sfx', adjust: true,
    desc: 'Trzęsąca się kamera, czerwień, para i znaczki złości',
    dur: 3,
    defaults: { text: '', intensity: 1, shake: true, red: true, steam: true, marks: true, fire: false, font: 'Anton', skin: 'squishy' },
    fields: [
      SFX_INT,
      { k: 'shake', l: 'Trzęsienie kamery (warstwy pod spodem)', t: 'bool' },
      { k: 'red', l: 'Czerwone pulsowanie', t: 'bool' },
      { k: 'steam', l: 'Para z uszu (z boków)', t: 'bool' },
      { k: 'marks', l: 'Znaczki złości 💢', t: 'bool' },
      { k: 'fire', l: 'Ogień na dole ekranu', t: 'bool' },
      { k: 'text', l: 'Napis (np. WKURW!!! – puste = brak)', t: 'text' },
      { k: 'font', l: 'Czcionka', t: 'select', o: FONT_OPTS },
    ],
    box() { return { w: 1920, h: 1080 }; },
    // co robimy z obrazem pod spodem
    adjust(p, lt, dur) {
      const I = p.intensity, env = Math.min(1, lt / 0.12) * (1 - P(lt, dur - 0.25, dur));
      const beat = Math.pow(Math.abs(Math.sin(lt * 5.5)), 6);
      const a = p.shake ? env * I : 0;
      return {
        dx: noise(lt * 9, 1) * 0.022 * a, dy: noise(lt * 9, 7) * 0.022 * a, rot: noise(lt * 7, 3) * 0.025 * a,
        zoom: 1 + 0.06 * a + beat * 0.035 * a,
        tint: p.red ? { col: '#ff1a1a', mode: 'soft-light', a: (0.35 + beat * 0.35) * env * Math.min(1, I) } : null,
      };
    },
    draw(ctx, p, lt, dur, env) {
      const fw = env.fw || 1920, fh = env.fh || 1080, I = p.intensity, seed = hash(env.id || 'rage');
      const e = Math.min(1, lt / 0.15) * (1 - P(lt, dur - 0.3, dur));
      ctx.save(); ctx.translate(env.fx || 0, env.fy || 0);
      const beat = Math.pow(Math.abs(Math.sin(lt * 5.5)), 6);
      if (p.red) {
        const g = ctx.createRadialGradient(0, 0, Math.min(fw, fh) * 0.3, 0, 0, Math.max(fw, fh) * 0.7);
        g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, `rgba(200,0,0,${(0.55 + beat * 0.3) * e * Math.min(1, I)})`);
        ctx.fillStyle = g; ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
      }
      if (p.fire) {
        for (let i = 0; i < 26; i++) {
          const R = rng(seed + i), x = -fw / 2 + (i + 0.5) * fw / 26, h = (90 + R() * 140) * (0.8 + 0.4 * Math.abs(noise(lt * 6, i))) * e * I;
          for (const [c, k] of [['#ff2a00', 1], ['#ff8a00', 0.7], ['#ffe14d', 0.4]]) {
            ctx.beginPath(); ctx.moveTo(x - 60 * k, fh / 2); ctx.quadraticCurveTo(x - 30 * k + noise(lt * 8, i) * 20, fh / 2 - h * k * 0.6, x + noise(lt * 10, i * 3) * 18, fh / 2 - h * k);
            ctx.quadraticCurveTo(x + 30 * k, fh / 2 - h * k * 0.5, x + 60 * k, fh / 2); ctx.closePath(); ctx.fillStyle = c; ctx.globalAlpha = 0.85 * e; ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
      }
      if (p.steam) {
        for (let i = 0; i < 12; i++) {
          const R = rng(seed + 50 + i), side = i % 2 ? 1 : -1, period = 0.9 + R() * 0.5, ph = ((lt + R() * period) % period) / period;
          const x = side * (fw * 0.42 - ph * fw * 0.12) + (R() - 0.5) * 60, y = -fh * 0.15 + (R() - 0.5) * fh * 0.3 - ph * fh * 0.25;
          const r = (40 + ph * 120) * (0.7 + R() * 0.6);
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = `rgba(255,255,255,${0.55 * (1 - ph) * e})`; ctx.fill();
        }
      }
      if (p.marks) {
        for (let i = 0; i < 5; i++) {
          const R = rng(seed + 100 + i), period = 0.7 + R() * 0.4, cyc = Math.floor((lt + R()) / period), ph = ((lt + R()) % period) / period;
          const R2 = rng(seed + 200 + i * 31 + cyc * 7);
          const x = (R2() - 0.5) * fw * 0.8, y = (R2() - 0.5) * fh * 0.7, s = E.outBack(Math.min(1, ph * 4), 2.2) * (1 - P(ph, 0.75, 1));
          angerMark(ctx, x, y, (70 + R2() * 60) * s * Math.max(0.4, I), '#ff1a2a');
        }
      }
      if (p.text) {
        const sh = 14 * I;
        ctx.save(); ctx.translate(noise(lt * 30, 2) * sh, -fh * 0.3 + noise(lt * 30, 5) * sh); ctx.rotate(noise(lt * 12, 9) * 0.06);
        const fs = Math.min(fh * 0.2, fw * 0.9 / Math.max(3, p.text.length * 0.55)) * (1 + beat * 0.08);
        ctx.font = F(p.font, fs); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        ctx.globalAlpha = e; ctx.lineWidth = fs * 0.16; ctx.strokeStyle = '#2a0000'; ctx.strokeText(p.text, 0, 0); ctx.fillStyle = '#ff2020'; ctx.fillText(p.text, 0, 0);
        ctx.restore();
      }
      ctx.restore();
    },
  };

  /* ---------- SFX: SŁODKIE ---------- */
  TPL.sfx_math = {
    label: 'SFX: Liczenie (Matrix)', group: 'sfx', adjust: true,
    desc: 'Spadające cyfry jak w Matrixie i wzory wyskakujące wokół – jakby ktoś intensywnie liczył',
    dur: 3,
    defaults: { mode: 'both', intensity: 1, color: '#3dff7a', tint: true, zoom: true, formulas: '2+2=4\n7×8=56\n√144=12\nπ≈3,14\nx²+y²=r²\n∑\n%\n÷\n12,99 zł × 3\n= ?\n1+1=3?\n∞\n0,5 × 40\n∫ f(x) dx\nΔ\n99 + 1', font: 'Inter', skin: 'squishy' },
    fields: [
      SFX_INT,
      { k: 'mode', l: 'Rodzaj', t: 'select', o: [['both', 'Matrix + wzory'], ['rain', 'Tylko spadające cyfry (Matrix)'], ['math', 'Tylko wzory wokół (mem z liczeniem)']] },
      { k: 'color', l: 'Kolor cyfr', t: 'color' },
      { k: 'tint', l: 'Zielonkawy filtr na obrazie pod spodem', t: 'bool' },
      { k: 'zoom', l: 'Lekki najazd kamery', t: 'bool' },
      { k: 'formulas', l: 'Wzory (każdy w nowej linii)', t: 'textarea' },
      { k: 'font', l: 'Czcionka wzorów', t: 'select', o: FONT_OPTS },
    ],
    box() { return { w: 1920, h: 1080 }; },
    adjust(p, lt, dur) {
      const e = E.inOut(P(lt, 0, 0.35)) * (1 - E.inOut(P(lt, dur - 0.35, dur)));
      return { dx: 0, dy: 0, rot: 0, zoom: p.zoom ? 1 + 0.05 * p.intensity * E.inOut(P(lt, 0, dur)) : 1,
        tint: p.tint ? { col: p.color, mode: 'soft-light', a: 0.45 * e * Math.min(1, p.intensity) } : null };
    },
    draw(ctx, p, lt, dur, env) {
      const fw = env.fw || 1920, fh = env.fh || 1080, I = Math.max(0.2, p.intensity), seed = hash(env.id || 'math');
      const e = E.inOut(P(lt, 0, 0.35)) * (1 - E.inOut(P(lt, dur - 0.35, dur)));
      if (e <= 0) return;
      ctx.save(); ctx.translate(env.fx || 0, env.fy || 0);
      const glyphs = '0123456789+-×÷=%√π∑<>';
      if (p.mode !== 'math') {
        // przyciemnienie pod deszczem
        ctx.fillStyle = `rgba(0,10,0,${0.28 * e * Math.min(1, I)})`; ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
        const fs = 34, cols = Math.round(fw / fs * Math.min(1.2, I)), step = fw / cols;
        ctx.font = F('VT323', fs); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const rain = p.mode === 'both' ? 0.6 : 1;
        for (let c = 0; c < cols; c++) {
          const R = rng(seed + c * 31), sp = (260 + R() * 520) * (0.7 + 0.3 * I), len = 8 + Math.floor(R() * 18), off = R() * (fh + len * fs);
          const head = (off + lt * sp) % (fh + len * fs) - fh / 2, x = -fw / 2 + step * (c + 0.5);
          for (let k = 0; k < len; k++) {
            const y = head - k * fs; if (y < -fh / 2 - fs || y > fh / 2 + fs) continue;
            const gi = Math.floor((hash(c + ':' + k + ':' + Math.floor(lt * 12 + R() * 10)) % glyphs.length));
            const a = (k === 0 ? 1 : (1 - k / len) * 0.85) * e * rain;
            ctx.fillStyle = k === 0 ? `rgba(230,255,235,${a})` : mix(p.color, '#000000', k / len * 0.5).replace('rgb', 'rgba').replace(')', `,${a})`);
            if (k === 0) { ctx.save(); ctx.shadowColor = p.color; ctx.shadowBlur = 16; ctx.fillText(glyphs[gi], x, Math.round(y / fs) * fs); ctx.restore(); }
            else ctx.fillText(glyphs[gi], x, Math.round(y / fs) * fs);
          }
        }
      }
      if (p.mode !== 'rain') {
        const list = String(p.formulas || '').split('\n').map(x => x.trim()).filter(Boolean);
        if (list.length) {
          const n = Math.round(9 * I), life = 1.3;
          for (let i = 0; i < n; i++) {
            const R0 = rng(seed + 900 + i), start = R0() * life, cyc = Math.floor((lt + start) / life), ph = ((lt + start) % life) / life;
            const R = rng(seed + i * 97 + cyc * 7919), txt = list[Math.floor(R() * list.length)];
            // pozycja wokół środka (twarz zostaje odkryta)
            const ang = R() * Math.PI * 2, rad = 0.28 + R() * 0.2, x = Math.cos(ang) * fw * rad, y = Math.sin(ang) * fh * rad * 0.95;
            const fs = (46 + R() * 46) * Math.min(1.3, 0.7 + 0.3 * I), rot = (R() - 0.5) * 0.5;
            const a = Math.sin(Math.PI * ph) * e, sc = 0.7 + 0.3 * E.outBack(Math.min(1, ph * 3), 2);
            ctx.save(); ctx.translate(x + Math.cos(ang) * ph * 40, y + Math.sin(ang) * ph * 30); ctx.rotate(rot); ctx.scale(sc, sc);
            ctx.globalAlpha *= Math.min(1, a * 1.4);
            ctx.font = F(p.font, fs, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.shadowColor = p.mode === 'both' ? p.color : 'rgba(255,255,255,0.8)'; ctx.shadowBlur = fs * 0.35;
            ctx.fillStyle = '#ffffff'; ctx.fillText(txt, 0, 0);
            ctx.restore();
          }
          // cienkie linie geometrii jak w memie
          ctx.save(); ctx.strokeStyle = `rgba(255,255,255,${0.55 * e})`; ctx.lineWidth = 3;
          for (let i = 0; i < Math.round(3 * I); i++) {
            const R = rng(seed + 5000 + i + Math.floor((lt + i * 0.4) / 1.6) * 13), cx = (R() - 0.5) * fw * 0.8, cy = (R() - 0.5) * fh * 0.7, r = 60 + R() * 70;
            const ph = ((lt + i * 0.4) % 1.6) / 1.6, k = Math.min(1, ph * 2.5), fa = Math.sin(Math.PI * ph);
            ctx.globalAlpha = fa; ctx.beginPath();
            if (i % 2) { ctx.arc(cx, cy, r, 0, Math.PI * 2 * k); }
            else { const pts = [[cx, cy - r], [cx + r, cy + r * 0.7], [cx - r, cy + r * 0.7], [cx, cy - r]]; const segs = 3 * k; ctx.moveTo(...pts[0]); for (let j = 1; j <= Math.ceil(segs); j++) { const f = Math.min(1, segs - (j - 1)); ctx.lineTo(lerp(pts[j - 1][0], pts[j][0], f), lerp(pts[j - 1][1], pts[j][1], f)); } }
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      ctx.restore();
    },
  };

  TPL.sfx_cute = {
    label: 'SFX: Słodkie', group: 'sfx', adjust: true,
    desc: 'Różowa poświata, lecące serduszka i iskierki, delikatny zoom',
    dur: 3,
    defaults: { text: '', intensity: 1, zoom: true, glow: true, hearts: true, sparkles: true, bubbles: true, color: '#ff8fc7', font: 'Baloo 2', skin: 'squishy' },
    fields: [
      SFX_INT,
      { k: 'zoom', l: 'Powolny najazd kamery (warstwy pod spodem)', t: 'bool' },
      { k: 'glow', l: 'Różowa poświata', t: 'bool' },
      { k: 'hearts', l: 'Serduszka', t: 'bool' },
      { k: 'sparkles', l: 'Iskierki', t: 'bool' },
      { k: 'bubbles', l: 'Bąbelki', t: 'bool' },
      { k: 'color', l: 'Kolor', t: 'color' },
      { k: 'text', l: 'Napis (np. awww 🥺 – puste = brak)', t: 'text' },
      { k: 'font', l: 'Czcionka', t: 'select', o: FONT_OPTS },
    ],
    box() { return { w: 1920, h: 1080 }; },
    adjust(p, lt, dur) {
      const e = E.inOut(P(lt, 0, 0.5)) * (1 - E.inOut(P(lt, dur - 0.4, dur)));
      return { dx: 0, dy: 0, rot: 0, zoom: p.zoom ? 1 + 0.08 * p.intensity * E.inOut(P(lt, 0, dur)) : 1,
        tint: p.glow ? { col: p.color, mode: 'soft-light', a: 0.4 * e * Math.min(1, p.intensity) } : null };
    },
    draw(ctx, p, lt, dur, env) {
      const fw = env.fw || 1920, fh = env.fh || 1080, I = p.intensity, seed = hash(env.id || 'cute');
      const e = E.inOut(P(lt, 0, 0.4)) * (1 - E.inOut(P(lt, dur - 0.4, dur)));
      ctx.save(); ctx.translate(env.fx || 0, env.fy || 0);
      if (p.glow) {
        const g = ctx.createRadialGradient(0, 0, Math.min(fw, fh) * 0.35, 0, 0, Math.max(fw, fh) * 0.7);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, mix(p.color, '#ffffff', 0.2).replace('rgb', 'rgba').replace(')', `,${0.6 * e})`));
        ctx.fillStyle = g; ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
      }
      const n = Math.round(18 * Math.max(0.3, I));
      if (p.bubbles) for (let i = 0; i < 10; i++) {
        const R = rng(seed + 300 + i), period = 2.5 + R() * 2, ph = ((lt + R() * period) % period) / period;
        const x = (R() - 0.5) * fw + Math.sin(lt * 2 + i) * 30, y = fh / 2 + 60 - ph * (fh + 120), r = 18 + R() * 30;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.strokeStyle = `rgba(255,255,255,${0.7 * e})`; ctx.lineWidth = 3; ctx.stroke();
        ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.2, 0, Math.PI * 2); ctx.fillStyle = `rgba(255,255,255,${0.8 * e})`; ctx.fill();
      }
      if (p.hearts) for (let i = 0; i < n; i++) {
        const R = rng(seed + i), period = 2 + R() * 1.6, ph = ((lt + R() * period) % period) / period;
        const x = (R() - 0.5) * fw * 0.95 + Math.sin(lt * 2.4 + i) * 40, y = fh / 2 + 80 - ph * (fh + 200);
        const sz = (40 + R() * 70) * (ph < 0.1 ? ph / 0.1 : 1);
        ctx.save(); ctx.globalAlpha = e * (1 - P(ph, 0.8, 1));
        icon(ctx, 'heart', x, y, sz, R() < 0.5 ? p.color : mix(p.color, '#ffffff', 0.45), '#ffffff', 4);
        ctx.restore();
      }
      if (p.sparkles) for (let i = 0; i < 14; i++) {
        const R = rng(seed + 100 + i), ph = (lt * (0.8 + R()) + R()) % 1;
        sparkle(ctx, (R() - 0.5) * fw * 0.9, (R() - 0.5) * fh * 0.85, 18 + R() * 26, Math.sin(ph * Math.PI) * e);
      }
      if (p.text) {
        const [jx, jy] = jellyIn(lt, 0.2);
        ctx.save(); ctx.translate(0, fh * 0.3 + Math.sin(lt * 3) * 10); ctx.rotate(Math.sin(lt * 2) * 0.04); ctx.scale(jx * e, jy * e);
        const fs = Math.min(fh * 0.16, fw * 0.8 / Math.max(3, p.text.length * 0.55));
        stickerText(ctx, p.text, 0, 0, fs, p.font, '#ffffff', p.color, fs * 0.16, 'center', shade(p.color, -0.4));
        ctx.restore();
      }
      ctx.restore();
    },
  };

  /* ---------- SFX: CRINGE (zamrożenie) ---------- */
  TPL.sfx_cringe = {
    label: 'SFX: Cringe', group: 'sfx', adjust: true, freeze: true,
    desc: 'Stop-klatka, lodowy filtr, pękający lód i szron',
    dur: 3,
    defaults: { text: 'CRINGE', intensity: 1, freezeAt: 0, freezeOn: true, icy: true, cracks: true, frost: true, snow: true, punch: true, font: 'Anton', skin: 'squishy' },
    fields: [
      SFX_INT,
      { k: 'freezeOn', l: 'Zatrzymaj obraz (stop-klatka warstw pod spodem)', t: 'bool' },
      { k: 'freezeAt', l: 'Zamrożenie od (s, w obrębie klipu)', t: 'num', min: 0, max: 30, step: 0.05 },
      { k: 'punch', l: 'Szarpnięcie kamery przy zamrożeniu', t: 'bool' },
      { k: 'icy', l: 'Lodowy, niebieski filtr', t: 'bool' },
      { k: 'cracks', l: 'Pękający lód', t: 'bool' },
      { k: 'frost', l: 'Szron na krawędziach', t: 'bool' },
      { k: 'snow', l: 'Płatki śniegu', t: 'bool' },
      { k: 'text', l: 'Napis (puste = brak)', t: 'text' },
      { k: 'font', l: 'Czcionka', t: 'select', o: FONT_OPTS },
    ],
    box() { return { w: 1920, h: 1080 }; },
    freezeTime(p) { return p.freezeOn ? p.freezeAt : null; },
    adjust(p, lt, dur) {
      const d = lt - p.freezeAt, on = d >= 0;
      const e = on ? 1 - P(lt, dur - 0.3, dur) : 0;
      const pk = p.punch && on ? Math.exp(-d * 6) : 0;
      return {
        dx: p.punch && on ? Math.sin(d * 40) * 0.01 * pk : 0, dy: 0, rot: p.punch && on ? -0.02 * (1 - Math.exp(-d * 8)) * e : 0,
        zoom: 1 + (p.punch && on ? 0.1 * (1 - Math.exp(-d * 10)) * e : 0),
        desat: p.icy ? 0.75 * e * Math.min(1, p.intensity) : 0,
        tint: p.icy ? { col: '#7fd6ff', mode: 'soft-light', a: 0.65 * e * Math.min(1, p.intensity) } : null,
      };
    },
    draw(ctx, p, lt, dur, env) {
      const fw = env.fw || 1920, fh = env.fh || 1080, seed = hash(env.id || 'cringe');
      const d = lt - p.freezeAt; if (d < 0) return;
      const e = 1 - P(lt, dur - 0.3, dur), I = p.intensity;
      ctx.save(); ctx.translate(env.fx || 0, env.fy || 0);
      // błysk przy zamrożeniu
      const fl = 1 - P(d, 0, 0.25); if (fl > 0) { ctx.fillStyle = `rgba(220,245,255,${0.7 * fl})`; ctx.fillRect(-fw / 2, -fh / 2, fw, fh); }
      if (p.frost) {
        const fr = E.outCubic(P(d, 0, 0.8)) * e;
        const g = ctx.createRadialGradient(0, 0, Math.min(fw, fh) * (0.62 - 0.2 * fr * I), 0, 0, Math.max(fw, fh) * 0.72);
        g.addColorStop(0, 'rgba(220,245,255,0)'); g.addColorStop(1, `rgba(235,250,255,${0.9 * fr})`);
        ctx.fillStyle = g; ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
        // kryształki szronu przy krawędziach
        const R = rng(seed + 5);
        for (let i = 0; i < 70; i++) {
          const side = Math.floor(R() * 4), u = R() - 0.5, depth = R() * 140 * fr * I;
          let x, y; if (side === 0) { x = u * fw; y = -fh / 2 + depth; } else if (side === 1) { x = u * fw; y = fh / 2 - depth; } else if (side === 2) { x = -fw / 2 + depth; y = u * fh; } else { x = fw / 2 - depth; y = u * fh; }
          snowflake(ctx, x, y, (8 + R() * 18) * fr, R() * 3, 0.8 * fr);
        }
      }
      if (p.cracks) {
        const grow = E.outCubic(P(d, 0.05, 0.6));
        const centers = [[-0.22, -0.12], [0.26, 0.18]];
        centers.forEach((c, ci) => {
          const R = rng(seed + 20 + ci), cx = c[0] * fw, cy = c[1] * fh;
          ctx.save(); ctx.globalAlpha = e; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          const branch = (x, y, ang, len, w, depth) => {
            const L2 = len * grow; let px = x, py = y;
            ctx.beginPath(); ctx.moveTo(x, y);
            const segs = 5;
            for (let s2 = 1; s2 <= segs; s2++) { px = x + Math.cos(ang) * L2 * s2 / segs + (R() - 0.5) * 30; py = y + Math.sin(ang) * L2 * s2 / segs + (R() - 0.5) * 30; ctx.lineTo(px, py); }
            ctx.strokeStyle = 'rgba(40,90,120,0.5)'; ctx.lineWidth = w + 3; ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = w; ctx.stroke();
            if (depth > 0) for (let b = 0; b < 2; b++) branch(x + (px - x) * (0.4 + R() * 0.4), y + (py - y) * (0.4 + R() * 0.4), ang + (R() - 0.5) * 1.6, len * 0.5, w * 0.6, depth - 1);
          };
          for (let i = 0; i < 7; i++) branch(cx, cy, (i / 7) * Math.PI * 2 + R() * 0.6, (180 + R() * 260) * Math.max(0.4, I), 5, 2);
          // środek uderzenia
          ctx.beginPath(); ctx.arc(cx, cy, 26 * grow, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
          ctx.restore();
        });
      }
      if (p.snow) for (let i = 0; i < 26; i++) {
        const R = rng(seed + 400 + i), period = 3 + R() * 2, ph = ((lt + R() * period) % period) / period;
        snowflake(ctx, (R() - 0.5) * fw + Math.sin(lt + i) * 30, -fh / 2 - 30 + ph * (fh + 60), 10 + R() * 18, lt * (R() - 0.5), 0.85 * e);
      }
      if (p.text) {
        const s = E.outBack(P(d, 0.1, 0.45), 2) * e;
        const sh = Math.sin(lt * 60) * 4 * I;
        ctx.save(); ctx.translate(sh, fh * 0.3); ctx.rotate(-0.04); ctx.scale(s, s);
        const fs = Math.min(fh * 0.2, fw * 0.85 / Math.max(3, p.text.length * 0.55));
        ctx.font = F(p.font, fs); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        ctx.lineWidth = fs * 0.16; ctx.strokeStyle = '#0d3550'; ctx.strokeText(p.text, 0, 0);
        const g = ctx.createLinearGradient(0, -fs / 2, 0, fs / 2); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#8fe3ff');
        ctx.fillStyle = g; ctx.fillText(p.text, 0, 0);
        // sople pod napisem
        ctx.font = F(p.font, fs); const tw = ctx.measureText(p.text).width; const R = rng(seed + 9);
        for (let i = 0; i < 9; i++) { const x = -tw / 2 + tw * (i + 0.5) / 9, h = (20 + R() * 50) * E.outCubic(P(d, 0.3, 0.9)); ctx.beginPath(); ctx.moveTo(x - 10, fs * 0.4); ctx.lineTo(x + 10, fs * 0.4); ctx.lineTo(x, fs * 0.4 + h); ctx.closePath(); ctx.fillStyle = 'rgba(200,240,255,0.9)'; ctx.fill(); }
        ctx.restore();
      }
      ctx.restore();
    },
  };

  /* =====================================================================
     WARSTWY + RENDER
     ===================================================================== */
  const IN_OPTS = [['none', 'Brak'], ['pop', 'Pop (galareta)'], ['fade', 'Zanikanie'], ['up', 'Wjazd z dołu'], ['down', 'Wjazd z góry'], ['left', 'Wjazd z lewej'], ['right', 'Wjazd z prawej'], ['zoom', 'Zoom']];
  function inOut(L, lt, H, W) {
    let a = 1, s = 1, dx = 0, dy = 0, sx = 1, sy = 1;
    const len = 0.45;
    const ti = L.inA && L.inA !== 'none' ? P(lt, 0, len) : 1;
    const to = L.outA && L.outA !== 'none' ? 1 - P(lt, L.dur - len, L.dur) : 1;
    const apply = (kind, v, isIn) => {
      if (v >= 1) return;
      const e = isIn ? E.outCubic(v) : E.outCubic(v);
      switch (kind) {
        case 'pop': { const d = isIn ? lt : (L.dur - lt); const [jx, jy] = isIn ? jellyIn(d, 0) : [E.outBack(v), E.outBack(v)]; sx *= jx; sy *= jy; break; }
        case 'fade': a *= e; break;
        case 'up': dy += (1 - e) * H * 0.6; a *= e; break;
        case 'down': dy -= (1 - e) * H * 0.6; a *= e; break;
        case 'left': dx -= (1 - e) * W * 0.6; a *= e; break;
        case 'right': dx += (1 - e) * W * 0.6; a *= e; break;
        case 'zoom': s *= 0.3 + 0.7 * e; a *= e; break;
      }
    };
    apply(L.inA, ti, true); apply(L.outA, to, false);
    return { a, s, dx, dy, sx, sy };
  }
  /* ---------- speed ramp (remapowanie czasu warstwy) ---------- */
  const RN = 512;
  const rampCache = new Map();
  function validRamp(R) { return Array.isArray(R) && R.length >= 1; }
  function rampSpeed(R, x) {
    if (x <= R[0].t) return R[0].s;
    for (let i = 1; i < R.length; i++) {
      if (x <= R[i].t) {
        const a = R[i - 1], b = R[i];
        const u = (x - a.t) / Math.max(1e-6, b.t - a.t);
        const e = (1 - Math.cos(Math.PI * u)) / 2;
        return Math.exp(lerp(Math.log(a.s), Math.log(b.s), e));
      }
    }
    return R[R.length - 1].s;
  }
  function rampTable(R) {
    const key = JSON.stringify(R);
    let tab = rampCache.get(key);
    if (!tab) {
      tab = new Float64Array(RN + 1);
      for (let i = 1; i <= RN; i++) {
        const x0 = (i - 1) / RN, x1 = i / RN;
        tab[i] = tab[i - 1] + (rampSpeed(R, x0) + 4 * rampSpeed(R, (x0 + x1) / 2) + rampSpeed(R, x1)) / 6 / RN;
      }
      if (rampCache.size > 200) rampCache.clear();
      rampCache.set(key, tab);
    }
    return tab;
  }
  // czas klipu (s) -> czas treści (s)
  function rampLocal(L, ct) {
    if (!validRamp(L.ramp)) return ct;
    const tab = rampTable(L.ramp), x = clamp(ct / Math.max(1e-6, L.dur), 0, 1) * RN;
    const i = Math.min(RN - 1, Math.floor(x)), f = x - i;
    return (tab[i] + (tab[i + 1] - tab[i]) * f) * L.dur;
  }
  function rampTotal(L) { return validRamp(L.ramp) ? rampTable(L.ramp)[RN] * L.dur : L.dur; }
  function rampMean(R) { return validRamp(R) ? rampTable(R)[RN] : 1; }

  function layerBox(L) {
    if (L.type === 'video') { const v = getVid(L.p.src); const r = v && v.videoWidth ? v.videoHeight / v.videoWidth : 9 / 16; return { w: L.p.w, h: L.p.w * r }; }
    if (L.type === 'tpl') { const T = TPL[L.kind]; return T ? T.box(L.p) : { w: 200, h: 200 }; }
    if (L.type === 'image') {
      const im = getImg(L.p.src); const r = im ? im.naturalHeight / im.naturalWidth : 1;
      return { w: L.p.w, h: L.p.w * r };
    }
    if (L.type === 'text') {
      mctx.font = F(L.p.font, L.p.size);
      const lines = String(L.p.text || ' ').split('\n');
      const w = Math.max(...lines.map(l => mctx.measureText(l).width)) + L.p.sw * 2 + 20;
      return { w, h: lines.length * L.p.size * 1.12 + L.p.sw * 2 + 10 };
    }
    return { w: 100, h: 100 };
  }
  function drawLayer(ctx, L, lt, env) {
    if (L.type === 'video') {
      const v = getVid(L.p.src); if (!v || v.readyState < 2) return;
      const w = L.p.w, h = w * v.videoHeight / Math.max(1, v.videoWidth);
      ctx.drawImage(v, -w / 2, -h / 2, w, h); return;
    }
    if (L.type === 'tpl') {
      const T = TPL[L.kind]; if (!T) return;
      const p = Object.assign({}, T.defaults, L.p);
      SKIN = p.skin === 'neon' || p.skin === 'gossip' || p.skin === 'wyjadacze' || p.skin === 'fightmode' || p.skin === 'teraz' ? p.skin : 'squishy';
      const tdur = validRamp(L.ramp) ? (L.off || 0) + rampTotal(L) : L.full || ((L.off || 0) + L.dur);
      try { T.draw(ctx, p, lt, tdur, { id: L.seed || L.id, avatar: env.avatar, fw: env.fw, fh: env.fh, fx: env.fx || 0, fy: env.fy || 0 }); } finally { SKIN = 'squishy'; }
    } else if (L.type === 'image') {
      const im = getImg(L.p.src); if (!im) return;
      const w = L.p.w, h = w * im.naturalHeight / im.naturalWidth;
      ctx.drawImage(im, -w / 2, -h / 2, w, h);
    } else if (L.type === 'text') {
      const p = L.p, lines = String(p.text || '').split('\n');
      const lh = p.size * 1.12, top = -((lines.length - 1) * lh) / 2;
      lines.forEach((ln, i) => stickerText(ctx, ln, 0, top + i * lh, p.size, p.font, p.color, p.stroke, p.sw, 'center', p.shadow ? shade(p.stroke, -0.45) : null));
    }
  }
  // render jednej klatki
  /* ---------- wideo ---------- */
  const vids = new Map();
  function getVid(src) {
    if (!src) return null;
    let v = vids.get(src);
    if (!v) {
      v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = src;
      v.addEventListener('loadeddata', () => { if (Engine.onImage) Engine.onImage(); });
      v.addEventListener('seeked', () => { if (Engine.onImage) Engine.onImage(); });
      vids.set(src, v);
    }
    return v;
  }
  // czas dla warstwy z uwzględnieniem zamrożenia (SFX nad nią)
  function effTime(A, idx, t) {
    let te = t;
    for (let j = idx + 1; j < A.layers.length; j++) {
      const L = A.layers[j];
      if (L.hidden || L.type !== 'tpl' || t < L.start || t >= L.start + L.dur) continue;
      const T = TPL[L.kind]; if (!T || !T.freeze) continue;
      const p = Object.assign({}, T.defaults, L.p); const fz = T.freezeTime(p);
      if (fz == null) continue;
      const tf = L.start + fz; if (t >= tf) te = Math.min(te, tf);
    }
    return te;
  }
  function vidTime(L, t) { return Math.max(0, t - L.start + (L.off || 0)); }
  function syncVideos(A, t, playing) {
    if (!A) return;
    A.layers.forEach((L, i) => {
      if (L.type !== 'video') return;
      const v = getVid(L.p.src); if (!v) return;
      const te = effTime(A, i, t), on = !L.hidden && t >= L.start && t < L.start + L.dur, frozen = te < t;
      if (!on) { if (!v.paused) v.pause(); return; }
      const want = Math.min(vidTime(L, te), (v.duration || 1e9) - 0.05);
      if (playing && !frozen) { if (v.paused) { try { v.currentTime = want; } catch (e) {} v.play().catch(() => {}); } else if (Math.abs(v.currentTime - want) > 0.3) v.currentTime = want; }
      else { if (!v.paused) v.pause(); if (Math.abs(v.currentTime - want) > 0.03) try { v.currentTime = want; } catch (e) {} }
    });
  }
  async function seekVideos(A, t) {
    const jobs = [];
    A.layers.forEach((L, i) => {
      if (L.type !== 'video' || L.hidden || t < L.start || t >= L.start + L.dur) return;
      const v = getVid(L.p.src); if (!v) return;
      const want = Math.min(vidTime(L, effTime(A, i, t)), (v.duration || 1e9) - 0.05);
      if (!v.paused) v.pause();
      if (Math.abs(v.currentTime - want) < 0.001 && v.readyState >= 2) return;
      jobs.push(new Promise(res => { const done = () => { v.removeEventListener('seeked', done); res(); }; v.addEventListener('seeked', done); setTimeout(done, 3000); try { v.currentTime = want; } catch (e) { done(); } }));
    });
    await Promise.all(jobs);
  }
  const tmpCanvases = [];
  function tmpCanvas(depth, w, h) {
    let c = tmpCanvases[depth];
    if (!c) { c = document.createElement('canvas'); tmpCanvases[depth] = c; }
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return c;
  }
  // render jednej klatki (z obsługą warstw SFX wpływających na to, co pod spodem)
  function render(ctx, A, t, opt, depth = 0, upTo) {
    const W = A.w, H = A.h;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    const q = ctx.canvas.width / W;
    ctx.setTransform(q, 0, 0, q, 0, 0);
    const bg = opt && opt.bg != null ? opt.bg : A.bg;
    if (bg && bg !== 'transparent') { ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); }
    const k = Math.min(W, H) / 1080;
    const n = upTo == null ? A.layers.length : upTo;
    for (let i = 0; i < n; i++) {
      const L = A.layers[i];
      if (L.hidden) continue;
      if (t < L.start || t >= L.start + L.dur) continue;
      const ct = t - L.start;
      const rt = validRamp(L.ramp) ? rampLocal(L, ct) : ct;
      const lt = rt + (L.off || 0);
      const T = L.type === 'tpl' ? TPL[L.kind] : null;
      if (T && T.adjust && i > 0 && depth < 3) {
        // efekt na warstwach pod spodem
        const p = Object.assign({}, T.defaults, L.p);
        const ldur = validRamp(L.ramp) ? (L.off || 0) + rampTotal(L) : L.full || ((L.off || 0) + L.dur);
        const adj = T.adjust(p, lt, ldur);
        const tc = tmpCanvas(depth, ctx.canvas.width, ctx.canvas.height);
        const fz = T.freeze ? T.freezeTime(p) : null;
        if (fz != null && lt >= fz) render(tc.getContext('2d'), A, L.start + fz - (L.off || 0), opt, depth + 1, i);
        else { const c2 = tc.getContext('2d'); c2.setTransform(1, 0, 0, 1, 0, 0); c2.clearRect(0, 0, tc.width, tc.height); c2.drawImage(ctx.canvas, 0, 0); }
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore();
        ctx.save();
        ctx.translate(W / 2 + adj.dx * W, H / 2 + adj.dy * H); ctx.rotate(adj.rot || 0); ctx.scale(adj.zoom || 1, adj.zoom || 1);
        ctx.drawImage(tc, -W / 2, -H / 2, W, H);
        ctx.restore();
        if (adj.desat > 0) { ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = Math.min(1, adj.desat); ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
        if (adj.tint && adj.tint.a > 0) { ctx.save(); ctx.globalCompositeOperation = adj.tint.mode || 'soft-light'; ctx.globalAlpha = Math.min(1, adj.tint.a); ctx.fillStyle = adj.tint.col; ctx.fillRect(0, 0, W, H); ctx.restore(); }
        // przywróć przezroczystość tam, gdzie pod spodem nic nie było
        ctx.save(); ctx.globalCompositeOperation = 'destination-in';
        ctx.translate(W / 2 + adj.dx * W, H / 2 + adj.dy * H); ctx.rotate(adj.rot || 0); ctx.scale(adj.zoom || 1, adj.zoom || 1);
        ctx.drawImage(tc, -W / 2, -H / 2, W, H); ctx.restore();
      }
      const m = validRamp(L.ramp) ? inOut(Object.assign({}, L, { dur: rampTotal(L) }), rt, H, W) : inOut(L, ct, H, W);
      ctx.save();
      ctx.globalAlpha = (L.opacity == null ? 1 : L.opacity) * m.a;
      ctx.translate(L.x * W + m.dx, L.y * H + m.dy);
      ctx.rotate((L.rot || 0) * Math.PI / 180);
      const s = k * (L.scale || 1) * m.s;
      ctx.scale(s * m.sx, s * m.sy);
      if (L.flip) ctx.scale(-1, 1);
      try { drawLayer(ctx, L, lt, Object.assign({}, opt && opt.env || {}, { fw: W / (s || 1), fh: H / (s || 1), fx: (W / 2 - (L.x * W + m.dx)) / (s || 1), fy: (H / 2 - (L.y * H + m.dy)) / (s || 1) })); } catch (e) { console.warn(e); }
      ctx.restore();
    }
    ctx.restore();
  }
  function fontsUsed(A) {
    const s = new Set(['Baloo 2', 'Anton']);
    A.layers.forEach(L => { if (L.p && L.p.font) s.add(L.p.font); });
    return [...s];
  }
  async function ready(A, env) {
    const jobs = fontsUsed(A).map(f => document.fonts.load(F(f, 40)).catch(() => 0));
    jobs.push(document.fonts.load(F('Baloo 2', 40, 600)).catch(() => 0));
    jobs.push(document.fonts.load('400 40px VT323').catch(() => 0));
    ['500 40px "Geist Mono"', '400 40px "Geist Mono"', 'italic 900 40px Anybody', '900 40px Anybody', '400 40px Boldonse', '400 40px Geom', '700 40px Geom', '800 40px Geom'].forEach(f => jobs.push(document.fonts.load(f).catch(() => 0)));
    ['600 40px "DM Sans"', '700 40px "DM Sans"', '800 40px "DM Sans"', '700 40px Inter', '400 40px "Kaushan Script"', '400 40px Anton', 'italic 800 40px Inter', '800 40px Inter', '500 40px Inter', '600 40px Inter', '750 40px Inter', 'italic 500 40px Inter'].forEach(f => jobs.push(document.fonts.load(f).catch(() => 0)));
    jobs.push(document.fonts.load('400 38px Roboto').catch(() => 0), document.fonts.load('500 30px Roboto').catch(() => 0));
    A.layers.forEach(L => {
      if (L.type === 'image') jobs.push(loadImg(L.p.src));
      if (L.p && L.p.avatar) jobs.push(loadImg(L.p.avatar));
      if (L.p && L.p.img) jobs.push(loadImg(L.p.img));
      if (L.type === 'video') { const v = getVid(L.p.src); if (v && v.readyState < 2) jobs.push(new Promise(r => { v.addEventListener('loadeddata', r, { once: true }); setTimeout(r, 6000); })); }
      if (L.p && L.p.bodyFont) jobs.push(document.fonts.load(F(L.p.bodyFont, 40, 800)).catch(() => 0));
      if (L.type === 'tpl' && L.p) Object.values(L.p).forEach(v => { if (typeof v === 'string' && /^(\/_blob\/|data:image\/|https:\/\/|blob:|file:\/\/)/.test(v)) jobs.push(loadImg(v)); });
    });
    if (env && env.avatar) jobs.push(loadImg(env.avatar));
    await Promise.all(jobs);
  }

  /* =====================================================================
     8–10. REKLAMY MARKOWE (XTB, Mushi) – przeniesione z wyrenderowanych filmów
     ===================================================================== */
  const c01 = x => Math.max(0, Math.min(1, x));
  const eo3 = x => 1 - Math.pow(1 - c01(x), 3);
  const ei3 = x => Math.pow(c01(x), 3);
  const sm3 = x => { const y = c01(x); return y * y * (3 - 2 * y); };
  const rngSeed = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = r => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.2831853 * r());
  // dzieli tekst na słowa; *słowo* = akcent 1, _słowo_ = akcent 2
  function markupLines(text) {
    return String(text || '').split('\n').map(line => line.split(/\s+/).filter(Boolean).map(w => {
      if (/^\*.*\*[.,!?…]*$/.test(w)) return { t: w.replace(/\*/g, ''), a: 1 };
      if (/^_.*_[.,!?…]*$/.test(w)) return { t: w.replace(/_/g, ''), a: 2 };
      return { t: w, a: 0 };
    }));
  }
  function fitSize(ctx, lines, font, w0, maxW, wt) {
    let size = w0;
    while (size > 24) {
      ctx.font = F(font, size, wt || 700);
      const sp = ctx.measureText(' ').width;
      const mx = Math.max(...lines.map(L => L.reduce((s, w) => s + ctx.measureText(w.t).width, 0) + sp * Math.max(0, L.length - 1)));
      if (mx <= maxW) break; size -= 2;
    }
    return size;
  }
  const ICON_FALLBACK = (ctx, x, y, s, red) => { ctx.fillStyle = red; ctx.fillRect(x, y, s, s); ctx.fillStyle = '#fff'; ctx.font = F('DM Sans', s * 0.7, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('x', x + s / 2, y + s / 2); };

  /* ---------- 8. XTB: A już od stycznia… (kalendarz → tekst → logo) ---------- */
  TPL.xtbAd = {
    label: 'Reklama XTB – styczeń',
    desc: 'Kalendarz Grudzień→Styczeń, tekst słowo po słowie, logo (3,96 s)',
    dur: 3.96,
    defaults: {
      bg: '#ffffff', red: '#fb0601', ink: '#111112', font: 'DM Sans',
      month: 'STYCZEŃ', prevMonth: 'GRUDZIEŃ', monthStart: 4, prevStart: 1,
      line1: 'A już od *stycznia*', line2: 'w XTB będzie dostępne', line3: 'osobiste konto', line4: '*inwestycyjne*',
      logoIcon: '', logoWord: '', chart: true, skin: 'squishy',
    },
    fields: [
      { k: 'line1', l: 'Linia 1 (*akcent*)', t: 'text' }, { k: 'line2', l: 'Linia 2', t: 'text' },
      { k: 'line3', l: 'Linia 3', t: 'text' }, { k: 'line4', l: 'Linia 4 (*akcent*)', t: 'text' },
      { k: 'month', l: 'Miesiąc na kalendarzu', t: 'text' }, { k: 'prevMonth', l: 'Poprzedni miesiąc', t: 'text' },
      { k: 'monthStart', l: 'Dzień tygodnia 1. (0=pon)', t: 'num', min: 0, max: 6, step: 1 },
      { k: 'prevStart', l: 'Dzień tygodnia 1. poprz.', t: 'num', min: 0, max: 6, step: 1 },
      { k: 'red', l: 'Kolor XTB', t: 'color' }, { k: 'ink', l: 'Tekst', t: 'color' }, { k: 'bg', l: 'Tło', t: 'color' },
      { k: 'logoIcon', l: 'Logo – ikona (PNG)', t: 'image' }, { k: 'logoWord', l: 'Logo – napis (PNG, ciemny)', t: 'image' },
      { k: 'chart', l: 'Wykres na dole', t: 'bool' },
    ],
    box() { return { w: 1660, h: 900 }; },
    draw(ctx, p, lt) {
      const AW = 1660, AH = 900, X = x => x - AW / 2, Y = y => y - AH / 2;
      ctx.save(); ctx.beginPath(); ctx.rect(-AW / 2, -AH / 2, AW, AH); ctx.clip();
      ctx.fillStyle = p.bg; ctx.fillRect(-AW / 2, -AH / 2, AW, AH);
      // wykres
      if (p.chart) {
        const r = rngSeed(4); let a = 0; const NP = 36, yv = [];
        for (let i = 0; i < NP; i++) { a += 0.12 + gauss(r) * 0.55; yv.push(a); }
        const mn = Math.min(...yv), mx = Math.max(...yv);
        const pr = eo3((lt - 0.9) / 2.4);
        if (pr > 0) {
          const pts = [];
          for (let i = 0; i < NP; i++) { const u = i / (NP - 1); if (u > pr) break; pts.push([X(560 + u * 1040), Y(865 - (0.15 + 0.85 * (yv[i] - mn) / (mx - mn)) * 70 - u * 40)]); }
          if (pts.length > 1) {
            ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]));
            ctx.lineWidth = 5; ctx.strokeStyle = '#ececee'; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = p.red; ctx.stroke();
            const h = pts[pts.length - 1]; ctx.fillStyle = p.red; ctx.beginPath(); ctx.arc(h[0], h[1], 7, 0, 7); ctx.fill();
          }
        }
      }
      // kalendarz
      const CW = 420, CH = 470;
      const page = (label, start, nd) => {
        rr(ctx, -CW / 2, -CH / 2, CW, CH, 30); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.save(); rr(ctx, -CW / 2, -CH / 2, CW, CH, 30); ctx.clip();
        ctx.fillStyle = p.red; ctx.fillRect(-CW / 2, -CH / 2, CW, 126);
        ctx.restore();
        ctx.fillStyle = '#fff'; ctx.font = F(p.font, 52, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, 0, -CH / 2 + 74);
        ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'].forEach((d, i) => { ctx.fillStyle = i === 6 ? p.red : '#96969b'; ctx.font = F(p.font, 19, 700); ctx.fillText(d, -CW / 2 + 32 + i * 59.4 + 15, -CH / 2 + 160); });
        for (let k = 0; k < nd; k++) { const idx = start + k, r = Math.floor(idx / 7), c = idx % 7; ctx.fillStyle = c === 6 ? p.red : '#3c3c41'; ctx.font = F(p.font, 21, 700); ctx.fillText(String(k + 1), -CW / 2 + 32 + c * 59.4 + 15, -CH / 2 + 200 + r * 50); }
        [-92, 92].forEach(x => { ctx.fillStyle = p.ink; rr(ctx, x - 9, -CH / 2 - 12, 18, 50, 9); ctx.fill(); ctx.fillStyle = '#46464b'; rr(ctx, x - 4, -CH / 2 - 6, 8, 30, 4); ctx.fill(); });
      };
      const enter = E.outBack(c01(lt / 0.55)), ex = ei3((lt - 2.95) / 0.4);
      if (ex < 1) {
        const sc = Math.max(0.01, (0.55 + 0.45 * c01(enter)) * (1 - 0.85 * ex));
        const dy = lt < 0.55 ? -380 * Math.pow(1 - c01(enter), 2) : 0;
        const stamp = lt > 0.98 ? 1 + 0.045 * Math.exp(-9 * (lt - 0.98)) * Math.cos(26 * (lt - 0.98)) : 1;
        ctx.save(); ctx.globalAlpha = c01(lt / 0.2) * (1 - ex);
        ctx.translate(X(410), Y(450) + dy + 7); ctx.rotate(-7 * ex * Math.PI / 180); ctx.scale(sc * stamp, sc * stamp);
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.28)'; ctx.shadowBlur = 44; ctx.shadowOffsetY = 14; page(p.month, p.monthStart, 31); ctx.restore();
        page(p.month, p.monthStart, 31);
        const fl = c01((lt - 0.62) / 0.36);
        if (fl < 1) {
          const sy = Math.max(0.02, 1 - eo3(fl) * 0.98);
          ctx.save(); ctx.translate(0, -CH / 2 - 46 * eo3(fl)); ctx.scale(1, sy); ctx.translate(0, CH / 2);
          page(p.prevMonth, p.prevStart, 31);
          ctx.save(); rr(ctx, -CW / 2, -CH / 2, CW, CH, 30); ctx.clip(); ctx.fillStyle = 'rgba(0,0,0,' + (0.43 * (1 - sy)) + ')'; ctx.fillRect(-CW / 2, -CH / 2, CW, CH); ctx.restore();
          ctx.restore();
        }
        ctx.restore();
      }
      // tekst
      const lines = [p.line1, p.line2, p.line3, p.line4].map(t => markupLines(t)[0] || []);
      const size = fitSize(ctx, lines, p.font, 96, 880, 800);
      ctx.font = F(p.font, size, 800); const sp = ctx.measureText(' ').width;
      const LHS = size * 1.22, top = 450 - LHS * 2, T0 = [[.46, .1], [1.24, .13], [2.12, .18], [2.62, .12]];
      let lastBox = null;
      lines.forEach((L, li) => {
        let x = 740; const base = top + li * LHS + size * 0.88;
        L.forEach((w, wi) => {
          const wd = ctx.measureText(w.t).width, t0 = T0[li][0] + wi * T0[li][1] + (w.a ? 0.04 : 0), pp = eo3((lt - t0) / 0.42);
          if (pp > 0) { ctx.save(); ctx.globalAlpha = pp; ctx.fillStyle = w.a ? p.red : p.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(w.t, X(x), Y(base + (1 - pp) * 30)); ctx.restore(); }
          if (li === 3 && wi === L.length - 1) lastBox = { x, w: wd, base };
          x += wd + sp;
        });
      });
      if (lastBox) { const u = eo3((lt - 3.0) / 0.45); if (u > 0) { ctx.fillStyle = p.red; rr(ctx, X(lastBox.x), Y(lastBox.base + 20), lastBox.w * u, 8, 4); ctx.fill(); } }
      // logo
      if (lt >= 3.22) {
        const pp = Math.max(0.01, E.outBack(c01((lt - 3.22) / 0.42), 2.2)), ii = getImg(p.logoIcon), wi = getImg(p.logoWord);
        const wW = wi ? 86 * wi.naturalWidth / wi.naturalHeight : 161, total = 130 + 24 + wW, cx = X(410) - total / 2 + 65, cy = Y(450);
        ctx.save(); ctx.globalAlpha = c01((lt - 3.22) / 0.12); ctx.translate(cx, cy); ctx.scale(pp, pp);
        if (ii) ctx.drawImage(ii, -65, -65, 130, 130); else ICON_FALLBACK(ctx, -65, -65, 130, p.red);
        ctx.restore();
        const wp = eo3((lt - 3.45) / 0.4);
        if (wp > 0) {
          ctx.save(); ctx.beginPath(); ctx.rect(cx + 65 + 24, cy - 50, wW * wp, 100); ctx.clip();
          if (wi) ctx.drawImage(wi, cx + 65 + 24, cy - 43, wW, 86); else { ctx.fillStyle = p.ink; ctx.font = F(p.font, 92, 800); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText('xtb', cx + 89, cy); }
          ctx.restore();
        }
      }
      ctx.restore();
    },
  };

  /* ---------- 9. XTB: niepewność / automatyzacja (ciemna) ---------- */
  TPL.xtbDark = {
    label: 'Reklama XTB – niepewność',
    desc: 'Tekst o rynku pracy, wykres i kropki zamieniające się w kwadraty (8 s)',
    dur: 8,
    defaults: {
      line1: 'W obliczu *niepewności*', line2: 'na rynku pracy i postępującej', line3: '_automatyzacji._',
      c1: '#ffb547', c2: '#56e0e6', ink: '#f5f7fa', bgTop: '#0b101b', bgBot: '#04060b', font: 'Inter', skin: 'squishy',
    },
    fields: [
      { k: 'line1', l: 'Linia 1 (*bursztyn*)', t: 'text' }, { k: 'line2', l: 'Linia 2', t: 'text' }, { k: 'line3', l: 'Linia 3 (_cyjan_)', t: 'text' },
      { k: 'c1', l: 'Akcent 1', t: 'color' }, { k: 'c2', l: 'Akcent 2', t: 'color' }, { k: 'ink', l: 'Tekst', t: 'color' },
      { k: 'bgTop', l: 'Tło góra', t: 'color' }, { k: 'bgBot', l: 'Tło dół', t: 'color' },
    ],
    box() { return { w: 1920, h: 1080 }; },
    draw(ctx, p, lt) {
      const W = 1920, H = 1080, X = x => x - W / 2, Y = y => y - H / 2;
      ctx.save(); ctx.beginPath(); ctx.rect(-W / 2, -H / 2, W, H); ctx.clip();
      let g = ctx.createLinearGradient(0, -H / 2, 0, H / 2); g.addColorStop(0, p.bgTop); g.addColorStop(1, p.bgBot); ctx.fillStyle = g; ctx.fillRect(-W / 2, -H / 2, W, H);
      g = ctx.createRadialGradient(X(1536), Y(454), 0, X(1536), Y(454), 700); g.addColorStop(0, 'rgba(34,70,124,0.55)'); g.addColorStop(1, 'rgba(34,70,124,0)'); ctx.fillStyle = g; ctx.fillRect(-W / 2, -H / 2, W, H);
      // kropki -> kwadraty
      const front = -250 + (lt - 3.6) / 2.6 * (W + 600);
      for (let r = 0; r < 16; r++) for (let c = 0; c < 30; c++) {
        const x = 32 + c * 64, y = 44 + r * 64, d = Math.hypot((x - W / 2) / W, (y - H / 2) / H) / 0.6, ta = 0.10 + d * 0.9, ain = eo3((lt - ta) / 0.6);
        if (ain <= 0) continue;
        const conv = lt > 3.6 ? sm3((front - x) / 240) : 0, yy = y + 3 * Math.sin(lt * 0.8 + c * 0.5 + r * 0.3);
        let al = (0.20 + 0.42 * conv) * ain; if (x > 120 && x < 1650 && y > 240 && y < 620) al *= 0.30; if (y > 700) al *= 0.55;
        const pulse = lt > 3.6 ? 1 + 0.9 * Math.exp(-Math.pow((front - x) / 75, 2)) : 1, h = (3.4 + conv) * pulse;
        const k = x => Math.round(x); ctx.globalAlpha = al;
        ctx.fillStyle = conv > 0.5 ? p.c2 : p.ink; rr(ctx, X(x) - h, Y(yy) - h, 2 * h, 2 * h, h * (1 - conv) + 1.3 * conv); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // wykres
      const pr = sm3((lt - 0.3) / 6.2);
      if (pr > 0) {
        const r = rngSeed(7); const NP = 100, v = []; let a = 0;
        for (let i = 0; i < NP; i++) { a = i ? 0.86 * a + gauss(r) * 0.36 * (1 + 0.9 * i / NP) : 0; v.push(a); }
        const m = Math.max(...v.map(Math.abs)) || 1; const fa = eo3((lt - 0.3) / 0.8);
        ctx.strokeStyle = 'rgba(255,255,255,' + 0.055 * fa + ')'; ctx.lineWidth = 1;
        for (let k = 0; k < 5; k++) { const y = 885 - 115 + k * 57.5 - 20; ctx.beginPath(); ctx.moveTo(-W / 2, Y(y)); ctx.lineTo(W / 2, Y(y)); ctx.stroke(); }
        const xe = W * pr, pts = [];
        for (let i = 0; i < NP; i++) { const xi = i * W / (NP - 1), vi = v[i] / m * 0.8 + (-0.30 + 0.55 * i / NP) + 0.05 * Math.sin(2.2 * lt + i * 0.9) * (0.5 + i / NP); if (xi > xe) break; pts.push([X(xi), Y(885 + vi * 115)]); }
        if (pts.length > 1) {
          ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]));
          ctx.save(); ctx.shadowColor = p.c1; ctx.shadowBlur = 22; ctx.lineWidth = 3; ctx.strokeStyle = p.c1; ctx.stroke(); ctx.restore();
          const h = pts[pts.length - 1]; ctx.fillStyle = '#ffecd0'; ctx.beginPath(); ctx.arc(h[0], h[1], 7, 0, 7); ctx.fill();
        }
      }
      // tekst
      const lines = [p.line1, p.line2, p.line3].map(t => markupLines(t)[0] || []);
      const size = fitSize(ctx, lines, p.font, 100, 1500);
      ctx.font = F(p.font, size, 700); const sp = ctx.measureText(' ').width, T0 = [[.50, .12], [1.95, .12], [3.60, .12]], BL = [335, 465, 595];
      const boxes = {};
      lines.forEach((L, li) => { let x = 150; L.forEach((w, wi) => {
        const wd = ctx.measureText(w.t).width, pp = eo3((lt - (T0[li][0] + wi * T0[li][1])) / 0.85);
        if (pp > 0) { ctx.save(); ctx.globalAlpha = pp; ctx.fillStyle = w.a === 1 ? p.c1 : w.a === 2 ? p.c2 : p.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(w.t, X(x), Y(BL[li] + (1 - pp) * 46)); ctx.restore(); }
        if (w.a) boxes[w.a] = { x, w: wd, base: BL[li] };
        x += wd + sp; }); });
      const u1 = eo3((lt - 1.55) / 0.9), b1 = boxes[1];
      if (u1 > 0 && b1) { const rn = rngSeed(Math.floor(lt * 9)); ctx.strokeStyle = p.c1; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.beginPath(); for (let i = 0; i <= 34; i++) { if (i / 34 > u1) break; const amp = i > 0 && i < 34 ? 7 : 0; const px = X(b1.x + b1.w * i / 34), py = Y(b1.base + 30) + (rn() * 2 - 1) * amp; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
      const u2 = eo3((lt - 4.45) / 0.8), b2 = boxes[2];
      if (u2 > 0 && b2) { ctx.strokeStyle = p.c2; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(X(b2.x), Y(b2.base + 30)); ctx.lineTo(X(b2.x + b2.w * u2), Y(b2.base + 30)); ctx.stroke(); }
      ctx.restore();
    },
  };

  /* ---------- 10. Reklama produktu: tekst + zdjęcie + logo (Mushi) ---------- */
  const featherCache = new Map();
  function featherPhoto(im, w, h) {
    const key = im.src + w + 'x' + h; let c = featherCache.get(key); if (c) return c;
    c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.drawImage(im, 0, 0, w, h);
    const m = document.createElement('canvas'); m.width = w; m.height = h; const mx = m.getContext('2d');
    mx.filter = 'blur(' + Math.round(w * 0.085) + 'px)'; mx.fillStyle = '#fff'; const ins = w * 0.10; rr(mx, ins, ins, w - 2 * ins, h - 2 * ins, w * 0.16); mx.fill();
    x.globalCompositeOperation = 'destination-in'; x.drawImage(m, 0, 0); featherCache.set(key, c); return c;
  }
  TPL.productAd = {
    label: 'Reklama produktu (Mushi)',
    desc: 'Tekst słowo po słowie + zdjęcie produktu, pierścienie, logo (7 s)',
    dur: 7,
    defaults: {
      text: 'Kiedy zaczynam pracę,\nbiorę *żelka* i włączam sobie\ntaki tryb pełnego _skupienia_\ni _odprężenia._',
      photo: '', logo: '', bgTop: '#e4c476', bgBot: '#f8e5a9', ink: '#14110d', acc1: '#963211', acc2: '#285c2c', font: 'DM Sans', skin: 'squishy',
    },
    fields: [
      { k: 'text', l: 'Tekst (*akcent 1*, _akcent 2_)', t: 'textarea' },
      { k: 'photo', l: 'Zdjęcie produktu', t: 'image' }, { k: 'logo', l: 'Logo (czarne PNG)', t: 'image' },
      { k: 'bgTop', l: 'Tło góra', t: 'color' }, { k: 'bgBot', l: 'Tło dół', t: 'color' },
      { k: 'ink', l: 'Tekst', t: 'color' }, { k: 'acc1', l: 'Akcent 1', t: 'color' }, { k: 'acc2', l: 'Akcent 2', t: 'color' },
    ],
    box() { return { w: 1920, h: 1080 }; },
    draw(ctx, p, lt) {
      const W = 1920, H = 1080, X = x => x - W / 2, Y = y => y - H / 2;
      ctx.save(); ctx.beginPath(); ctx.rect(-W / 2, -H / 2, W, H); ctx.clip();
      const g = ctx.createLinearGradient(0, -H / 2, 0, H / 2); g.addColorStop(0, p.bgTop); g.addColorStop(1, p.bgBot); ctx.fillStyle = g; ctx.fillRect(-W / 2, -H / 2, W, H);
      // cząsteczki
      const r = rngSeed(11); ctx.fillStyle = '#fffae4';
      const calm = 1 - 0.55 * sm3((lt - 3.3) / 1.5);
      for (let i = 0; i < 70; i++) {
        const px = r() * W, py = r() * H, ps = 1.8 + r() * 2.7, pv = 10 + r() * 22, pa = 0.22 + r() * 0.33, ph = r() * 6.28;
        const y = (((py - pv * calm * lt) % H) + H) % H, x = px + 18 * Math.sin(lt * 0.6 + ph);
        let al = pa * eo3((lt - 0.2 - i * 0.01) / 1.0) * (0.75 + 0.25 * Math.sin(lt * 1.3 + ph)); if (x > 100 && x < 1400 && y > 230 && y < 800) al *= 0.4;
        ctx.globalAlpha = al; ctx.beginPath(); ctx.arc(X(x), Y(y), ps, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // zdjęcie + pierścienie
      const T0 = 1.45, pr = (lt - T0) / 0.9, GX = 1570, GY = 540;
      const im = getImg(p.photo);
      if (lt > 3.3) for (let k = 0; k < 8; k++) {
        const q = (lt - (3.3 + k * 1.15)) / 3.4; if (q <= 0 || q >= 1) continue;
        ctx.strokeStyle = 'rgba(255,249,226,' + (0.30 * Math.pow(1 - q, 1.4) * sm3((lt - 3.3) / 0.6)) + ')'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(X(GX), Y(GY), 200 + eo3(q) * 460, 0, 7); ctx.stroke();
      }
      if (pr > 0 && im) {
        const a = eo3((lt - T0) / 0.55), sc = (0.90 + 0.10 * eo3(pr)) * (lt > T0 + 1 ? 1 + 0.012 * Math.sin(2 * Math.PI * (lt - T0) / 3.2) : 1);
        const flo = lt > T0 + 1 ? 6 * Math.sin(2 * Math.PI * (lt - T0) / 4.0) : 0, rot = pr < 1 ? 3.5 * Math.exp(-5 * c01(pr)) * Math.sin(10 * c01(pr)) : 0;
        const pw = 703, ph = Math.round(703 * im.naturalHeight / im.naturalWidth), fc = featherPhoto(im, pw, ph);
        ctx.save(); ctx.globalAlpha = a; ctx.translate(X(GX), Y(GY + flo)); ctx.rotate(rot * Math.PI / 180); ctx.scale(sc, sc); ctx.drawImage(fc, -pw / 2, -ph / 2); ctx.restore();
      }
      // tekst
      const lines = markupLines(p.text);
      const size = fitSize(ctx, lines, p.font, 92, 1230, 600);
      ctx.font = F(p.font, size, 600); const sp = ctx.measureText(' ').width, LHs = size * 1.32, top = 520 - LHs * (lines.length - 1) / 2;
      const LS = [0.40, 1.45, 3.20, 4.40]; let last = null;
      lines.forEach((L, li) => { let x = 130; const base = top + li * LHs + size * 0.35, ls = LS[li] != null ? LS[li] : 0.4 + li * 1.1;
        L.forEach((w, wi) => { const wd = ctx.measureText(w.t).width, pp = eo3((lt - (ls + wi * 0.12)) / 0.9);
          if (pp > 0) { ctx.save(); ctx.globalAlpha = pp; ctx.fillStyle = w.a === 1 ? p.acc1 : w.a === 2 ? p.acc2 : p.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(w.t, X(x), Y(base + (1 - pp) * 34)); ctx.restore(); }
          if (li === lines.length - 1 && wi === L.length - 1) last = { x, w: wd, base };
          x += wd + sp; }); });
      const u = eo3((lt - 5.2) / 1.0);
      if (u > 0 && last) { ctx.strokeStyle = p.acc2; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.beginPath(); for (let i = 0; i <= 60; i++) { const k = i / 60; if (k > u) break; const px = X(last.x + last.w * k), py = Y(last.base + 26) + Math.sin(k * 9 - lt * 1.6) * 6; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
      // logo
      const lg = getImg(p.logo), la = eo3((lt - 5.6) / 0.9);
      if (la > 0) { ctx.save(); ctx.globalAlpha = la; if (lg) { const lh = 88, lw = lh * lg.naturalWidth / lg.naturalHeight; ctx.drawImage(lg, X(130), Y(905 + (1 - la) * 16), lw, lh); } else { ctx.fillStyle = p.ink; ctx.font = F(p.font, 80, 800); ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText('mushi', X(130), Y(905)); } ctx.restore(); }
      ctx.restore();
    },
  };

  /* ================= WYJADACZE (kanał kulinarny) – płaski, "dorosły" styl ================= */
  const WY = { pap: '#fff2d8', ink: '#161312', red: '#d50c32', lime: '#defa3d' };
  const WY_COLORS = [
    { k: 'bg', l: 'Tło paska (Tusz)', t: 'color' },
    { k: 'text', l: 'Tekst (Papier)', t: 'color' },
    { k: 'accent', l: 'Akcent (Limonka)', t: 'color' },
    { k: 'red', l: 'Czerwony (Papryka)', t: 'color' },
    { k: 'dim', l: 'Wygaszone elementy', t: 'color' },
  ];
  const WY_DEF = { bg: WY.ink, text: WY.pap, accent: WY.lime, red: '#ff4152', dim: '#5e5851', font: 'Anton', bodyFont: 'Geom', skin: 'wyjadacze', outline: false };
  const oQ = x => 1 - Math.pow(1 - x, 5);
  function wyText(ctx, text, x, cy, font, size, w, col, align = 'left') {
    ctx.font = F(font, size, w); ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
    const m = ctx.measureText(text || 'H');
    const a = m.actualBoundingBoxAscent || size * 0.72, d = m.actualBoundingBoxDescent || 0;
    ctx.fillStyle = col; ctx.fillText(text, x, cy + (a - d) / 2);
    return m.width;
  }
  function wyW(text, font, size, w) { mctx.font = F(font, size, w); return mctx.measureText(text || '').width; }
  function wyFit(text, font, size, w, max) { const m = wyW(text, font, size, w); return m > max ? size * max / m : size; }
  function wyPill(ctx, x, y, w, h, fill, outline, lw = 5) { rr(ctx, x, y, w, h, h / 2); ctx.fillStyle = fill; ctx.fill(); if (outline) { ctx.lineWidth = lw; ctx.strokeStyle = outline; ctx.stroke(); } }
  function wyCover(ctx, im, x, y, w, h) {
    const r = Math.max(w / im.naturalWidth, h / im.naturalHeight), iw = im.naturalWidth * r, ih = im.naturalHeight * r;
    ctx.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  }
  function wyItems(txt) {
    return String(txt || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      const m = l.split(/\s*[|;]\s*|\s+[–—-]\s+/);
      return { name: (m[0] || '').trim(), amt: (m.slice(1).join(' ') || '').trim() };
    });
  }
  const wyUp = (p, s) => (p.upper ? String(s || '').toLocaleUpperCase('pl') : String(s || ''));
  // sygnet "C" z zębami; open = kąt otwarcia paszczy (rad)
  // sygnet Wyjadaczy (wektor z logo; wysokość 2 jednostki, środek w 0,0)
  const WY_SYG = new Path2D('M-.0015 .9985C-.0127 .9978 -.0319 .9961 -.0443 .9948C-.3463 .9628 -.6141 .7894 -.7744 .5219C-.7918 .4929 -.8232 .4311 -.8361 .4006C-.9089 .2281 -.9333 .0394 -.9068 -.1464C-.8706 -.4013 -.7386 -.6328 -.5390 -.7915C-.3969 -.9045 -.2296 -.9739 -.0511 -.9939C.3382 -1.0376 .7145 -.8375 .9045 -.4857C.9108 -.4742 .9159 -.4640 .9159 -.4630C.9159 -.4621 .9029 -.4568 .8870 -.4513C.6512 -.3694 .5714 -.3422 .5709 -.3435C.5699 -.3467 .5469 -.3785 .5337 -.3949C.4680 -.4770 .3833 -.5400 .2876 -.5781C.1729 -.6237 .0485 -.6320 -.0706 -.6022C-.1555 -.5809 -.2361 -.5399 -.3044 -.4832C-.3256 -.4656 -.3599 -.4317 -.3790 -.4092C-.4624 -.3112 -.5114 -.1953 -.5258 -.0623C-.5284 -.0386 -.5284 .0386 -.5258 .0623C-.5130 .1804 -.4729 .2850 -.4050 .3769C-.3681 .4268 -.3159 .4775 -.2638 .5140C-.0901 .6360 .1366 .6536 .3281 .5601C.4001 .5249 .4683 .4723 .5186 .4133C.5251 .4056 .5312 .3994 .5322 .3994C.5332 .3994 .5508 .4058 .5714 .4136C.6517 .4440 .8088 .5033 .8423 .5158C.8617 .5231 .8779 .5293 .8783 .5296C.8800 .5309 .8486 .5786 .8270 .6074C.6589 .8322 .4135 .9707 .1381 .9963C.1087 .9991 .0271 1.0003 -.0015 .9985ZM.0352 .5766C-.0264 .5723 -.0935 .5563 -.1426 .5342C-.1550 .5286 -.1607 .5210 -.1607 .5100C-.1607 .5074 -.1546 .4799 -.1471 .4489C-.1354 .4001 -.1327 .3908 -.1269 .3789C-.1164 .3575 -.1021 .3465 -.0782 .3415C-.0689 .3396 -.0544 .3393 .0141 .3397C.0949 .3401 .0954 .3401 .1039 .3435C.1218 .3508 .1348 .3680 .1381 .3889C.1402 .4025 .1401 .5441 .1380 .5541C.1359 .5640 .1297 .5711 .1205 .5743C.1118 .5772 .0632 .5786 .0352 .5766ZM.2047 .5614C.1988 .5597 .1926 .5526 .1914 .5461C.1909 .5435 .1907 .5105 .1910 .4730C.1914 .4061 .1915 .4045 .1948 .3963C.1992 .3855 .2065 .3770 .2157 .3721C.2294 .3648 .2355 .3641 .2898 .3641C.3447 .3641 .3488 .3646 .3620 .3734C.3748 .3818 .3803 .3948 .3899 .4389C.3962 .4675 .3966 .4707 .3949 .4765C.3925 .4848 .3842 .4926 .3640 .5052C.3220 .5317 .2761 .5501 .2277 .5600C.2114 .5634 .2115 .5634 .2047 .5614ZM-.4414 -.0713C-.4693 -.0755 -.4740 -.0815 -.4684 -.1051C-.4575 -.1510 -.4364 -.2060 -.4133 -.2484C-.3998 -.2733 -.3912 -.2861 -.3853 -.2897C-.3785 -.2939 -.3688 -.2937 -.3610 -.2893C-.3492 -.2825 -.2957 -.2399 -.2863 -.2297C-.2614 -.2028 -.2562 -.1724 -.2710 -.1404C-.2881 -.1034 -.3271 -.0775 -.3760 -.0707C-.3912 -.0686 -.4254 -.0689 -.4414 -.0713ZM-.1286 -.2554C-.1479 -.2586 -.1684 -.2694 -.1852 -.2852C-.1983 -.2975 -.2887 -.4019 -.2949 -.4119C-.3011 -.4219 -.3012 -.4320 -.2952 -.4410C-.2908 -.4475 -.2739 -.4622 -.2526 -.4780C-.1940 -.5215 -.1146 -.5552 -.0422 -.5674C-.0188 -.5714 -.0105 -.5714 -.0030 -.5676C.0085 -.5617 .0092 -.5592 .0257 -.4735C.0338 -.4309 .0413 -.3900 .0421 -.3827C.0439 -.3682 .0422 -.3476 .0384 -.3368C.0278 -.3065 .0047 -.2853 -.0338 -.2704C-.0708 -.2561 -.1027 -.2511 -.1286 -.2554ZM.2057 -.3018C.1578 -.3055 .1288 -.3214 .1142 -.3519C.1069 -.3671 .1073 -.3653 .0863 -.4640C.0676 -.5518 .0667 -.5587 .0730 -.5671C.0805 -.5771 .0910 -.5784 .1299 -.5743C.2344 -.5632 .3261 -.5245 .4060 -.4577C.4248 -.4420 .4285 -.4322 .4215 -.4172C.4174 -.4084 .3549 -.3361 .3435 -.3269C.3243 -.3114 .3027 -.3046 .2645 -.3018C.2419 -.3002 .2272 -.3002 .2057 -.3018Z');
  function wyBiteIcon(ctx, R, col) {
    ctx.save(); ctx.scale(R, R); ctx.fillStyle = col; ctx.fill(WY_SYG); ctx.restore();
  }
  function wyStar(ctx, x, y, s, col, lw) {
    ctx.save(); ctx.translate(x, y); ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, r = i % 2 ? s * 0.28 : s; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.stroke(); ctx.restore();
  }
  function wyCrumbs(ctx, lt, t0, x, y, seed, cols) {
    const d = lt - t0; if (d < 0 || d > 0.7) return;
    const r = rng(seed);
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.15 - r() * Math.PI * 1.7 + Math.PI * 0.85, sp = 90 + r() * 140, sz = 5 + r() * 7, c = cols[i % cols.length];
      const px = x + Math.cos(a) * sp * d * 1.6, py = y + Math.sin(a) * sp * d * 1.6 + 260 * d * d;
      ctx.globalAlpha = 1 - P(d, 0.35, 0.7); ctx.fillStyle = c;
      ctx.save(); ctx.translate(px, py); ctx.rotate(r() * 6 + d * 8); ctx.fillRect(-sz / 2, -sz / 2, sz, sz * 0.8); ctx.restore();
    }
    ctx.restore();
  }
  const wyFade = (lt, dur, len = 0.4) => 1 - E.inCubic(P(lt, dur - len, dur));

  /* ---------- W0. GRYZY (ocena) ---------- */
  TPL.wyBite = {
    label: 'Gryzy (ocena)',
    desc: 'Wyjadacze: pasek z ugryzieniami 0–5, przy maksie limonkowe wypełnienie i korona',
    dur: 5,
    defaults: Object.assign({}, WY_DEF, { score: 5, max: 5, stagger: 0.16, showNumber: true, crown: true, sparkles: true, crumbs: true }),
    fields: [
      SKIN_OPT,
      { k: 'score', l: 'Ile gryzów', t: 'num', min: 0, max: 10, step: 1 },
      { k: 'max', l: 'Na ile (max)', t: 'num', min: 1, max: 10, step: 1 },
      { k: 'stagger', l: 'Odstęp między gryzami (s)', t: 'num', min: 0.05, max: 1, step: 0.01 },
      { k: 'showNumber', l: 'Wynik liczbowy (np. 4/5)', t: 'bool' },
      { k: 'crown', l: 'Przy maksie: wypełnienie + korona', t: 'bool' },
      { k: 'sparkles', l: 'Gwiazdki przy maksie', t: 'bool' },
      { k: 'crumbs', l: 'Okruszki przy gryzie', t: 'bool' },
      ...WY_COLORS,
      { k: 'outline', l: 'Ciemny obrys paska', t: 'bool' },
      { k: 'font', l: 'Czcionka wyniku', t: 'select', o: FONT_OPTS },
    ],
    layout(p) {
      const n = clamp(Math.round(p.max), 1, 10), sc = clamp(Math.round(p.score), 0, n);
      const R = 46, gap = 30, pad = 44, H = 150, nfs = 118, sfs = 58;
      const numW = p.showNumber ? wyW(String(sc), p.font, nfs, 0) + 26 + wyW(String(n), p.font, sfs, 0) + 26 : 0;
      const iconsW = n * R * 2 + (n - 1) * gap;
      const W = pad + iconsW + (p.showNumber ? 40 + 4 + 34 + numW : 0) + pad;
      return { n, sc, R, gap, pad, H, nfs, sfs, numW, iconsW, W };
    },
    box(p) { const L = this.layout(p); return { w: L.W + 120, h: L.H + 200, oy: -20 }; },
    natural(p) { return Math.ceil((0.45 + clamp(Math.round(p.score), 0, 10) * p.stagger + 3.4) * 10) / 10; },
    draw(ctx, p, lt, dur, env) {
      const L = this.layout(p), seed = hash(env.id || 'bite');
      const fade = wyFade(lt, dur), a0 = E.outCubic(P(lt, 0, 0.3));
      if (fade <= 0 || a0 <= 0) return;
      const x0 = -L.W / 2, y0 = -L.H / 2;
      const tBite = i => 0.42 + i * p.stagger, tLast = L.sc ? tBite(L.sc - 1) : 0.3;
      const tNum = tLast + 0.28, full = p.crown && L.sc === L.n, tW = tNum + 0.35, wipe = full ? oQ(P(lt, tW, tW + 0.5)) : 0;
      ctx.save(); ctx.globalAlpha *= fade * Math.min(1, a0 * 1.4);
      const sc = (0.94 + 0.06 * a0) * (1 - 0.05 * (1 - fade)); ctx.scale(sc, sc);
      // zawartość paska w danym trybie (lit = limonkowa wersja)
      const content = lit => {
        const bg = lit ? p.accent : p.bg;
        wyPill(ctx, x0, y0, L.W, L.H, bg, lit || p.outline ? p.bg : null, 6);
        for (let i = 0; i < L.n; i++) {
          const cx = x0 + L.pad + L.R + i * (L.R * 2 + L.gap), tb = tBite(i), bitten = i < L.sc && lt >= tb;
          const ia = E.outCubic(P(lt, 0.12 + i * 0.04, 0.4 + i * 0.04)); if (ia <= 0) continue;
          let open = 0.62, sx = 1, sy = 1;
          if (i < L.sc) {
            const d = lt - tb;
            if (d > -0.12 && d < 0.3) { const k = d < 0 ? 1 - Math.abs(d) / 0.12 : 1 - d / 0.3; sx = 1 + 0.18 * Math.max(0, k); sy = 1 - 0.24 * Math.max(0, k); }
          }
          const col = lit ? p.bg : bitten ? p.accent : p.dim;
          ctx.save(); ctx.globalAlpha *= ia; ctx.translate(cx, 0); ctx.scale(sx * (0.85 + 0.15 * ia), sy * (0.85 + 0.15 * ia)); wyBiteIcon(ctx, L.R, col); ctx.restore();
        }
        if (p.showNumber) {
          const sx = x0 + L.pad + L.iconsW + 40;
          ctx.fillStyle = lit ? p.bg : p.dim; ctx.globalAlpha *= 0.9; ctx.fillRect(sx, -L.H * 0.27, 4, L.H * 0.54); ctx.globalAlpha /= 0.9;
          const na = oQ(P(lt, tNum, tNum + 0.4));
          if (na > 0) {
            ctx.save(); ctx.beginPath(); ctx.rect(sx + 6, y0, L.W, L.H); ctx.clip(); ctx.translate(0, (1 - na) * 70);
            const nx = sx + 34, col = lit ? p.bg : L.sc === 0 ? p.red : p.accent;
            const w1 = wyText(ctx, String(L.sc), nx, 2, p.font, L.nfs, 0, col, 'left');
            ctx.strokeStyle = lit ? p.bg : p.dim; ctx.lineWidth = 5; ctx.lineCap = 'round';
            ctx.globalAlpha *= lit ? 0.45 : 1;
            ctx.beginPath(); ctx.moveTo(nx + w1 + 10, 34); ctx.lineTo(nx + w1 + 30, -30); ctx.stroke();
            ctx.globalAlpha /= lit ? 0.45 : 1;
            wyText(ctx, String(L.n), nx + w1 + 36, 22, p.font, L.sfs, 0, lit ? p.bg : p.text, 'left');
            ctx.restore();
          }
        }
      };
      content(false);
      if (full && wipe > 0) {
        const sk = L.H * 0.45, wx = x0 - sk - 90 + (L.W + sk + 180) * wipe, band = 70 * (1 - P(wipe, 0.85, 1));
        ctx.save(); ctx.beginPath(); ctx.moveTo(x0 - sk - 200, y0 - 20); ctx.lineTo(wx + sk, y0 - 20); ctx.lineTo(wx - sk, y0 + L.H + 20); ctx.lineTo(x0 - sk - 200, y0 + L.H + 20); ctx.closePath(); ctx.clip();
        content(true); ctx.restore();
        if (band > 1) {
          ctx.save(); rr(ctx, x0, y0, L.W, L.H, L.H / 2); ctx.clip();
          ctx.beginPath(); ctx.moveTo(wx + sk, y0); ctx.lineTo(wx + sk + band, y0); ctx.lineTo(wx - sk + band, y0 + L.H); ctx.lineTo(wx - sk, y0 + L.H); ctx.closePath(); ctx.fillStyle = p.text; ctx.fill(); ctx.restore();
        }
      }
      // okruszki (poza clipem, nad paskiem)
      if (p.crumbs) for (let i = 0; i < L.sc; i++) { const cx = x0 + L.pad + L.R + i * (L.R * 2 + L.gap); wyCrumbs(ctx, lt, tBite(i), cx + L.R * 0.6, -6, seed + i * 13, [p.red, p.accent, p.text]); }
      // korona + gwiazdki
      if (full) {
        const tc = tW + 0.38, ca = P(lt, tc, tc + 0.4);
        if (ca > 0) {
          const cx = x0 + L.W - 64, cy = y0 - 30, s = E.outBack(ca, 1.6);
          ctx.save(); ctx.translate(cx, cy); ctx.rotate(0.2); ctx.scale(s, s); ctx.globalAlpha *= Math.min(1, ca * 2);
          ctx.beginPath(); ctx.moveTo(-58, 30); ctx.lineTo(-66, -40); ctx.lineTo(-28, -10); ctx.lineTo(0, -56); ctx.lineTo(28, -10); ctx.lineTo(66, -40); ctx.lineTo(58, 30); ctx.closePath();
          ctx.lineJoin = 'round'; ctx.fillStyle = p.accent; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = p.bg; ctx.stroke();
          ctx.save(); ctx.translate(0, 4); ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, r = i % 2 ? 5 : 15; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fillStyle = p.bg; ctx.fill(); ctx.restore();
          ctx.restore();
        }
        if (p.sparkles) {
          const pts = [[-0.62, -0.72, 26], [0.55, -0.62, 18], [0.86, -0.25, 14], [-0.95, 0.58, 16], [0.05, 0.9, 20], [-0.2, -0.85, 12], [0.95, 0.4, 13]];
          pts.forEach(([u, v, s], i) => {
            const t0 = tW + 0.15 + i * 0.09, d = lt - t0; if (d < 0 || d > 1.3) return;
            const k = Math.sin(Math.PI * clamp(d / 1.3, 0, 1));
            ctx.save(); ctx.globalAlpha *= k; wyStar(ctx, u * (L.W / 2 + 30), v * (L.H / 2 + 40), s * (0.6 + 0.4 * k), p.bg, 4); ctx.restore();
          });
        }
      }
      ctx.restore();
    },
  };

  /* ---------- W1. SKŁAD (lista składników) ---------- */
  TPL.wyList = {
    label: 'Skład (lista składników)',
    desc: 'Wyjadacze: etykieta + ciemne paski ze składnikami i ilościami',
    dur: 6,
    defaults: Object.assign({}, WY_DEF, {
      title: 'SKŁAD', items: 'Mąka pszenna | 500 g\nMasło | 200 g\nJajka | 3 szt.\nCukier | 120 g\nSól | szczypta',
      numbers: true, stagger: 0.14, width: 860, upper: true,
    }),
    fields: [
      SKIN_OPT,
      { k: 'title', l: 'Etykieta (puste = brak)', t: 'text' },
      { k: 'items', l: 'Składniki – każdy w nowej linii, ilość po | (np. Masło | 200 g)', t: 'textarea' },
      { k: 'numbers', l: 'Numerki', t: 'bool' },
      { k: 'upper', l: 'WIELKIE LITERY', t: 'bool' },
      { k: 'stagger', l: 'Odstęp między wejściami (s)', t: 'num', min: 0.03, max: 1.5, step: 0.01 },
      { k: 'width', l: 'Szerokość pasków', t: 'num', min: 500, max: 1600, step: 10 },
      ...WY_COLORS,
      { k: 'outline', l: 'Ciemny obrys (na jasne tło)', t: 'bool' },
      { k: 'font', l: 'Czcionka numerków', t: 'select', o: FONT_OPTS },
      { k: 'bodyFont', l: 'Czcionka tekstu', t: 'select', o: FONT_OPTS },
    ],
    layout(p) {
      const it = wyItems(p.items), rowH = 88, gap = 14, tH = p.title ? 86 : 0;
      return { it, rowH, gap, tH, W: p.width, H: tH + it.length * (rowH + gap) - (it.length ? gap : 0) };
    },
    box(p) { const L = this.layout(p); return { w: L.W + 60, h: L.H + 60 }; },
    natural(p) { const n = wyItems(p.items).length; return Math.ceil((0.5 + n * p.stagger + 3.2) * 10) / 10; },
    draw(ctx, p, lt, dur) {
      const L = this.layout(p), n = L.it.length, x0 = -L.W / 2, y0 = -L.H / 2;
      const outT = i => dur - 0.5 + (n - 1 - i) * Math.min(0.05, 0.3 / Math.max(1, n));
      if (p.title) {
        const a = oQ(P(lt, 0, 0.45)), o = P(lt, dur - 0.3, dur);
        if (a > 0 && o < 1) {
          const t = wyUp(p, p.title), fs = 34, tw = wyW(t, p.bodyFont, fs, 800) + 56 + (ctx.letterSpacing !== undefined ? t.length * 4 : 0), th = 62;
          ctx.save(); ctx.globalAlpha *= (1 - o);
          ctx.beginPath(); ctx.rect(x0 - 10, y0 - 10, (tw + 20) * a, th + 20); ctx.clip();
          wyPill(ctx, x0, y0, tw, th, p.accent, p.outline ? p.bg : null, 5);
          if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
          wyText(ctx, t, x0 + 28, y0 + th / 2 + 1, p.bodyFont, fs, 800, p.bg, 'left');
          if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
          ctx.restore();
        }
      }
      L.it.forEach((r, i) => {
        const tin = 0.22 + i * p.stagger, a = oQ(P(lt, tin, tin + 0.55)); if (a <= 0) return;
        const o = E.inCubic(P(lt, outT(i), outT(i) + 0.35)); if (o >= 1) return;
        const y = y0 + L.tH + i * (L.rowH + L.gap), cy = y + L.rowH / 2;
        ctx.save(); ctx.beginPath(); ctx.rect(x0 - 10, y - 10, (L.W + 20) * a * (1 - o), L.rowH + 20); ctx.clip();
        wyPill(ctx, x0, y, L.W, L.rowH, p.bg, p.outline ? p.bg : null);
        const ca = E.outCubic(P(lt, tin + 0.12, tin + 0.5));
        ctx.globalAlpha *= ca; ctx.translate((1 - ca) * -24, 0);
        let tx = x0 + 40;
        if (p.numbers) {
          const num = String(i + 1).padStart(2, '0'), nfs = wyFit('00', p.font, 46, 0, 64), nw = wyW(num, p.font, nfs, 0);
          wyText(ctx, num, tx, cy + 1, p.font, nfs, 0, p.accent, 'left');
          ctx.fillStyle = p.dim; ctx.fillRect(tx + nw + 16, cy - 20, 3, 40);
          tx += nw + 42;
        }
        const amt = wyUp(p, r.amt), afs = 40, aw = amt ? wyW(amt, p.bodyFont, afs, 800) : 0;
        const fs = L.it.reduce((m, rr2) => { const a2 = wyUp(p, rr2.amt), need = wyW(wyUp(p, rr2.name), p.bodyFont, 42, 800) + (a2 ? wyW(a2, p.bodyFont, 40, 800) * 42 / 40 + 50 : 30), room = L.W - (tx - x0) - 40; return Math.min(m, 42 * Math.min(1, room / need)); }, 42);
        wyText(ctx, wyUp(p, r.name), tx, cy, p.bodyFont, fs, 800, p.text, 'left');
        if (amt) wyText(ctx, amt, x0 + L.W - 40, cy, p.bodyFont, Math.min(afs, fs), 800, p.accent, 'right');
        ctx.restore();
      });
    },
  };

  /* ---------- W2. POJEDYNCZY SKŁADNIK ---------- */
  TPL.wyItem = {
    label: 'Składnik (pojedynczy pasek)',
    desc: 'Wyjadacze: ciemny pasek z nazwą i ilością w limonkowej pigułce, opcjonalnie zdjęcie',
    dur: 4,
    defaults: Object.assign({}, WY_DEF, { name: 'Masło', note: 'niesolone, 82%', amount: '200 g', photo: '', upper: true }),
    fields: [
      SKIN_OPT,
      { k: 'name', l: 'Składnik', t: 'text' },
      { k: 'note', l: 'Dopisek pod spodem (puste = brak)', t: 'text' },
      { k: 'amount', l: 'Ilość (puste = brak)', t: 'text' },
      { k: 'photo', l: 'Zdjęcie / piktogram w kółku (opcjonalnie)', t: 'image' },
      { k: 'upper', l: 'WIELKIE LITERY', t: 'bool' },
      ...WY_COLORS,
      { k: 'outline', l: 'Ciemny obrys (na jasne tło)', t: 'bool' },
      { k: 'font', l: 'Czcionka ilości', t: 'select', o: FONT_OPTS },
      { k: 'bodyFont', l: 'Czcionka nazwy', t: 'select', o: FONT_OPTS },
    ],
    layout(p) {
      const name = wyUp(p, p.name), note = p.note || '', amt = wyUp(p, p.amount);
      const H = 132, ph = p.photo ? 104 : 0;
      const fs = wyFit(name, p.bodyFont, note ? 50 : 56, 800, 900), nw = wyW(name, p.bodyFont, fs, 800), ntw = note ? wyW(note, p.bodyFont, 30, 700) : 0;
      const afs = 58, aw = amt ? wyW(amt, p.font, afs, 0) + 56 : 0;
      const tx = ph ? 14 + ph + 28 : 52;
      const W = tx + Math.max(nw, ntw) + 44 + (amt ? aw + 14 : 10);
      return { name, note, amt, H, ph, fs, afs, aw, tx, W };
    },
    box(p) { const L = this.layout(p); return { w: L.W + 60, h: L.H + 60 }; },
    natural() { return 4; },
    draw(ctx, p, lt, dur) {
      const L = this.layout(p), fade = wyFade(lt, dur, 0.35);
      const a = oQ(P(lt, 0, 0.55)); if (a <= 0 || fade <= 0) return;
      const x0 = -L.W / 2, y0 = -L.H / 2, cy = 0;
      ctx.save(); ctx.globalAlpha *= fade;
      ctx.beginPath(); ctx.rect(x0 - 10, y0 - 10, (L.W + 20) * a * (0.3 + 0.7 * fade), L.H + 20); ctx.clip();
      wyPill(ctx, x0, y0, L.W, L.H, p.bg, p.outline ? p.bg : null);
      if (L.ph) {
        const R = L.ph / 2, cx = x0 + 14 + R, ia = E.outCubic(P(lt, 0.15, 0.5));
        const im = getImg(p.photo);
        ctx.save(); ctx.globalAlpha *= ia; ctx.translate(cx, cy); ctx.scale(0.8 + 0.2 * ia, 0.8 + 0.2 * ia);
        ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fillStyle = p.text; ctx.fill();
        if (im) { ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R - 6, 0, Math.PI * 2); ctx.clip(); wyCover(ctx, im, -R, -R, R * 2, R * 2); ctx.restore(); }
        ctx.beginPath(); ctx.arc(0, 0, R - 3, 0, Math.PI * 2); ctx.lineWidth = 6; ctx.strokeStyle = p.accent; ctx.stroke();
        ctx.restore();
      }
      const ta = E.outCubic(P(lt, 0.22, 0.6));
      ctx.save(); ctx.globalAlpha *= ta; ctx.translate((1 - ta) * -24, 0);
      if (L.note) { wyText(ctx, L.name, x0 + L.tx, cy - 20, p.bodyFont, L.fs, 800, p.text, 'left'); wyText(ctx, L.note, x0 + L.tx, cy + 32, p.bodyFont, 30, 700, mix(p.text, p.bg, 0.4), 'left'); }
      else wyText(ctx, L.name, x0 + L.tx, cy, p.bodyFont, L.fs, 800, p.text, 'left');
      ctx.restore();
      if (L.amt) {
        const ba = E.outBack(P(lt, 0.45, 0.8), 1.5), bh = L.H - 28, bw = L.aw, bx = x0 + L.W - 14 - bw;
        if (ba > 0) {
          ctx.save(); ctx.translate(bx + bw / 2, cy); ctx.scale(ba, ba);
          wyPill(ctx, -bw / 2, -bh / 2, bw, bh, p.accent);
          wyText(ctx, L.amt, 0, 2, p.font, L.afs, 0, p.bg, 'center');
          ctx.restore();
        }
      }
      ctx.restore();
    },
  };

  /* ---------- W3. INSTAGRAM ---------- */
  TPL.wyInsta = {
    label: 'Instagram (profil + obserwuj)',
    desc: 'Wyjadacze: ciemny pasek z awatarem, @nickiem i przyciskiem Obserwuj',
    dur: 5,
    defaults: Object.assign({}, WY_DEF, {
      handle: '@nie_czytelny_', label: 'INSTAGRAM', avatar: '', showBtn: true, btn: 'OBSERWUJ', btnDone: 'OBSERWUJESZ', showCursor: false, cps: 24, typing: true,
    }),
    fields: [
      SKIN_OPT,
      { k: 'handle', l: 'Nick (np. @maciek.pela)', t: 'text' },
      { k: 'avatar', l: 'Awatar (zdjęcie profilowe)', t: 'image' },
      { k: 'label', l: 'Napis nad nickiem (puste = brak)', t: 'text' },
      { k: 'typing', l: 'Nick się wpisuje', t: 'bool' },
      { k: 'cps', l: 'Szybkość wpisywania (znaki/s)', t: 'num', min: 5, max: 80, step: 1 },
      { k: 'showBtn', l: 'Przycisk Obserwuj', t: 'bool' },
      { k: 'btn', l: 'Tekst przycisku', t: 'text' },
      { k: 'btnDone', l: 'Tekst po kliknięciu', t: 'text' },
      { k: 'showCursor', l: 'Kursor klika przycisk', t: 'bool' },
      ...WY_COLORS,
      { k: 'outline', l: 'Ciemny obrys (na jasne tło)', t: 'bool' },
      { k: 'bodyFont', l: 'Czcionka', t: 'select', o: FONT_OPTS },
    ],
    layout(p) {
      const H = 168, D = 128, hs = wyFit(p.handle, p.bodyFont, 52, 800, 760), hw = wyW(p.handle, p.bodyFont, hs, 800);
      const bfs = 28, bw = p.showBtn ? Math.max(wyW(p.btn, p.bodyFont, bfs, 800), wyW(p.btnDone + ' ✓', p.bodyFont, bfs, 800)) + 64 : 0;
      const lw = p.label ? wyW(p.label, p.bodyFont, 24, 800) + 50 : 0;
      const tx = 20 + D + 34, W = tx + Math.max(hw, lw) + 40 + (bw ? bw + 22 : 20);
      return { H, D, hs, hw, bfs, bw, tx, W };
    },
    box(p) { const L = this.layout(p); return { w: L.W + 80, h: L.H + 80 }; },
    natural(p) { return Math.ceil(((p.typing ? 0.5 + Array.from(p.handle || '').length / p.cps : 0.8) + (p.showBtn ? 1.2 : 0) + 2.2) * 10) / 10; },
    draw(ctx, p, lt, dur) {
      const L = this.layout(p), fade = wyFade(lt, dur, 0.35), a = oQ(P(lt, 0, 0.55));
      if (a <= 0 || fade <= 0) return;
      const x0 = -L.W / 2, y0 = -L.H / 2;
      ctx.save(); ctx.globalAlpha *= fade;
      ctx.save(); ctx.beginPath(); ctx.rect(x0 - 10, y0 - 10, (L.W + 20) * a, L.H + 20); ctx.clip();
      wyPill(ctx, x0, y0, L.W, L.H, p.bg, p.outline ? p.bg : null);
      // awatar
      const R = L.D / 2, cx = x0 + 20 + R, ia = E.outCubic(P(lt, 0.1, 0.45));
      ctx.save(); ctx.globalAlpha *= ia; ctx.translate(cx, 0); ctx.scale(0.85 + 0.15 * ia, 0.85 + 0.15 * ia);
      const ir = R - 12, im = getImg(p.avatar);
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, ir, 0, Math.PI * 2); ctx.clip();
      if (im) wyCover(ctx, im, -ir, -ir, ir * 2, ir * 2);
      else { ctx.fillStyle = p.red; ctx.fillRect(-ir, -ir, ir * 2, ir * 2); wyText(ctx, (String(p.handle || '?').replace(/^@/, '')[0] || '?').toLocaleUpperCase('pl'), 0, 2, p.bodyFont, ir * 0.9, 800, p.text, 'center'); }
      ctx.restore();
      const ring = E.inOut(P(lt, 0.25, 0.85));
      ctx.beginPath(); ctx.arc(0, 0, R - 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ring); ctx.lineWidth = 6; ctx.strokeStyle = p.accent; ctx.lineCap = 'round'; ctx.stroke();
      ctx.restore();
      const tx = x0 + L.tx, hy = p.label ? 18 : 0;
      if (p.label) {
        const la = E.outCubic(P(lt, 0.25, 0.55));
        ctx.save(); ctx.globalAlpha *= la; const g = 26, gy = -34;
        ctx.save(); ctx.translate(tx + g / 2, gy); ctx.lineWidth = 3.5; ctx.strokeStyle = p.dim; rr(ctx, -g / 2, -g / 2, g, g, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, g * 0.23, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(g * 0.27, -g * 0.27, 2, 0, Math.PI * 2); ctx.fillStyle = p.dim; ctx.fill(); ctx.restore();
        if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
        wyText(ctx, p.label, tx + g + 12, gy, p.bodyFont, 22, 800, mix(p.text, p.bg, 0.45), 'left');
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
        ctx.restore();
      }
      const chars = Array.from(p.handle || ''), t0 = 0.45, tEnd = p.typing ? t0 + chars.length / p.cps : t0 + 0.3;
      const shown = p.typing ? chars.slice(0, Math.floor(clamp((lt - t0) * p.cps, 0, chars.length))).join('') : p.handle;
      const ha = p.typing ? (lt >= t0 ? 1 : 0) : E.outCubic(P(lt, t0, t0 + 0.3));
      if (ha > 0) {
        ctx.save(); ctx.globalAlpha *= ha;
        const w = wyText(ctx, shown, tx, hy, p.bodyFont, L.hs, 800, p.text, 'left');
        if (p.typing && lt < tEnd + 0.5 && Math.floor(lt * 3) % 2 === 0) { ctx.fillStyle = p.accent; ctx.fillRect(tx + w + 6, hy - L.hs * 0.4, 5, L.hs * 0.8); }
        ctx.restore();
      }
      let btn = null;
      if (p.showBtn) {
        const tb = tEnd + 0.1, tc = tb + 0.75, bh = 70, bw = L.bw, bx = x0 + L.W - 22 - bw;
        const ba = oQ(P(lt, tb, tb + 0.4));
        if (ba > 0) {
          const done = lt >= tc, [px, py] = press(lt, tc, 0.5);
          ctx.save(); ctx.globalAlpha *= ba; ctx.translate(bx + bw / 2 + (1 - ba) * 30, 0); ctx.scale(px, py);
          wyPill(ctx, -bw / 2, -bh / 2, bw, bh, done ? mix(p.bg, p.text, 0.14) : p.accent);
          if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
          wyText(ctx, done ? p.btnDone + ' ✓' : p.btn, 0, 1, p.bodyFont, L.bfs, 800, done ? p.text : p.bg, 'center');
          if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
          ctx.restore();
          btn = { tb, tc, bx, bw, bh };
        }
      }
      ctx.restore();
      if (btn && p.showCursor) {
        const { tb, tc, bx, bw, bh } = btn;
        const pts = [[tb + 0.05, bx + bw + 120, 170], [tc - 0.08, bx + bw * 0.6, bh * 0.1], [tc + 0.3, bx + bw * 0.6, bh * 0.1], [tc + 0.9, bx + bw + 120, 190]];
        const [kx, ky] = path(lt, pts);
        ctx.save(); ctx.globalAlpha *= P(lt, tb, tb + 0.2) * (1 - P(lt, tc + 0.5, tc + 0.9)); cursor(ctx, kx, ky, 1, Math.abs(lt - tc) < 0.08); ctx.restore();
      }
      ctx.restore();
    },
  };

  function wyAvatar(ctx, src, r, label, p) {
    const im = getImg(src);
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
    if (im) wyCover(ctx, im, -r, -r, r * 2, r * 2);
    else { ctx.fillStyle = p.red; ctx.fillRect(-r, -r, r * 2, r * 2); wyText(ctx, (String(label || '?').replace(/^@/, '')[0] || '?').toLocaleUpperCase('pl'), 0, 2, p.bodyFont, r * 0.9, 800, p.text, 'center'); }
    ctx.restore();
  }
  function wyIcon(ctx, path, s, fill, stroke, lw) {
    ctx.save(); ctx.scale(s / 24, s / 24); ctx.translate(-12, -12);
    if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
    if (stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = lw * 24 / s; ctx.strokeStyle = stroke; ctx.stroke(path); }
    ctx.restore();
  }
  const wyNum = n => Math.round(n).toLocaleString('pl-PL').replace(/ /g, ' ');
  function wyCount(p, lt, t0, len) { return lerp(+p.from || 0, +p.to || 0, E.outCubic(P(lt, t0, t0 + len))); }
  // przewijane cyfry (licznik)
  function wyRoll(ctx, val, x, cy, font, fs, col, align) {
    const str = wyNum(val), frac = val - Math.floor(val);
    const w = wyW(str, font, fs, 0), sx = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    ctx.save(); ctx.beginPath(); ctx.rect(sx - 10, cy - fs * 0.62, w + 20 + fs, fs * 1.24); ctx.clip();
    const nxt = wyNum(Math.floor(val) + 1), k = E.inOut(clamp((frac - 0.5) * 2, 0, 1));
    let cx = sx;
    Array.from(str).forEach((ch, i) => {
      const cw = wyW(ch, font, fs, 0), last = i === str.length - 1 && /\d/.test(ch) && k > 0 && nxt.length === str.length;
      if (last) { wyText(ctx, ch, cx, cy - k * fs * 1.1, font, fs, 0, col, 'left'); wyText(ctx, nxt[i], cx, cy + (1 - k) * fs * 1.1, font, fs, 0, col, 'left'); }
      else wyText(ctx, ch, cx, cy, font, fs, 0, col, 'left');
      cx += cw;
    });
    ctx.restore();
    return w;
  }

  /* ---------- W4. SUBSKRYBUJ ---------- */
  TPL.wySub = {
    label: 'Subskrybuj (Wyjadacze)',
    desc: 'Wyjadacze: pasek z logo kanału, przycisk SUBSKRYBUJ i dzwonek',
    dur: 4.6,
    defaults: Object.assign({}, WY_DEF, { name: 'Wyjadacze', subs: '128 tys. subskrybentów', avatar: '', btn: 'SUBSKRYBUJ', btnDone: 'SUBSKRYBUJESZ', bell: true, showCursor: true }),
    fields: [
      SKIN_OPT,
      { k: 'name', l: 'Nazwa kanału', t: 'text' },
      { k: 'subs', l: 'Podpis (puste = brak)', t: 'text' },
      { k: 'avatar', l: 'Logo / awatar (puste = profilowe z zakładki)', t: 'image' },
      { k: 'btn', l: 'Tekst przycisku', t: 'text' },
      { k: 'btnDone', l: 'Tekst po kliknięciu', t: 'text' },
      { k: 'bell', l: 'Dzwonek', t: 'bool' },
      { k: 'showCursor', l: 'Kursor', t: 'bool' },
      ...WY_COLORS,
      { k: 'outline', l: 'Ciemny obrys (na jasne tło)', t: 'bool' },
      { k: 'bodyFont', l: 'Czcionka', t: 'select', o: FONT_OPTS },
    ],
    layout(p) {
      const H = 168, D = 128, nfs = wyFit(p.name, p.bodyFont, 50, 800, 640), nw = wyW(p.name, p.bodyFont, nfs, 800), sw = p.subs ? wyW(p.subs, p.bodyFont, 28, 700) : 0;
      const bfs = 30, bw = Math.max(wyW(p.btn, p.bodyFont, bfs, 800) + 8 * p.btn.length * 0, wyW(p.btnDone + ' ✓', p.bodyFont, bfs, 800)) + 76 + 2 * Math.max(p.btn.length, p.btnDone.length + 2);
      const bell = p.bell ? 92 : 0, tx = 20 + D + 34;
      return { H, D, nfs, bfs, bw, bell, tx, W: tx + Math.max(nw, sw) + 44 + bw + (bell ? bell + 12 : 0) + 22 };
    },
    box(p) { const L = this.layout(p); return { w: L.W + 80, h: L.H + 120, oy: 20 }; },
    natural() { return 4.6; },
    draw(ctx, p, lt, dur, env) {
      const L = this.layout(p), fade = wyFade(lt, dur, 0.35), a = oQ(P(lt, 0, 0.55));
      if (a <= 0 || fade <= 0) return;
      const x0 = -L.W / 2, y0 = -L.H / 2, tc = 1.45, tc2 = tc + 0.95;
      ctx.save(); ctx.globalAlpha *= fade;
      ctx.save(); ctx.beginPath(); ctx.rect(x0 - 10, y0 - 10, (L.W + 20) * a, L.H + 20); ctx.clip();
      wyPill(ctx, x0, y0, L.W, L.H, p.bg, p.outline ? p.bg : null);
      const R = L.D / 2, ia = E.outCubic(P(lt, 0.1, 0.45));
      ctx.save(); ctx.globalAlpha *= ia; ctx.translate(x0 + 20 + R, 0); ctx.scale(0.85 + 0.15 * ia, 0.85 + 0.15 * ia);
      if (getImg(p.avatar || env.avatar)) wyAvatar(ctx, p.avatar || env.avatar, R - 8, p.name, p);
      else { ctx.beginPath(); ctx.arc(0, 0, R - 8, 0, Math.PI * 2); ctx.fillStyle = p.accent; ctx.fill(); ctx.translate(2, 0); wyBiteIcon(ctx, (R - 8) * 0.62, p.bg); }
      ctx.restore();
      const ta = E.outCubic(P(lt, 0.25, 0.6)), tx = x0 + L.tx;
      ctx.save(); ctx.globalAlpha *= ta; ctx.translate((1 - ta) * -20, 0);
      if (p.subs) { wyText(ctx, p.name, tx, -20, p.bodyFont, L.nfs, 800, p.text, 'left'); wyText(ctx, p.subs, tx, 30, p.bodyFont, 28, 700, mix(p.text, p.bg, 0.45), 'left'); }
      else wyText(ctx, p.name, tx, 0, p.bodyFont, L.nfs, 800, p.text, 'left');
      ctx.restore();
      // przycisk
      const bh = 76, bx = x0 + L.W - 22 - (L.bell ? L.bell + 12 : 0) - L.bw, ba = oQ(P(lt, 0.4, 0.8));
      const done = lt >= tc, [px, py] = press(lt, tc, 0.5);
      if (ba > 0) {
        ctx.save(); ctx.globalAlpha *= ba; ctx.translate(bx + L.bw / 2 + (1 - ba) * 30, 0); ctx.scale(px, py);
        wyPill(ctx, -L.bw / 2, -bh / 2, L.bw, bh, done ? mix(p.bg, p.text, 0.14) : p.accent);
        if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
        wyText(ctx, done ? p.btnDone + ' ✓' : p.btn, 0, 1, p.bodyFont, L.bfs, 800, done ? p.text : p.bg, 'center');
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
        ctx.restore();
      }
      // dzwonek
      let bellX = 0;
      if (L.bell) {
        bellX = x0 + L.W - 22 - L.bell / 2;
        const bA = oQ(P(lt, tc + 0.1, tc + 0.5));
        if (bA > 0) {
          const on = lt >= tc2, [qx, qy] = press(lt, tc2, 0.5), d = lt - tc2;
          const swing = on && d < 1.1 ? Math.sin(d * 22) * 0.45 * Math.exp(-d * 3.5) : 0;
          ctx.save(); ctx.globalAlpha *= bA; ctx.translate(bellX, 0); ctx.scale(qx * (0.7 + 0.3 * bA), qy * (0.7 + 0.3 * bA));
          ctx.beginPath(); ctx.arc(0, 0, L.bell / 2, 0, Math.PI * 2); ctx.fillStyle = on ? p.accent : mix(p.bg, p.text, 0.14); ctx.fill();
          ctx.translate(0, -16); ctx.rotate(swing); ctx.translate(0, 16);
          wyIcon(ctx, ICON.bell, 50, on ? p.bg : p.text, null);
          ctx.restore();
          if (on && d < 0.6) { ctx.save(); ctx.globalAlpha *= 1 - P(d, 0.25, 0.6); ctx.strokeStyle = p.accent; ctx.lineWidth = 5; ctx.lineCap = 'round'; [-1, 1].forEach(sg => { for (let j = 0; j < 2; j++) { const r1 = L.bell / 2 + 12 + j * 14 + d * 30; ctx.beginPath(); ctx.arc(bellX, 0, r1, sg < 0 ? Math.PI * 1.1 : -Math.PI * 0.35, sg < 0 ? Math.PI * 1.35 : -Math.PI * 0.1); ctx.stroke(); } }); ctx.restore(); }
        }
      }
      ctx.restore();
      if (p.showCursor) {
        const pts = [[0.75, bx + L.bw + 140, 200], [tc - 0.08, bx + L.bw * 0.55, 12], [tc + 0.25, bx + L.bw * 0.55, 12]];
        if (L.bell) pts.push([tc2 - 0.08, bellX + 4, 10], [tc2 + 0.3, bellX + 4, 10], [tc2 + 0.9, bellX + 120, 190]); else pts.push([tc + 0.9, bx + L.bw + 120, 190]);
        const tEnd = L.bell ? tc2 : tc, [kx, ky] = path(lt, pts);
        ctx.save(); ctx.globalAlpha *= P(lt, 0.75, 0.95) * (1 - P(lt, tEnd + 0.45, tEnd + 0.85)); cursor(ctx, kx, ky, 1, Math.abs(lt - tc) < 0.08 || Math.abs(lt - tc2) < 0.08); ctx.restore();
      }
      ctx.restore();
    },
  };

  /* ---------- W5. ŁAPKA W GÓRĘ ---------- */
  TPL.wyLike = {
    label: 'Łapka w górę (Wyjadacze)',
    desc: 'Wyjadacze: pasek z łapką – klik, limonkowe wypełnienie i licznik',
    dur: 3.8,
    defaults: Object.assign({}, WY_DEF, { from: 0, to: 1200, label: 'ZOSTAW ŁAPKĘ', showCount: true, showCursor: true, crumbs: true }),
    fields: [
      SKIN_OPT,
      { k: 'label', l: 'Napis (puste = brak)', t: 'text' },
      { k: 'showCount', l: 'Licznik', t: 'bool' },
      { k: 'from', l: 'Licznik od', t: 'num', min: 0, max: 99999999, step: 1 },
      { k: 'to', l: 'Licznik do', t: 'num', min: 0, max: 99999999, step: 1 },
      { k: 'showCursor', l: 'Kursor', t: 'bool' },
      { k: 'crumbs', l: 'Okruszki przy kliknięciu', t: 'bool' },
      ...WY_COLORS,
      { k: 'outline', l: 'Ciemny obrys (na jasne tło)', t: 'bool' },
      { k: 'font', l: 'Czcionka licznika', t: 'select', o: FONT_OPTS },
      { k: 'bodyFont', l: 'Czcionka napisu', t: 'select', o: FONT_OPTS },
    ],
    layout(p) {
      const H = 140, cfs = 78, cw = p.showCount ? wyW(wyNum(Math.max(+p.from || 0, +p.to || 0)) + '0', p.font, cfs, 0) : 0;
      const lfs = 34, lw = p.label ? wyW(p.label, p.bodyFont, lfs, 800) + p.label.length * 3 : 0;
      const W = 14 + 112 + (cw || lw ? 30 + 4 + 30 : 0) + Math.max(cw, lw) + 48;
      return { H, cfs, lfs, cw, lw, W };
    },
    box(p) { const L = this.layout(p); return { w: L.W + 80, h: L.H + 140, oy: 30 }; },
    natural() { return 3.8; },
    draw(ctx, p, lt, dur, env) {
      const L = this.layout(p), fade = wyFade(lt, dur, 0.35), a = oQ(P(lt, 0, 0.55));
      if (a <= 0 || fade <= 0) return;
      const x0 = -L.W / 2, y0 = -L.H / 2, tc = 1.05, on = lt >= tc, seed = hash(env.id || 'wylike');
      ctx.save(); ctx.globalAlpha *= fade;
      ctx.save(); ctx.beginPath(); ctx.rect(x0 - 10, y0 - 10, (L.W + 20) * a, L.H + 20); ctx.clip();
      wyPill(ctx, x0, y0, L.W, L.H, p.bg, p.outline ? p.bg : null);
      const cx = x0 + 14 + 56, d = lt - tc;
      const pop = on && d < 0.6 ? 1 + 0.28 * Math.sin(Math.PI * clamp(d / 0.35, 0, 1)) * (d < 0.35 ? 1 : 0) : 1, tilt = on && d < 0.5 ? -0.35 * Math.sin(Math.PI * clamp(d / 0.5, 0, 1)) : 0;
      ctx.beginPath(); ctx.arc(cx, 0, 56, 0, Math.PI * 2); ctx.fillStyle = on ? p.accent : mix(p.bg, p.text, 0.12); ctx.fill();
      ctx.save(); ctx.translate(cx, 2); ctx.rotate(tilt); ctx.scale(pop, pop);
      wyIcon(ctx, ICON.thumb, 58, on ? p.bg : null, on ? null : p.text, 4);
      ctx.restore();
      if (L.cw || L.lw) {
        const sx = cx + 56 + 30; ctx.fillStyle = p.dim; ctx.fillRect(sx, -L.H * 0.25, 4, L.H * 0.5);
        const tx = sx + 34, ta = E.outCubic(P(lt, 0.25, 0.6));
        ctx.save(); ctx.globalAlpha *= ta; ctx.translate((1 - ta) * -20, 0);
        if (p.showCount) {
          const val = on ? wyCount(p, lt, tc + 0.05, 1.3) : +p.from || 0;
          if (p.label) { if ('letterSpacing' in ctx) ctx.letterSpacing = '3px'; wyText(ctx, p.label, tx, -34, p.bodyFont, 22, 800, mix(p.text, p.bg, 0.45), 'left'); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; }
          wyRoll(ctx, val, tx, p.label ? 16 : 2, p.font, p.label ? 66 : L.cfs, on ? p.accent : p.text, 'left');
        } else { if ('letterSpacing' in ctx) ctx.letterSpacing = '3px'; wyText(ctx, p.label, tx, 0, p.bodyFont, L.lfs, 800, on ? p.accent : p.text, 'left'); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; }
        ctx.restore();
      }
      ctx.restore();
      if (p.crumbs) wyCrumbs(ctx, lt, tc, cx + 10, -20, seed, [p.accent, p.red, p.text]);
      if (p.showCursor) {
        const pts = [[0.45, cx + 150, 190], [tc - 0.08, cx + 8, 18], [tc + 0.3, cx + 8, 18], [tc + 0.95, cx + 140, 200]];
        const [kx, ky] = path(lt, pts);
        ctx.save(); ctx.globalAlpha *= P(lt, 0.45, 0.65) * (1 - P(lt, tc + 0.5, tc + 0.9)); cursor(ctx, kx, ky, 1, Math.abs(d) < 0.08); ctx.restore();
      }
      ctx.restore();
    },
  };

  /* ---------- W6. KOMENTARZ ---------- */
  TPL.wyComment = {
    label: 'Komentarz (Wyjadacze)',
    desc: 'Wyjadacze: ciemna karta komentarza – wpisywanie tekstu i licznik łapek',
    dur: 6,
    defaults: Object.assign({}, WY_DEF, {
      name: '@glodny_widz', time: '2 min temu', avatar: '', msg: 'Byłem tam po waszym filmie – smash burger to sztos. Pikle robią robotę!',
      cps: 30, typing: true, from: 0, to: 30, heart: true, width: 1100,
    }),
    fields: [
      SKIN_OPT,
      { k: 'name', l: 'Autor', t: 'text' },
      { k: 'time', l: 'Kiedy (puste = brak)', t: 'text' },
      { k: 'avatar', l: 'Awatar autora (puste = literka)', t: 'image' },
      { k: 'msg', l: 'Treść komentarza', t: 'textarea' },
      { k: 'typing', l: 'Tekst się wpisuje', t: 'bool' },
      { k: 'cps', l: 'Szybkość wpisywania (znaki/s)', t: 'num', min: 5, max: 150, step: 1 },
      { k: 'from', l: 'Łapki od', t: 'num', min: 0, max: 9999999, step: 1 },
      { k: 'to', l: 'Łapki do', t: 'num', min: 0, max: 9999999, step: 1 },
      { k: 'heart', l: 'Serduszko od twórcy', t: 'bool' },
      { k: 'width', l: 'Szerokość karty', t: 'num', min: 600, max: 1600, step: 10 },
      ...WY_COLORS,
      { k: 'outline', l: 'Ciemny obrys (na jasne tło)', t: 'bool' },
      { k: 'font', l: 'Czcionka licznika', t: 'select', o: FONT_OPTS },
      { k: 'bodyFont', l: 'Czcionka tekstu', t: 'select', o: FONT_OPTS },
    ],
    layout(p) {
      const W = p.width, pad = 36, D = 96, tx = pad + D + 28, fs = 38, lh = 50;
      mctx.font = F(p.bodyFont, fs, 700);
      const lines = wrap(mctx, p.msg, W - tx - pad);
      const H = pad + 44 + 14 + lines.length * lh + 22 + 56 + pad - 10;
      return { W, pad, D, tx, fs, lh, lines, H };
    },
    box(p) { const L = this.layout(p); return { w: L.W + 60, h: L.H + 60 }; },
    natural(p) { return Math.ceil(((p.typing ? 0.55 + Array.from(p.msg || '').length / p.cps : 0.9) + 1.6 + 2) * 10) / 10; },
    draw(ctx, p, lt, dur, env) {
      const L = this.layout(p), fade = wyFade(lt, dur, 0.35), a = oQ(P(lt, 0, 0.55));
      if (a <= 0 || fade <= 0) return;
      const x0 = -L.W / 2, y0 = -L.H / 2;
      ctx.save(); ctx.globalAlpha *= fade;
      ctx.beginPath(); ctx.rect(x0 - 10, y0 - 10, (L.W + 20) * a, L.H + 20); ctx.clip();
      rr(ctx, x0, y0, L.W, L.H, 40); ctx.fillStyle = p.bg; ctx.fill(); if (p.outline) { ctx.lineWidth = 5; ctx.strokeStyle = p.bg; ctx.stroke(); }
      const R = L.D / 2, ia = E.outCubic(P(lt, 0.12, 0.45));
      ctx.save(); ctx.globalAlpha *= ia; ctx.translate(x0 + L.pad + R, y0 + L.pad + R); ctx.scale(0.85 + 0.15 * ia, 0.85 + 0.15 * ia);
      wyAvatar(ctx, p.avatar, R, p.name, p); ctx.restore();
      const tx = x0 + L.tx, hy = y0 + L.pad + 22, ha = E.outCubic(P(lt, 0.25, 0.55));
      ctx.save(); ctx.globalAlpha *= ha;
      const nw = wyText(ctx, p.name, tx, hy, p.bodyFont, 32, 800, p.text, 'left');
      if (p.time) wyText(ctx, p.time, tx + nw + 18, hy, p.bodyFont, 28, 700, mix(p.text, p.bg, 0.5), 'left');
      ctx.restore();
      // tekst
      const chars = Array.from(p.msg || ''), t0 = 0.5, tEnd = p.typing ? t0 + chars.length / p.cps : t0 + 0.4;
      let left = p.typing ? Math.floor(clamp((lt - t0) * p.cps, 0, chars.length)) : chars.length;
      const ta = p.typing ? (lt >= t0 ? 1 : 0) : E.outCubic(P(lt, t0, t0 + 0.4));
      if (ta > 0) {
        ctx.save(); ctx.globalAlpha *= ta;
        let last = [tx, hy + 58];
        L.lines.forEach((ln, i) => {
          if (left <= 0) return;
          const part = Array.from(ln).slice(0, left); left -= Array.from(ln).length;
          const ly = hy + 58 + i * L.lh, w = wyText(ctx, part.join(''), tx, ly, p.bodyFont, L.fs, 700, p.text, 'left'); last = [tx + w, ly];
        });
        if (p.typing && lt < tEnd + 0.4 && Math.floor(lt * 3) % 2 === 0) { ctx.fillStyle = p.accent; ctx.fillRect(last[0] + 5, last[1] - 20, 4, 40); }
        ctx.restore();
      }
      // stopka: łapka + licznik + serduszko
      const fy = y0 + L.H - L.pad - 22, fa = E.outCubic(P(lt, tEnd + 0.1, tEnd + 0.45)), tl = tEnd + 0.5, on = lt >= tl;
      if (fa > 0) {
        ctx.save(); ctx.globalAlpha *= fa;
        const d = lt - tl, pop = on && d < 0.35 ? 1 + 0.3 * Math.sin(Math.PI * d / 0.35) : 1;
        ctx.save(); ctx.translate(tx + 20, fy); ctx.scale(pop, pop); wyIcon(ctx, ICON.thumb, 38, on ? p.accent : null, on ? null : mix(p.text, p.bg, 0.3), 3.5); ctx.restore();
        const val = on ? wyCount(p, lt, tl, 1.2) : +p.from || 0;
        const cw = wyRoll(ctx, val, tx + 52, fy + 1, p.font, 40, on ? p.accent : p.text, 'left');
        let fx = tx + 52 + cw + 34;
        if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
        fx += wyText(ctx, 'ODPOWIEDZ', fx, fy, p.bodyFont, 24, 800, mix(p.text, p.bg, 0.5), 'left') + 30;
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
        if (p.heart) {
          const hk = E.outBack(P(lt, tl + 0.7, tl + 1.05), 2);
          if (hk > 0) { ctx.save(); ctx.translate(fx + 22, fy); ctx.scale(hk, hk); ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fillStyle = p.accent; ctx.fill(); wyIcon(ctx, ICON.heart, 28, p.red, null); ctx.restore(); }
        }
        ctx.restore();
      }
      ctx.restore();
    },
  };

  // logotyp WYJADACZE (wektor z KV; 2800×490 jednostek, litery W Y J A D A C Z E)
  const WY_LOGO = [["M-1 4L95 4L99 50L101 52L101 68L103 70L103 84L105 86L105 102L107 104L107 120L109 122L109 138L111 140L113 172L115 174L115 190L117 192L117 206L119 208L119 222L121 224L123 264L125 266L125 304L127 306L125 422L128 425L133 424L133 414L135 412L135 330L137 328L137 294L139 292L141 254L143 252L143 240L145 238L145 226L147 224L147 212L149 210L149 198L151 196L151 182L155 168L157 140L161 126L163 98L165 96L165 84L169 70L169 56L171 54L171 42L173 40L177 4L251 4L253 26L255 28L255 42L257 44L259 68L261 70L263 98L265 100L267 124L269 126L273 168L275 170L275 182L277 184L277 196L279 198L279 210L281 212L281 224L283 226L283 240L285 242L287 268L289 270L291 330L293 332L295 424L300 425L303 422L303 368L301 366L303 264L305 262L305 242L307 240L307 226L309 224L309 208L311 206L311 190L313 188L313 174L315 172L315 158L317 156L317 138L319 136L319 120L321 118L321 104L323 102L323 88L325 86L325 68L327 66L333 4L380 3L428 3L429 6L427 8L423 50L421 52L421 64L419 66L419 78L417 80L417 92L415 94L415 108L413 110L411 134L409 136L409 150L407 152L407 164L405 166L405 178L403 180L403 192L401 194L401 208L399 210L399 222L397 224L397 236L395 238L395 250L393 252L393 266L389 280L389 294L387 296L387 308L385 310L385 322L383 324L383 336L381 338L379 366L375 380L375 394L373 396L373 408L371 410L371 422L369 424L369 436L367 438L365 466L363 468L363 478L360 485L245 484L241 438L239 436L239 420L237 418L237 404L235 402L235 388L233 386L233 368L231 366L231 352L229 350L229 336L227 334L227 314L225 312L225 290L223 288L223 266L221 264L221 232L219 230L218 167L211 168L205 300L203 302L203 320L201 322L201 336L199 338L199 354L197 356L197 372L195 374L195 386L193 388L193 404L191 406L191 420L189 422L183 484L67 484L65 480L63 454L61 452L61 440L59 438L59 424L57 422L53 382L51 380L49 352L45 338L45 324L43 322L43 308L41 306L39 282L37 280L37 266L35 264L31 224L29 222L29 208L25 194L25 180L23 178L23 166L21 164L21 152L19 150L19 138L17 136L15 108L11 94L9 64L7 62L3 22L1 20L1 8Z",-1.0,429.0],["M443 4L537 4L547 48L549 50L549 58L555 76L555 84L563 110L563 118L571 144L571 154L573 156L575 176L577 178L577 192L579 194L581 244L586 245L589 242L589 220L591 218L591 196L593 194L595 166L597 164L603 128L611 102L611 94L619 68L619 60L621 58L633 4L726 3L727 10L723 18L723 24L715 44L715 50L707 70L707 76L697 102L697 108L691 122L691 128L683 148L683 154L672 187L661 220L661 226L655 240L655 246L647 266L647 272L639 292L639 298L633 312L633 484L538 485L537 310L521 264L521 258L499 192L499 186L477 120L477 114L469 94L469 88L459 62L459 56L451 36L451 30L445 16Z",443.0,727.0],["M755 4L959 4L959 372L957 374L955 402L947 428L939 444L920 465L898 479L872 487L860 487L858 489L812 487L792 481L780 475L769 466L766 465L751 448L737 420L733 396L731 394L729 318L732 315L818 315L819 372L825 388L834 395L850 395L859 386L863 376L863 94L756 93Z",729.0,959.0],["M1047 4L1182 3L1185 10L1185 22L1187 24L1187 34L1191 48L1193 74L1195 76L1195 86L1199 100L1199 112L1201 114L1201 124L1205 138L1209 176L1211 178L1215 214L1217 216L1217 226L1221 240L1221 252L1223 254L1223 264L1227 278L1229 304L1231 306L1235 342L1237 344L1237 354L1241 368L1243 394L1247 406L1249 432L1251 434L1251 444L1255 458L1257 484L1164 485L1163 476L1161 474L1161 462L1159 460L1159 446L1157 444L1157 430L1155 428L1153 406L1151 382L1148 375L1082 375L1079 384L1079 398L1077 400L1077 412L1075 414L1075 428L1073 430L1073 444L1071 446L1071 460L1069 462L1067 484L973 484L975 458L977 456L977 446L979 444L979 434L983 420L983 408L985 406L985 396L989 382L991 356L993 354L993 344L997 330L997 318L999 316L999 306L1003 292L1005 266L1009 254L1011 228L1013 226L1013 216L1017 202L1017 190L1019 188L1019 178L1023 164L1025 138L1027 136L1027 126L1031 112L1033 86L1037 74L1037 62L1039 60L1039 48L1041 46L1041 36L1043 34ZM1112 79L1109 138L1107 140L1107 158L1105 160L1105 176L1103 178L1103 194L1101 196L1101 214L1099 216L1099 232L1097 234L1093 284L1118 285L1136 285L1137 270L1135 268L1131 214L1129 212L1129 194L1127 192L1123 140L1121 138L1119 80Z",973.0,1257.0],["M1287 4L1434 3L1436 5L1446 5L1466 11L1494 27L1515 48L1523 60L1535 84L1543 108L1543 116L1547 128L1547 142L1549 144L1549 344L1547 346L1547 360L1545 362L1543 380L1535 404L1523 428L1510 445L1494 461L1482 469L1466 477L1446 481L1444 483L1436 483L1434 485L1287 484ZM1382 93L1381 394L1410 395L1412 393L1418 393L1428 387L1437 378L1449 358L1451 344L1453 342L1453 326L1455 324L1455 164L1453 162L1453 146L1451 144L1449 130L1441 114L1428 101L1418 95L1412 95L1410 93Z",1287.0,1549.0],["M1637 4L1772 3L1775 10L1779 46L1781 48L1781 60L1783 62L1787 98L1789 100L1789 110L1793 124L1793 136L1797 150L1797 162L1801 176L1801 188L1803 190L1803 200L1805 202L1805 212L1809 226L1809 238L1811 240L1811 250L1815 264L1817 290L1819 292L1823 328L1825 330L1825 340L1829 354L1831 380L1833 382L1837 418L1839 420L1839 430L1843 444L1845 470L1849 484L1754 485L1753 476L1751 474L1751 460L1749 458L1749 444L1747 442L1747 428L1745 426L1745 412L1743 408L1741 382L1738 375L1672 375L1669 384L1669 398L1667 400L1667 414L1665 416L1665 430L1663 432L1663 446L1661 448L1661 462L1659 464L1657 484L1563 484L1565 460L1567 458L1567 448L1571 434L1571 422L1573 420L1573 410L1577 396L1579 370L1581 368L1581 358L1585 344L1585 332L1587 330L1587 320L1591 306L1593 280L1597 268L1599 242L1601 240L1601 230L1605 216L1607 190L1611 178L1613 152L1615 150L1615 140L1619 126L1621 100L1625 88L1625 76L1627 74L1627 62L1629 60L1629 50L1631 48ZM1702 79L1699 140L1697 142L1697 160L1695 162L1695 178L1693 180L1693 196L1691 198L1691 214L1689 216L1689 234L1687 236L1683 284L1708 285L1726 285L1727 270L1725 268L1723 230L1721 228L1721 214L1719 212L1715 156L1713 154L1713 140L1711 138L1709 80Z",1563.0,1849.0],["M2069 0L2108 -1L2110 1L2136 3L2170 13L2204 29L2226 43L2257 70L2279 96L2299 130L2296 133L2262 143L2256 147L2220 159L2214 159L2209 150L2180 121L2158 107L2154 107L2144 101L2126 95L2116 95L2114 93L2070 93L2036 103L2024 109L1996 129L1983 142L1971 158L1957 184L1947 220L1947 268L1957 304L1975 336L1996 359L2024 379L2060 393L2068 393L2070 395L2114 395L2116 393L2126 393L2144 387L2154 381L2158 381L2180 367L2195 352L2206 341L2212 345L2222 347L2228 351L2238 353L2254 361L2264 363L2270 367L2291 374L2273 400L2257 418L2236 437L2214 453L2170 475L2136 485L2126 485L2124 487L2110 487L2108 489L2070 489L2068 487L2042 485L2040 483L2012 477L1980 463L1944 439L1913 410L1897 390L1885 372L1865 330L1861 312L1857 304L1855 284L1853 282L1853 270L1851 268L1851 220L1853 218L1853 206L1855 204L1855 194L1857 192L1857 184L1861 176L1861 170L1869 148L1885 116L1913 78L1934 57L1960 37L1980 25L2012 11L2040 5L2042 3L2050 3L2052 1ZM2095 104L2112 103L2114 105L2130 107L2154 117L2172 129L2179 136L2179 142L2165 158L2156 167L2152 169L2142 169L2140 171L2126 171L2108 165L2101 154L2101 148L2097 138L2097 130L2093 118L2093 106ZM2059 106L2074 105L2079 110L2081 130L2085 142L2085 162L2074 175L2060 181L2040 181L2034 177L2025 170L2003 144L2003 136L2012 127L2028 117L2046 109ZM1979 174L1988 173L1996 179L2011 196L2011 206L2007 214L2000 221L1992 225L1986 227L1966 227L1961 224L1961 214L1965 202ZM2055 328L2100 327L2107 332L2109 336L2109 382L2106 385L2092 385L2064 383L2062 381L2048 379L2037 372L2037 360L2039 358L2043 338L2048 331ZM2131 334L2160 333L2167 338L2173 360L2156 373L2136 381L2123 380L2121 374L2121 348L2123 346L2123 340Z",1851.0,2299.0],["M2323 4L2559 4L2559 54L2549 76L2547 86L2543 92L2523 150L2515 166L2513 176L2509 182L2489 240L2481 256L2479 266L2475 272L2473 282L2469 288L2465 304L2457 320L2455 330L2451 336L2431 394L2562 395L2563 484L2319 484L2319 434L2327 416L2329 406L2333 400L2335 390L2339 384L2341 374L2345 368L2347 358L2355 342L2357 332L2361 326L2363 316L2367 310L2369 300L2373 294L2375 284L2379 278L2381 268L2389 252L2397 226L2401 220L2405 204L2417 178L2439 114L2447 98L2446 93L2324 93Z",2319.0,2563.0],["M2597 4L2797 4L2796 93L2691 94L2692 185L2789 186L2788 273L2691 274L2691 388L2692 395L2798 395L2799 484L2597 484Z",2597.0,2799.0]].map(([d, x0, x1]) => ({ p: new Path2D(d), x0, x1, cx: (x0 + x1) / 2 }));
  const WY_LW = 2800, WY_LH = 490, WY_LCX = 1400, WY_LCY = 245;
  // rysuje literę i logotypu w układzie: środek logo w (0,0), skala s (px na jednostkę)
  function wyGlyph(ctx, i, col) { ctx.fillStyle = col; ctx.fill(WY_LOGO[i].p, 'evenodd'); }
  // panel wchodzący z lewej: prawy brzeg skośny w x=xr
  function wySkewPanel(ctx, fw, fh, xr, sk, col) {
    ctx.beginPath(); ctx.moveTo(-fw, -fh); ctx.lineTo(xr + sk, -fh / 2 - 2); ctx.lineTo(xr - sk, fh / 2 + 2); ctx.lineTo(-fw, fh); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  }
  // panel z "nadgryzionym" lewym brzegiem w x=xl (ciągnie się w prawo)
  function wyBitePanel(ctx, fw, fh, xl, r, seed) {
    const R = rng(seed), top = -fh / 2 - r * 2, bot = fh / 2 + r * 2;
    ctx.beginPath(); ctx.moveTo(fw * 2, top); ctx.lineTo(xl, top);
    let y = top;
    while (y < bot) { const rr2 = r * (0.75 + R() * 0.5), off = (R() - 0.5) * r * 0.5; ctx.arc(xl + off, y + rr2, rr2, -Math.PI / 2, Math.PI / 2, false); y += rr2 * 2; }
    ctx.lineTo(xl, bot); ctx.lineTo(fw * 2, bot); ctx.closePath();
  }
  // czas przejścia sygnetu przez środek litery (sygnet "zjada" drogę od lewej do miejsca C)
  function wyTravel(t, t0, t1) { return E.inOut(P(t, t0, t1)); }
  function wyRevealT(i, t0, t1, xs) {
    const xc = WY_LOGO[6].cx, target = WY_LOGO[i].cx;
    let lo = t0, hi = t1;
    for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (lerp(xs, xc, wyTravel(m, t0, t1)) < target) lo = m; else hi = m; }
    return hi;
  }

  /* ---------- W7. INTRO / STINGER ---------- */
  TPL.wyIntro = {
    label: 'Intro / stinger z logo (4 s)',
    desc: 'Wyjadacze: sygnet „zjada” drogę i odsłania napis WYJADACZE, wyjście nadgryzionym brzegiem (pełny ekran)',
    dur: 4,
    defaults: Object.assign({}, WY_DEF, { size: 1300, logoCol: WY.pap, sygCol: WY.lime, panel: WY.ink, band: WY.lime, fullBg: true, tagline: '', crumbs: true, sparkles: true }),
    fields: [
      SKIN_OPT,
      { k: 'size', l: 'Szerokość logo (px)', t: 'num', min: 400, max: 1900, step: 10 },
      { k: 'tagline', l: 'Hasło pod logo (puste = brak)', t: 'text' },
      { k: 'fullBg', l: 'Pełnoekranowe tło (stinger)', t: 'bool' },
      { k: 'panel', l: 'Kolor tła', t: 'color' },
      { k: 'band', l: 'Pas przejścia', t: 'color' },
      { k: 'logoCol', l: 'Kolor napisu', t: 'color' },
      { k: 'sygCol', l: 'Kolor sygnetu C', t: 'color' },
      { k: 'red', l: 'Okruszki (drugi kolor)', t: 'color' },
      { k: 'crumbs', l: 'Okruszki', t: 'bool' },
      { k: 'sparkles', l: 'Gwiazdki', t: 'bool' },
      { k: 'bodyFont', l: 'Czcionka hasła', t: 'select', o: FONT_OPTS },
    ],
    box() { return { w: 1920, h: 1080 }; },
    natural() { return 4; },
    draw(ctx, p, lt, dur, env) {
      const fw = env.fw || 1920, fh = env.fh || 1080, seed = hash(env.id || 'wyintro');
      const k = dur / 4, T = x => x * k; // wszystko skaluje się z długością
      const tIn = T(0.3), t0 = T(0.32), t1 = T(1.45), tOut = dur - T(0.55);
      ctx.save(); ctx.translate(env.fx || 0, env.fy || 0);
      const sk = fh * 0.2;
      // wyjście: nadgryziony brzeg jedzie w prawo
      const oe = E.inCubic(P(lt, tOut, dur)), xl = -fw / 2 - 160 + (fw + 420) * oe;
      if (p.fullBg) {
        const a = oQ(P(lt, 0, tIn)), xr = -fw / 2 - sk - 120 + (fw + sk * 2 + 240) * a;
        if (oe > 0) { ctx.save(); wyBitePanel(ctx, fw, fh, xl - 38, 70, seed); ctx.fillStyle = p.band; ctx.fill(); ctx.restore(); wyBitePanel(ctx, fw, fh, xl + 6, 70, seed); ctx.fillStyle = p.panel; ctx.fill(); }
        else { wySkewPanel(ctx, fw, fh, xr, sk, p.band); wySkewPanel(ctx, fw, fh, xr - 70, sk, p.panel); }
      }
      if (oe > 0) { wyBitePanel(ctx, fw, fh, xl + 6, 70, seed); ctx.clip(); }
      const s = p.size / WY_LW, push = 1 + 0.035 * E.outCubic(P(lt, t1, tOut));
      const xs = WY_LOGO[0].x0 - 380;
      ctx.save(); ctx.translate((oe > 0 ? oe * 260 : 0), 0); ctx.scale(s * push, s * push); ctx.translate(-WY_LCX, -WY_LCY);
      // litery przed C – pojawiają się, gdy sygnet je mija
      for (let i = 0; i < 6; i++) {
        const tr = wyRevealT(i, t0, t1, xs), q = P(lt, tr - T(0.02), tr + T(0.16)); if (q <= 0) continue;
        const g = WY_LOGO[i], sc = 0.6 + 0.4 * E.outBack(q, 2.2);
        ctx.save(); ctx.translate(g.cx, WY_LCY); ctx.scale(sc, sc); ctx.translate(-g.cx, -WY_LCY + (1 - q) * 60); ctx.globalAlpha *= Math.min(1, q * 2); wyGlyph(ctx, i, p.logoCol); ctx.restore();
      }
      // Z i E
      [7, 8].forEach((i, j) => {
        const tz = t1 + T(0.08 + j * 0.09), q = P(lt, tz, tz + T(0.2)); if (q <= 0) return;
        const g = WY_LOGO[i], sc = 0.5 + 0.5 * E.outBack(q, 2.4);
        ctx.save(); ctx.translate(g.cx, WY_LCY); ctx.scale(sc, sc); ctx.translate(-g.cx, -WY_LCY); ctx.globalAlpha *= Math.min(1, q * 2); wyGlyph(ctx, i, p.logoCol); ctx.restore();
      });
      // sygnet C: wjeżdża, gryzie przy każdej literze, ląduje na swoim miejscu
      const ap = P(lt, t0 - T(0.06), t0 + T(0.12));
      if (ap > 0) {
        const tr = wyTravel(lt, t0, t1), x = lerp(xs, WY_LOGO[6].cx, tr), big = lerp(1.45, 1, E.inOut(P(lt, t1 - T(0.35), t1)));
        let sx = 1, sy = 1, rot = 0;
        let km = 0; for (let i = 0; i < 6; i++) { const d = lt - wyRevealT(i, t0, t1, xs); if (d > -T(0.06) && d < T(0.12)) km = Math.max(km, d < 0 ? 1 + d / T(0.06) : 1 - d / T(0.12)); } sx += 0.16 * km; sy -= 0.2 * km;
        const dl = lt - t1; if (dl > 0 && dl < T(0.35)) { const kk = Math.sin(Math.PI * dl / T(0.35)) * Math.exp(-dl / T(0.2)); sx += 0.18 * kk; sy -= 0.22 * kk; }
        if (lt < t1) rot = Math.sin(lt * 18) * 0.05 * (1 - P(lt, t1 - T(0.2), t1));
        ctx.save(); ctx.translate(x, WY_LCY); ctx.rotate(rot); ctx.scale(big * sx * E.outBack(ap, 2), big * sy * E.outBack(ap, 2)); ctx.translate(-WY_LOGO[6].cx, -WY_LCY);
        wyGlyph(ctx, 6, p.sygCol); ctx.restore();
      }
      ctx.restore();
      // okruszki przy gryzach (w układzie ekranu)
      if (p.crumbs) {
        const toScr = ux => (ux - WY_LCX) * s * push + (oe > 0 ? oe * 260 : 0);
        for (let i = 0; i < 6; i++) { const tr = wyRevealT(i, t0, t1, xs); wyCrumbs(ctx, lt, tr, toScr(WY_LOGO[i].cx) + 40, -20, seed + i * 7, [p.sygCol, p.red, p.logoCol]); }
        wyCrumbs(ctx, lt, t1, toScr(WY_LOGO[6].cx) + 30, -30, seed + 99, [p.sygCol, p.red, p.logoCol]);
      }
      if (p.sparkles) {
        const R = rng(seed + 5), hw = p.size / 2 + 60, hh = p.size * WY_LH / WY_LW / 2 + 50;
        for (let i = 0; i < 7; i++) {
          const u = R() * 2 - 1, side = R() < 0.5 ? -1 : 1, st = t1 + T(0.25 + i * 0.07), d = lt - st; if (d < 0 || d > T(1.2)) continue;
          const kk = Math.sin(Math.PI * clamp(d / T(1.2), 0, 1));
          ctx.save(); ctx.globalAlpha *= kk; wyStar(ctx, u * hw, side * (hh + R() * 30), (14 + R() * 14) * (0.6 + 0.4 * kk), p.sygCol, 4); ctx.restore();
        }
      }
      if (p.tagline) {
        const q = E.outCubic(P(lt, t1 + T(0.35), t1 + T(0.75)));
        if (q > 0) {
          ctx.save(); ctx.globalAlpha *= q; if ('letterSpacing' in ctx) ctx.letterSpacing = '10px';
          wyText(ctx, p.tagline, (oe > 0 ? oe * 260 : 0), p.size * WY_LH / WY_LW / 2 + 70 + (1 - q) * 20, p.bodyFont, Math.max(22, p.size * 0.028), 800, p.logoCol, 'center');
          ctx.restore();
        }
      }
      ctx.restore();
    },
  };

  /* ---------- W8. SZYBKIE PRZEJŚCIE ---------- */
  TPL.wyTrans = {
    label: 'Przejście z logo (≤1 s)',
    desc: 'Wyjadacze: szybkie przejście między scenami – wjazd skosem, gryz sygnetu, wyjazd nadgryzionym brzegiem',
    dur: 0.8,
    defaults: Object.assign({}, WY_DEF, { mark: 'sygnet', size: 520, logoCol: WY.pap, sygCol: WY.lime, panel: WY.ink, band: WY.lime, crumbs: true }),
    fields: [
      SKIN_OPT,
      { k: 'mark', l: 'Co na środku', t: 'select', o: [['sygnet', 'Sygnet C'], ['napis', 'Cały napis WYJADACZE'], ['brak', 'Nic (samo przejście)']] },
      { k: 'size', l: 'Wielkość (px)', t: 'num', min: 150, max: 1800, step: 10 },
      { k: 'panel', l: 'Kolor tła', t: 'color' },
      { k: 'band', l: 'Pas przejścia', t: 'color' },
      { k: 'sygCol', l: 'Kolor sygnetu', t: 'color' },
      { k: 'logoCol', l: 'Kolor napisu', t: 'color' },
      { k: 'red', l: 'Okruszki (drugi kolor)', t: 'color' },
      { k: 'crumbs', l: 'Okruszki', t: 'bool' },
    ],
    box() { return { w: 1920, h: 1080 }; },
    natural() { return 0.8; },
    draw(ctx, p, lt, dur, env) {
      const fw = env.fw || 1920, fh = env.fh || 1080, seed = hash(env.id || 'wytrans');
      const tIn = dur * 0.4, tMid = dur * 0.42, tOut = dur * 0.56, sk = fh * 0.2;
      ctx.save(); ctx.translate(env.fx || 0, env.fy || 0);
      const a = oQ(P(lt, 0, tIn)), oe = E.inCubic(P(lt, tOut, dur));
      let dx = 0;
      if (oe <= 0) {
        const xr = -fw / 2 - sk - 120 + (fw + sk * 2 + 260) * a;
        wySkewPanel(ctx, fw, fh, xr, sk, p.band); wySkewPanel(ctx, fw, fh, xr - 90, sk, p.panel);
        ctx.beginPath(); ctx.moveTo(-fw, -fh); ctx.lineTo(xr - 90 + sk, -fh / 2 - 2); ctx.lineTo(xr - 90 - sk, fh / 2 + 2); ctx.lineTo(-fw, fh); ctx.closePath(); ctx.clip();
      } else {
        const xl = -fw / 2 - 160 + (fw + 460) * oe;
        ctx.save(); wyBitePanel(ctx, fw, fh, xl - 50, 80, seed); ctx.fillStyle = p.band; ctx.fill(); ctx.restore();
        wyBitePanel(ctx, fw, fh, xl + 6, 80, seed); ctx.fillStyle = p.panel; ctx.fill(); ctx.clip();
        dx = oe * 300;
      }
      if (p.mark !== 'brak') {
        const ap = P(lt, tIn * 0.55, tMid + dur * 0.1);
        if (ap > 0) {
          const d = lt - tMid, kk = d > 0 && d < dur * 0.18 ? Math.sin(Math.PI * d / (dur * 0.18)) : 0;
          const sc = E.outBack(ap, 2.2) * (1 - 0.25 * oe);
          ctx.save(); ctx.translate(dx, 0);
          if (p.mark === 'napis') {
            const s = p.size / WY_LW; ctx.scale(s * sc * (1 + 0.1 * kk), s * sc * (1 - 0.12 * kk)); ctx.translate(-WY_LCX, -WY_LCY);
            for (let i = 0; i < 9; i++) wyGlyph(ctx, i, i === 6 ? p.sygCol : p.logoCol);
          } else {
            const s = p.size / WY_LH, g = WY_LOGO[6]; ctx.scale(s * sc * (1 + 0.2 * kk), s * sc * (1 - 0.26 * kk)); ctx.translate(-g.cx, -WY_LCY);
            wyGlyph(ctx, 6, p.sygCol);
          }
          ctx.restore();
        }
      }
      ctx.restore();
      if (p.crumbs && p.mark !== 'brak') { ctx.save(); ctx.translate(env.fx || 0, env.fy || 0); wyCrumbs(ctx, lt, tMid, dx + p.size * 0.25, -p.size * 0.1, seed, [p.sygCol, p.red, p.logoCol]); ctx.restore(); }
    },
  };

  /* ---------- W9. LOKALIZACJA ---------- */
  function wyPin(ctx, s, fill, hole) {
    ctx.save(); ctx.scale(s / 100, s / 100);
    ctx.beginPath(); ctx.moveTo(0, 50); ctx.bezierCurveTo(-10, 30, -36, 8, -36, -14); ctx.arc(0, -14, 36, Math.PI, 0); ctx.bezierCurveTo(36, 8, 10, 30, 0, 50); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    ctx.beginPath(); ctx.arc(0, -14, 13, 0, Math.PI * 2); ctx.fillStyle = hole; ctx.fill();
    ctx.restore();
  }
  TPL.wyLoc = {
    label: 'Lokalizacja (Wyjadacze)',
    desc: 'Wyjadacze: pasek z pinezką – nazwa lokalu, adres i miasto',
    dur: 4.5,
    defaults: Object.assign({}, WY_DEF, { name: 'Smash Bros Burger', addr: 'ul. Świętojańska 12', tag: 'GDYNIA', upper: false, typing: true, cps: 26 }),
    fields: [
      SKIN_OPT,
      { k: 'name', l: 'Nazwa miejsca', t: 'text' },
      { k: 'addr', l: 'Adres (puste = brak)', t: 'text' },
      { k: 'tag', l: 'Miasto / etykieta po prawej (puste = brak)', t: 'text' },
      { k: 'typing', l: 'Nazwa się wpisuje', t: 'bool' },
      { k: 'cps', l: 'Szybkość wpisywania (znaki/s)', t: 'num', min: 5, max: 80, step: 1 },
      { k: 'upper', l: 'WIELKIE LITERY w nazwie', t: 'bool' },
      ...WY_COLORS,
      { k: 'outline', l: 'Ciemny obrys (na jasne tło)', t: 'bool' },
      { k: 'font', l: 'Czcionka etykiety', t: 'select', o: FONT_OPTS },
      { k: 'bodyFont', l: 'Czcionka tekstu', t: 'select', o: FONT_OPTS },
    ],
    layout(p) {
      const H = 150, name = wyUp(p, p.name), nfs = wyFit(name, p.bodyFont, p.addr ? 50 : 56, 800, 900), nw = wyW(name, p.bodyFont, nfs, 800);
      const aw = p.addr ? wyW(p.addr, p.bodyFont, 30, 700) : 0, tfs = 44, tw = p.tag ? wyW(p.tag, p.font, tfs, 0) + 26 + 56 : 0;
      const tx = 16 + 118 + 30;
      return { H, name, nfs, tfs, tw, tx, W: tx + Math.max(nw, aw) + 44 + (tw ? tw + 16 : 0) };
    },
    box(p) { const L = this.layout(p); return { w: L.W + 60, h: L.H + 120, oy: -20 }; },
    natural(p) { return Math.ceil(((p.typing ? 0.5 + Array.from(p.name || '').length / p.cps : 0.8) + 3) * 10) / 10; },
    draw(ctx, p, lt, dur) {
      const L = this.layout(p), fade = wyFade(lt, dur, 0.35), a = oQ(P(lt, 0, 0.55));
      if (a <= 0 || fade <= 0) return;
      const x0 = -L.W / 2, y0 = -L.H / 2, cx = x0 + 16 + 59;
      ctx.save(); ctx.globalAlpha *= fade;
      ctx.save(); ctx.beginPath(); ctx.rect(x0 - 10, y0 - 200, (L.W + 20) * a, L.H + 400); ctx.clip();
      wyPill(ctx, x0, y0, L.W, L.H, p.bg, p.outline ? p.bg : null);
      // kółko + pinezka spadająca z góry
      const ca = E.outBack(P(lt, 0.1, 0.4), 1.6);
      if (ca > 0) { ctx.beginPath(); ctx.arc(cx, 0, 59 * ca, 0, Math.PI * 2); ctx.fillStyle = p.accent; ctx.fill(); }
      const tp = 0.3, d = lt - tp;
      if (d > 0) {
        const fall = P(d, 0, 0.32), y = -170 * (1 - E.inCubic(fall)), land = d - 0.32;
        let sx = 1, sy = 1;
        if (land > 0 && land < 0.45) { const k = Math.exp(-land * 9) * Math.cos(land * 28); sx = 1 + 0.22 * k; sy = 1 - 0.22 * k; }
        ctx.save(); ctx.beginPath(); ctx.rect(cx - 70, y0 - 200, 140, L.H / 2 + 200 + 50); ctx.clip();
        ctx.translate(cx, 32 + y); ctx.scale(sx, sy); ctx.translate(0, -32); wyPin(ctx, 76, p.bg, p.accent); ctx.restore();
        if (land > 0 && land < 0.6) { const q = land / 0.6; ctx.save(); ctx.globalAlpha *= 1 - q; ctx.strokeStyle = p.accent; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(cx, 0, 59 + 40 * E.outCubic(q), (59 + 40 * E.outCubic(q)) * 0.98, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
      }
      // tekst
      const tx = x0 + L.tx, t0 = 0.55, chars = Array.from(L.name), tEnd = p.typing ? t0 + chars.length / p.cps : t0 + 0.3;
      const shown = p.typing ? chars.slice(0, Math.floor(clamp((lt - t0) * p.cps, 0, chars.length))).join('') : L.name;
      const ny = p.addr ? -22 : 0;
      if (lt >= t0) {
        ctx.save(); if (!p.typing) ctx.globalAlpha *= E.outCubic(P(lt, t0, t0 + 0.3));
        const w = wyText(ctx, shown, tx, ny, p.bodyFont, L.nfs, 800, p.text, 'left');
        if (p.typing && lt < tEnd + 0.5 && Math.floor(lt * 3) % 2 === 0) { ctx.fillStyle = p.accent; ctx.fillRect(tx + w + 6, ny - L.nfs * 0.4, 5, L.nfs * 0.8); }
        ctx.restore();
      }
      if (p.addr) {
        const q = E.outCubic(P(lt, 0.7, 1.05));
        ctx.save(); ctx.globalAlpha *= q; ctx.translate((1 - q) * -20, 0);
        wyText(ctx, p.addr, tx, 32, p.bodyFont, 30, 700, mix(p.text, p.bg, 0.45), 'left'); ctx.restore();
      }
      if (p.tag) {
        const tb = Math.max(1.0, tEnd + 0.05), q = E.outBack(P(lt, tb, tb + 0.35), 1.5), bh = L.H - 36, bx = x0 + L.W - 18 - L.tw;
        if (q > 0) {
          ctx.save(); ctx.translate(bx + L.tw / 2, 0); ctx.scale(q, q);
          wyPill(ctx, -L.tw / 2, -bh / 2, L.tw, bh, mix(p.bg, p.text, 0.12));
          if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
          wyText(ctx, p.tag, 0, 2, p.font, L.tfs, 0, p.accent, 'center');
          ctx.restore();
        }
      }
      ctx.restore();
      ctx.restore();
    },
  };

  /* ---------- W10. KROK GOTOWANIA ---------- */
  const WY_HI = /\d+(?:[.,]\d+)?(?:\s?(?:°C|°|stopni\w*|minut\w*|min\.?|sekund\w*|sek\.?|godzin\w*|h|kg|g|ml|l|łyżk\w*|łyżeczk\w*|szklank\w*|szt\.?|%|cm|zł))?/gi;
  function wyRuns(line, hi) {
    if (!hi) return [[line, false]];
    const out = []; let last = 0; WY_HI.lastIndex = 0; let m;
    while ((m = WY_HI.exec(line))) { if (!m[0]) { WY_HI.lastIndex++; continue; } if (m.index > last) out.push([line.slice(last, m.index), false]); out.push([m[0], true]); last = m.index + m[0].length; }
    if (last < line.length) out.push([line.slice(last), false]);
    return out;
  }
  TPL.wyStep = {
    label: 'Krok gotowania (Wyjadacze)',
    desc: 'Wyjadacze: pasek „KROK 1” z poleceniem, liczby i jednostki podświetlone na limonkowo',
    dur: 5,
    defaults: Object.assign({}, WY_DEF, { step: 1, label: 'KROK', msg: 'Odpalamy piekarnik na 190 stopni', highlight: true, typing: true, cps: 30, maxW: 1100, upper: false }),
    fields: [
      SKIN_OPT,
      { k: 'msg', l: 'Co teraz robimy', t: 'textarea' },
      { k: 'step', l: 'Numer kroku (0 = bez numeru)', t: 'num', min: 0, max: 99, step: 1 },
      { k: 'label', l: 'Napis nad numerem', t: 'text' },
      { k: 'highlight', l: 'Podświetl liczby i jednostki (190 stopni, 20 min, 200 g…)', t: 'bool' },
      { k: 'typing', l: 'Tekst się wpisuje', t: 'bool' },
      { k: 'cps', l: 'Szybkość wpisywania (znaki/s)', t: 'num', min: 5, max: 150, step: 1 },
      { k: 'upper', l: 'WIELKIE LITERY', t: 'bool' },
      { k: 'maxW', l: 'Maks. szerokość tekstu (zawija do nowej linii)', t: 'num', min: 400, max: 1600, step: 10 },
      ...WY_COLORS,
      { k: 'outline', l: 'Ciemny obrys (na jasne tło)', t: 'bool' },
      { k: 'font', l: 'Czcionka numeru', t: 'select', o: FONT_OPTS },
      { k: 'bodyFont', l: 'Czcionka tekstu', t: 'select', o: FONT_OPTS },
    ],
    layout(p) {
      const fs = 50, lh = 62, txt = wyUp(p, p.msg);
      mctx.font = F(p.bodyFont, fs, 800);
      const lines = wrap(mctx, txt, p.maxW);
      const tw = Math.max(...lines.map(l => mctx.measureText(l).width), 80);
      const D = p.step > 0 ? 118 : 0, H = Math.max(150, lines.length * lh + 64), tx = D ? 16 + D + 32 : 48;
      return { fs, lh, lines, D, H, tx, W: tx + tw + 52 };
    },
    box(p) { const L = this.layout(p); return { w: L.W + 60, h: L.H + 60 }; },
    natural(p) { return Math.ceil(((p.typing ? 0.55 + Array.from(p.msg || '').length / p.cps : 0.9) + 3) * 10) / 10; },
    draw(ctx, p, lt, dur) {
      const L = this.layout(p), fade = wyFade(lt, dur, 0.35), a = oQ(P(lt, 0, 0.55));
      if (a <= 0 || fade <= 0) return;
      const x0 = -L.W / 2, y0 = -L.H / 2, R = Math.min(L.H / 2, 75);
      ctx.save(); ctx.globalAlpha *= fade;
      ctx.beginPath(); ctx.rect(x0 - 10, y0 - 10, (L.W + 20) * a, L.H + 20); ctx.clip();
      rr(ctx, x0, y0, L.W, L.H, R); ctx.fillStyle = p.bg; ctx.fill(); if (p.outline) { ctx.lineWidth = 5; ctx.strokeStyle = p.bg; ctx.stroke(); }
      if (L.D) {
        const cx = x0 + 16 + L.D / 2, ca = E.outBack(P(lt, 0.1, 0.42), 1.6);
        if (ca > 0) {
          ctx.save(); ctx.translate(cx, 0); ctx.scale(ca, ca);
          ctx.beginPath(); ctx.arc(0, 0, L.D / 2, 0, Math.PI * 2); ctx.fillStyle = p.accent; ctx.fill();
          ctx.beginPath(); ctx.arc(0, 0, L.D / 2 - 4, 0, Math.PI * 2); ctx.clip();
          const na = oQ(P(lt, 0.25, 0.65));
          if (p.label) { if ('letterSpacing' in ctx) ctx.letterSpacing = '3px'; wyText(ctx, p.label, 2, -30, p.bodyFont, 19, 800, p.bg, 'center'); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; }
          wyText(ctx, String(p.step), 0, (p.label ? 14 : 2) + (1 - na) * 80, p.font, p.label ? 62 : 74, 0, p.bg, 'center');
          ctx.restore();
        }
      }
      const tx = x0 + L.tx, t0 = 0.5, total = L.lines.reduce((s, l) => s + Array.from(l).length, 0);
      const tEnd = p.typing ? t0 + total / p.cps : t0 + 0.4;
      let left = p.typing ? Math.floor(clamp((lt - t0) * p.cps, 0, total)) : total;
      const ta = p.typing ? (lt >= t0 ? 1 : 0) : E.outCubic(P(lt, t0, t0 + 0.4));
      if (ta > 0) {
        ctx.save(); ctx.globalAlpha *= ta; if (!p.typing) ctx.translate((1 - ta) * -20, 0);
        const ly0 = -(L.lines.length - 1) * L.lh / 2; let caret = null;
        L.lines.forEach((ln, i) => {
          if (left <= 0) return;
          const chars = Array.from(ln), vis = chars.slice(0, left).join(''); left -= chars.length;
          let x = tx; const y = ly0 + i * L.lh;
          wyRuns(vis, p.highlight).forEach(([t, h]) => { x += wyText(ctx, t, x, y, p.bodyFont, L.fs, 800, h ? p.accent : p.text, 'left'); });
          caret = [x, y];
        });
        if (caret && p.typing && lt < tEnd + 0.5 && Math.floor(lt * 3) % 2 === 0) { ctx.fillStyle = p.accent; ctx.fillRect(caret[0] + 6, caret[1] - L.fs * 0.4, 5, L.fs * 0.8); }
        ctx.restore();
      }
      ctx.restore();
    },
  };

  /* ---------- W11. NAPIS NA ŚRODKU (loop) ---------- */
  const WY_MAP = { W: 0, Y: 1, J: 2, A: 3, D: 4, Z: 7, E: 8 };
  // układ liter w jednostkach logo (wysokość wersalika 490)
  function wyTitleLayout(text, font) {
    const lines = String(text || '').split('\n').map(ln => {
      const items = []; let x = 0, hi = false;
      for (const ch of Array.from(ln)) {
        if (ch === '*') { hi = !hi; continue; }
        const up = ch.toLocaleUpperCase('pl');
        if (up === ' ') { x += 150; continue; }
        let it;
        if (up === 'C') { const g = WY_LOGO[6]; it = { t: 'c', g: 6, x, w: g.x1 - g.x0 }; }
        else if (font === 'logo' && WY_MAP[up] != null) { const g = WY_LOGO[WY_MAP[up]]; it = { t: 'g', g: WY_MAP[up], x, w: g.x1 - g.x0 }; }
        else { const fnt = font === 'logo' ? 'Anton' : font; mctx.font = F(fnt, 570); const m = mctx.measureText(up); const l = m.actualBoundingBoxLeft || 0, r = m.actualBoundingBoxRight || m.width; it = { t: 'f', ch: up, fnt, x, w: l + r, l }; }
        it.hi = hi; items.push(it); x += it.w + 26;
      }
      return { items, w: Math.max(0, x - 26) };
    });
    return { lines, w: Math.max(1, ...lines.map(l => l.w)) };
  }
  TPL.wyTitle = {
    label: 'Napis na środku – loop (Wyjadacze)',
    desc: 'Wyjadacze: np. W DZISIEJSZYM ODCINKU – krój z logo, C zamienione na sygnet, literki podskakują w pętli',
    dur: 4,
    defaults: Object.assign({}, WY_DEF, { msg: 'W DZISIEJSZYM ODCINKU', font: 'logo', size: 150, txtCol: WY.pap, sygCol: WY.lime, bounce: 26, period: 1, wave: 0.12, chomp: true, shadow: true, intro: false }),
    fields: [
      SKIN_OPT,
      { k: 'msg', l: 'Napis (nowa linia = Enter)', t: 'textarea' },
      { k: 'size', l: 'Wysokość liter (px)', t: 'num', min: 30, max: 500, step: 2 },
      { k: 'bounce', l: 'Wysokość podskoku (px)', t: 'num', min: 0, max: 120, step: 1 },
      { k: 'period', l: 'Czas jednego podskoku (s)', t: 'num', min: 0.3, max: 4, step: 0.05 },
      { k: 'wave', l: 'Opóźnienie fali między literami (s)', t: 'num', min: 0, max: 0.5, step: 0.01 },
      { k: 'chomp', l: 'Sygnet C „gryzie” w rytm', t: 'bool' },
      { k: 'intro', l: 'Wejście i wyjście (wyłącz dla czystej pętli)', t: 'bool' },
      { k: 'txtCol', l: 'Kolor liter', t: 'color' },
      { k: 'sygCol', l: 'Kolor sygnetu C', t: 'color' },
      { k: 'shadow', l: 'Cień pod napisem', t: 'bool' },
      { k: 'bg', l: 'Kolor cienia', t: 'color' },
      { k: 'font', l: 'Krój liter', t: 'select', o: [['logo', 'Krój z logo WYJADACZE'], ...FONT_OPTS] },
    ],
    box(p) { const L = wyTitleLayout(p.msg, p.font), s = p.size / 490; return { w: L.w * s + 80, h: (L.lines.length * 680 - 130) * s + p.bounce * 2 + 80 }; },
    natural() { return 4; },
    draw(ctx, p, lt, dur) {
      const L = wyTitleLayout(p.msg, p.font), s = p.size / 490, n = L.lines.length;
      // okres dopasowany tak, żeby pętla się domykała
      const per = dur / Math.max(1, Math.round(dur / Math.max(0.2, p.period)));
      let ga = 1, gs = 1;
      if (p.intro) { const a = oQ(P(lt, 0, 0.45)), o = wyFade(lt, dur, 0.35); ga = Math.min(a * 1.5, 1) * o; gs = (0.85 + 0.15 * a) * (1 - 0.06 * (1 - o)); }
      if (ga <= 0) return;
      ctx.save(); ctx.globalAlpha *= ga; ctx.scale(gs * s, gs * s);
      let idx = 0;
      L.lines.forEach((ln, li) => {
        const by = (li - (n - 1) / 2) * 680, x0 = -ln.w / 2;
        ln.items.forEach(it => {
          const ph = ((lt / per - idx * p.wave / per) % 1 + 1) % 1, idx0 = idx++;
          const hop = Math.sin(Math.PI * ph), y = -Math.pow(hop, 0.8) * p.bounce / s;
          const land = ph < 0.12 ? 1 - ph / 0.12 : ph > 0.94 ? (ph - 0.94) / 0.06 : 0;
          let sx = 1 + 0.06 * land, sy = 1 - 0.08 * land;
          if (it.t === 'c' && p.chomp) { const k = Math.max(0, Math.sin(Math.PI * clamp(ph / 0.25, 0, 1))); sx += 0.07 * k; sy -= 0.1 * k; }
          const cx = x0 + it.x + it.w / 2, base = by;
          const paint = (col, dy) => {
            ctx.save(); ctx.translate(cx, base + y + dy); ctx.scale(sx, sy); ctx.translate(-cx, -245 - y * 0);
            if (it.t === 'f') { ctx.font = F(it.fnt, 570); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = col; ctx.fillText(it.ch, x0 + it.x + it.l, 489); }
            else { const g = WY_LOGO[it.g]; ctx.translate(x0 + it.x - g.x0, 0); wyGlyph(ctx, it.g, col); }
            ctx.restore();
          };
          if (p.shadow) { ctx.save(); ctx.globalAlpha *= 0.35; paint(p.bg, 26 - y * 0.35); ctx.restore(); }
          paint(it.t === 'c' || it.hi ? p.sygCol : p.txtCol, 0);
        });
      });
      ctx.restore();
    },
  };


  /* ---------- W12. TYTUŁ NA ŚRODEK ---------- */
  TPL.wyHead = {
    label: 'Tytuł na środek (Wyjadacze)',
    desc: 'Wyjadacze: duży tytuł krojem z logo, C jako sygnet, litery wskakują z gryzem; *słowa w gwiazdkach* na limonkowo',
    dur: 5,
    defaults: Object.assign({}, WY_DEF, { msg: 'NAJLEPSZY *SMASH BURGER*\nW TRÓJMIEŚCIE?', sub: 'ODCINEK 12', font: 'logo', size: 170, maxW: 1700, txtCol: WY.pap, sygCol: WY.lime, stagger: 0.035, idle: true, shadow: true, crumbs: true }),
    fields: [
      SKIN_OPT,
      { k: 'msg', l: 'Tytuł (Enter = nowa linia, *gwiazdki* = limonkowe słowa)', t: 'textarea' },
      { k: 'sub', l: 'Podpis w pigułce pod spodem (puste = brak)', t: 'text' },
      { k: 'size', l: 'Wysokość liter (px)', t: 'num', min: 40, max: 400, step: 2 },
      { k: 'maxW', l: 'Maks. szerokość (zmniejsza za długi tytuł)', t: 'num', min: 400, max: 1900, step: 10 },
      { k: 'stagger', l: 'Odstęp między literami (s)', t: 'num', min: 0, max: 0.2, step: 0.005 },
      { k: 'idle', l: 'Delikatne bujanie w trakcie', t: 'bool' },
      { k: 'crumbs', l: 'Okruszki przy C', t: 'bool' },
      { k: 'shadow', l: 'Cień', t: 'bool' },
      { k: 'txtCol', l: 'Kolor liter', t: 'color' },
      { k: 'sygCol', l: 'Kolor sygnetu i wyróżnień', t: 'color' },
      { k: 'bg', l: 'Kolor cienia / tekstu w pigułce', t: 'color' },
      { k: 'red', l: 'Okruszki (drugi kolor)', t: 'color' },
      { k: 'font', l: 'Krój liter', t: 'select', o: [['logo', 'Krój z logo WYJADACZE'], ...FONT_OPTS] },
      { k: 'bodyFont', l: 'Czcionka podpisu', t: 'select', o: FONT_OPTS },
    ],
    geo(p) {
      const L = wyTitleLayout(p.msg, p.font), s = Math.min(p.size / 490, p.maxW / L.w), th = (L.lines.length * 680 - 130) * s;
      return { L, s, th, subH: p.sub ? 88 : 0 };
    },
    box(p) { const G = this.geo(p); return { w: G.L.w * G.s + 100, h: G.th + (G.subH ? G.subH + 40 : 0) + 160 }; },
    natural(p) { const n = Array.from(String(p.msg || '').replace(/[\s*]/g, '')).length; return Math.ceil((0.6 + n * p.stagger + 3.2) * 10) / 10; },
    draw(ctx, p, lt, dur, env) {
      const G = this.geo(p), L = G.L, s = G.s, n = L.lines.length, seed = hash(env.id || 'wyhead');
      const total = L.lines.reduce((a, l) => a + l.items.length, 0), yOff = G.subH ? -(G.subH + 40) / 2 : 0;
      const tOut = dur - 0.5;
      let idx = 0, crumbAt = [];
      ctx.save(); ctx.translate(0, yOff);
      L.lines.forEach((ln, li) => {
        const by = (li - (n - 1) / 2) * 680, x0 = -ln.w / 2;
        ln.items.forEach(it => {
          const i = idx++, ti = 0.08 + i * p.stagger, q = P(lt, ti, ti + 0.42); if (q <= 0) return;
          const oi = tOut + (total - 1 - i) * Math.min(0.02, 0.3 / total), o = E.inBack(P(lt, oi, oi + 0.3), 1.8); if (o >= 1) return;
          const e = E.outBack(q, 2.0), cx = x0 + it.x + it.w / 2;
          let y = (1 - E.outCubic(q)) * 260 + o * 300, sx = 0.4 + 0.6 * e, sy = sx;
          const land = lt - (ti + 0.3); if (land > 0 && land < 0.3) { const k = Math.sin(Math.PI * land / 0.3); sx *= 1 + 0.07 * k; sy *= 1 - 0.09 * k; }
          if (p.idle) y += -Math.sin((lt - ti) * 2.4 - i * 0.35) * 10 * P(lt, ti + 0.5, ti + 1.2);
          if (it.t === 'c') { const d = lt - (ti + 0.35); if (d > 0 && d < 0.35) { const k = Math.sin(Math.PI * d / 0.35); sx *= 1 + 0.14 * k; sy *= 1 - 0.2 * k; } crumbAt.push([ti + 0.35, (cx + it.w * 0.3) * s, (by - 60) * s]); }
          const paint = (col, dy) => {
            ctx.save(); ctx.scale(s, s); ctx.translate(cx, by + y + dy); ctx.scale(sx, sy * (1 - 0.3 * o)); ctx.translate(-cx, -245);
            if (it.t === 'f') { ctx.font = F(it.fnt, 570); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = col; ctx.fillText(it.ch, x0 + it.x + it.l, 489); }
            else { const g = WY_LOGO[it.g]; ctx.translate(x0 + it.x - g.x0, 0); wyGlyph(ctx, it.g, col); }
            ctx.restore();
          };
          ctx.save(); ctx.globalAlpha *= Math.min(1, q * 2.5) * (1 - o);
          if (p.shadow) { ctx.save(); ctx.globalAlpha *= 0.35; paint(p.bg, 24); ctx.restore(); }
          paint(it.t === 'c' || it.hi ? p.sygCol : p.txtCol, 0);
          ctx.restore();
        });
      });
      ctx.restore();
      if (p.crumbs) crumbAt.forEach(([t, x, y], j) => wyCrumbs(ctx, lt, t, x, y + yOff, seed + j * 11, [p.sygCol, p.red, p.txtCol]));
      if (p.sub) {
        const ts = 0.2 + total * p.stagger, a = E.outBack(P(lt, ts, ts + 0.4), 1.5), o = P(lt, tOut + 0.1, tOut + 0.4);
        if (a > 0 && o < 1) {
          const fs = 40, w = wyW(p.sub, p.bodyFont, fs, 800) + p.sub.length * 3 + 60, h = G.subH, cy = yOff + G.th / 2 + 40 + h / 2;
          ctx.save(); ctx.globalAlpha *= 1 - o; ctx.translate(0, cy); ctx.scale(a, a);
          wyPill(ctx, -w / 2, -h / 2, w, h, p.sygCol);
          if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
          wyText(ctx, p.sub, 0, 1, p.bodyFont, fs, 800, p.bg, 'center');
          if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
          ctx.restore();
        }
      }
    },
  };

  /* ================= FIGHT MODE (gala) ================= */
  const FM = { red: '#a20606', black: '#000000', white: '#ffffff' };
  const FM_COLORS = [
    { k: 'red', l: 'Czerwony', t: 'color' },
    { k: 'black', l: 'Czarny (plakietki)', t: 'color' },
    { k: 'white', l: 'Biały (tekst)', t: 'color' },
  ];
  const FM_DEF = { red: FM.red, black: FM.black, white: FM.white, skin: 'fightmode' };
  function fmSet(c, size, w = 900, it = true, st = 'condensed') {
    c.font = (it ? 'italic ' : '') + w + ' ' + size + 'px Anybody, "Arial Narrow", Impact, sans-serif';
    try { c.fontStretch = st; } catch (e) {}
  }
  function fmW(text, size, w, it, st) { fmSet(mctx, size, w, it, st); const r = mctx.measureText(text || '').width; try { mctx.fontStretch = 'normal'; } catch (e) {} return r; }
  // tekst z *gwiazdkami* = drugi kolor; wyśrodkowany pionowo wg obrysu liter
  function fmRuns(text) { const out = []; let hi = false; String(text || '').split('*').forEach((s, i) => { if (i) hi = !hi; if (s) out.push([s, hi]); }); return out; }
  function fmTextW(text, size, w, it, st) { return fmRuns(text).reduce((a, [s]) => a + fmW(s, size, w, it, st), 0); }
  function fmText(ctx, text, x, cy, size, col, hiCol, o = {}) {
    const w = o.w || 900, it = o.it !== false, st = o.st || 'condensed', align = o.align || 'left';
    ctx.save(); fmSet(ctx, size, w, it, st); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    const m = ctx.measureText('HĘ'), a = m.actualBoundingBoxAscent || size * 0.72;
    const y = cy + a * 0.5 - (m.actualBoundingBoxDescent ? 0 : 0);
    const tw = fmTextW(text, size, w, it, st);
    let px = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
    const capY = cy + (ctx.measureText('H').actualBoundingBoxAscent || size * 0.72) / 2;
    fmRuns(text).forEach(([s, h]) => { ctx.fillStyle = h ? hiCol : col; ctx.fillText(s, px, capY); px += ctx.measureText(s).width; });
    ctx.restore();
    return tw;
  }
  const fmRoman = n => { n = Math.max(1, Math.min(39, Math.round(n))); const t = [['X', 10], ['IX', 9], ['V', 5], ['IV', 4], ['I', 1]]; let s = ''; for (const [r, v] of t) while (n >= v) { s += r; n -= v; } return s; };
  const fmEase = x => x >= 1 ? 1 : 1 - Math.pow(2, -10 * x); // outExpo

  /* ---------- F1. BELKA ---------- */
  TPL.fmBar = {
    label: 'Belka (Fight Mode)',
    desc: 'Fight Mode: czarna plakietka z nazwiskiem, czerwona plakietka nad nią, opcjonalnie biała pod spodem',
    dur: 5,
    defaults: Object.assign({}, FM_DEF, { name: 'JAN *„KOSA”* KOWALSKI', top: 'KATEGORIA 93 KG', bottom: '', size: 78 }),
    fields: [
      SKIN_OPT,
      { k: 'name', l: 'Główny tekst (*gwiazdki* = na czerwono)', t: 'text' },
      { k: 'top', l: 'Czerwona plakietka nad (puste = brak)', t: 'text' },
      { k: 'bottom', l: 'Biała plakietka pod (puste = brak)', t: 'text' },
      { k: 'size', l: 'Wielkość tekstu', t: 'num', min: 30, max: 160, step: 1 },
      ...FM_COLORS,
    ],
    layout(p) {
      const s = p.size, nw = fmTextW(p.name, s, 900, true), mh = s * 1.42, mw = nw + s * 0.9;
      const ts = s * 0.44, tw = p.top ? fmTextW(p.top, ts, 900, true, 'semi-condensed') + ts * 1.3 : 0, th = ts * 1.75;
      const bs = s * 0.4, bw = p.bottom ? fmTextW(p.bottom, bs, 800, true, 'semi-condensed') + bs * 1.3 : 0, bh = bs * 1.75;
      return { s, mh, mw, ts, tw, th, bs, bw, bh, W: Math.max(mw, tw, bw), H: (p.top ? th : 0) + mh + (p.bottom ? bh : 0) };
    },
    box(p) { const L = this.layout(p); return { w: L.W + 60, h: L.H + 60 }; },
    natural() { return 5; },
    draw(ctx, p, lt, dur) {
      const L = this.layout(p), x0 = -L.W / 2, y0 = -L.H / 2, my = y0 + (p.top ? L.th : 0);
      const out = P(lt, dur - 0.4, dur);
      // główna plakietka: czerwony pasek prowadzi, za nim czarna
      const a = fmEase(P(lt, 0, 0.45)), ao = E.inCubic(out);
      const wv = L.mw * a * (1 - ao), lead = Math.min(18, L.mw * 0.03);
      if (wv > 0) {
        ctx.save(); ctx.fillStyle = p.black; ctx.fillRect(x0 + L.mw * ao, my, Math.max(0, wv - lead * (1 - a)), L.mh);
        if (a < 1 || ao > 0) { ctx.fillStyle = p.red; ctx.fillRect(x0 + L.mw * ao + wv - lead, my, lead, L.mh); }
        ctx.beginPath(); ctx.rect(x0 + L.mw * ao, my, wv, L.mh); ctx.clip();
        const ta = E.outCubic(P(lt, 0.18, 0.55));
        fmText(ctx, p.name, x0 + L.s * 0.45 + (1 - ta) * -60, my + L.mh / 2, L.s, p.white, p.red);
        ctx.restore();
      }
      if (p.top) {
        const q = fmEase(P(lt, 0.25, 0.6)), qo = E.inCubic(P(lt, dur - 0.5, dur - 0.15));
        const w = L.tw * q * (1 - qo);
        if (w > 0) {
          ctx.save(); ctx.fillStyle = p.red; ctx.fillRect(x0, my - L.th, w, L.th);
          ctx.beginPath(); ctx.rect(x0, my - L.th, w, L.th); ctx.clip();
          fmText(ctx, p.top, x0 + L.ts * 0.65, my - L.th / 2, L.ts, p.white, p.black, { st: 'semi-condensed' });
          ctx.restore();
        }
      }
      if (p.bottom) {
        const q = fmEase(P(lt, 0.4, 0.75)), qo = E.inCubic(P(lt, dur - 0.55, dur - 0.2));
        const w = L.bw * q * (1 - qo), by = my + L.mh;
        if (w > 0) {
          ctx.save(); ctx.fillStyle = p.white; ctx.fillRect(x0, by, w, L.bh);
          ctx.beginPath(); ctx.rect(x0, by, w, L.bh); ctx.clip();
          fmText(ctx, p.bottom, x0 + L.bs * 0.65, by + L.bh / 2, L.bs, p.black, p.red, { w: 800, st: 'semi-condensed' });
          ctx.restore();
        }
      }
    },
  };

  /* ---------- F2. SUBSKRYBUJ ---------- */
  TPL.fmSub = {
    label: 'Subskrybuj (Fight Mode)',
    desc: 'Fight Mode: czarna plakietka z logo, czerwony przycisk SUBSKRYBUJ i dzwonek',
    dur: 4.6,
    defaults: Object.assign({}, FM_DEF, { name: 'FIGHT *MODE*', subs: 'SUBSKRYBUJ, ŻEBY NIE PRZEGAPIĆ GALI', logo: '', btn: 'SUBSKRYBUJ', btnDone: 'SUBSKRYBUJESZ', bell: true, showCursor: true }),
    fields: [
      SKIN_OPT,
      { k: 'name', l: 'Nazwa (*gwiazdki* = na czerwono)', t: 'text' },
      { k: 'subs', l: 'Podpis (puste = brak)', t: 'text' },
      { k: 'logo', l: 'Logo (opcjonalnie – kwadratowe pole po lewej)', t: 'image' },
      { k: 'btn', l: 'Tekst przycisku', t: 'text' },
      { k: 'btnDone', l: 'Tekst po kliknięciu', t: 'text' },
      { k: 'bell', l: 'Dzwonek', t: 'bool' },
      { k: 'showCursor', l: 'Kursor', t: 'bool' },
      ...FM_COLORS,
    ],
    layout(p) {
      const H = 150, lg = p.logo ? H : 0, ns = 62, nw = fmTextW(p.name, ns, 900, true), ss = 24, sw = p.subs ? fmTextW(p.subs, ss, 700, true, 'semi-condensed') : 0;
      const bs = 34, bw = Math.max(fmTextW(p.btn, bs, 900, true), fmTextW(p.btnDone + ' ✓', bs, 900, true)) + 64, bell = p.bell ? 96 : 0;
      const tx = lg + 36, W = tx + Math.max(nw, sw) + 44 + bw + (bell ? bell + 14 : 0) + 27;
      return { H, lg, ns, ss, bs, bw, bell, tx, W };
    },
    box(p) { const L = this.layout(p); return { w: L.W + 60, h: L.H + 140, oy: 25 }; },
    natural() { return 4.6; },
    draw(ctx, p, lt, dur) {
      const L = this.layout(p), x0 = -L.W / 2, y0 = -L.H / 2, tc = 1.45, tc2 = tc + 0.95;
      const a = fmEase(P(lt, 0, 0.45)), o = E.inCubic(P(lt, dur - 0.35, dur));
      if (a <= 0 || o >= 1) return;
      ctx.save();
      const w = L.W * a * (1 - o), xs = x0 + L.W * o;
      ctx.fillStyle = p.red; ctx.fillRect(xs, y0, Math.min(w, 14), L.H);
      ctx.fillStyle = p.black; ctx.fillRect(xs + 14, y0, Math.max(0, w - 14), L.H);
      ctx.beginPath(); ctx.rect(xs, y0, w, L.H); ctx.clip();
      if (L.lg) { const im = getImg(p.logo); ctx.fillStyle = p.red; ctx.fillRect(x0, y0, L.lg, L.H); if (im) { const r = Math.min((L.lg - 24) / im.naturalWidth, (L.H - 24) / im.naturalHeight); ctx.drawImage(im, x0 + (L.lg - im.naturalWidth * r) / 2, y0 + (L.H - im.naturalHeight * r) / 2, im.naturalWidth * r, im.naturalHeight * r); } }
      const ta = E.outCubic(P(lt, 0.2, 0.55)), tx = x0 + L.tx + (1 - ta) * -40;
      ctx.globalAlpha *= ta;
      if (p.subs) { fmText(ctx, p.name, tx, -16, L.ns, p.white, p.red); fmText(ctx, p.subs, tx, 36, L.ss, '#9a9a9a', p.red, { w: 700, st: 'semi-condensed' }); }
      else fmText(ctx, p.name, tx, 0, L.ns, p.white, p.red);
      ctx.globalAlpha /= ta || 1;
      const bh = 80, bx = x0 + L.W - 27 - (L.bell ? L.bell + 14 : 0) - L.bw, ba = fmEase(P(lt, 0.4, 0.8)), done = lt >= tc, [px, py] = press(lt, tc, 0.4);
      if (ba > 0) {
        ctx.save(); ctx.translate(bx + L.bw / 2 + (1 - ba) * 40, 0); ctx.scale(px, py);
        ctx.fillStyle = done ? '#1c1c1c' : p.red; ctx.fillRect(-L.bw / 2, -bh / 2, L.bw, bh);
        if (done) { ctx.strokeStyle = '#3a3a3a'; ctx.lineWidth = 3; ctx.strokeRect(-L.bw / 2 + 1.5, -bh / 2 + 1.5, L.bw - 3, bh - 3); }
        fmText(ctx, done ? p.btnDone + ' ✓' : p.btn, 0, 0, L.bs, p.white, p.white, { align: 'center' });
        ctx.restore();
      }
      let bellX = 0;
      if (L.bell) {
        bellX = x0 + L.W - 27 - L.bell / 2;
        const bA = fmEase(P(lt, tc + 0.1, tc + 0.45));
        if (bA > 0) {
          const on = lt >= tc2, [qx, qy] = press(lt, tc2, 0.5), d = lt - tc2, swing = on && d < 1.1 ? Math.sin(d * 22) * 0.45 * Math.exp(-d * 3.5) : 0;
          ctx.save(); ctx.globalAlpha *= bA; ctx.translate(bellX, 0); ctx.scale(qx, qy);
          ctx.fillStyle = on ? p.red : '#1c1c1c'; ctx.fillRect(-L.bell / 2, -L.bell / 2 + 4, L.bell, L.bell - 8);
          ctx.translate(0, -16); ctx.rotate(swing); ctx.translate(0, 16);
          wyIcon(ctx, ICON.bell, 52, p.white, null);
          ctx.restore();
        }
      }
      ctx.restore();
      if (p.showCursor) {
        const pts = [[0.75, bx + L.bw + 140, 200], [tc - 0.08, bx + L.bw * 0.55, 12], [tc + 0.25, bx + L.bw * 0.55, 12]];
        if (L.bell) pts.push([tc2 - 0.08, bellX + 4, 10], [tc2 + 0.3, bellX + 4, 10], [tc2 + 0.9, bellX + 120, 190]); else pts.push([tc + 0.9, bx + L.bw + 120, 190]);
        const tEnd = L.bell ? tc2 : tc, [kx, ky] = path(lt, pts);
        ctx.save(); ctx.globalAlpha *= P(lt, 0.75, 0.95) * (1 - P(lt, tEnd + 0.45, tEnd + 0.85)); cursor(ctx, kx, ky, 1, Math.abs(lt - tc) < 0.08 || Math.abs(lt - tc2) < 0.08); ctx.restore();
      }
    },
  };

  /* ---------- F3. TYTUŁ RUNDY (pełny ekran) ---------- */
  let fmSmokeCv = null;
  function fmSmoke() {
    if (fmSmokeCv) return fmSmokeCv;
    const W = 384, H = 216, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), img = x.createImageData(W, H), R = rng(777);
    const grid = (n) => { const g = []; for (let i = 0; i < (n + 1) * (n + 1); i++) g.push(R()); return g; };
    const oct = [[6, 0.5], [12, 0.27], [24, 0.15], [48, 0.08]].map(([n, a]) => ({ n, a, g: grid(n) }));
    const sm = t => t * t * (3 - 2 * t);
    for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) {
      let v = 0;
      for (const o of oct) { const fx = X / W * o.n, fy = y / H * o.n * H / W * 1.0, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy), N = o.n + 1, g = (a, b) => o.g[(Math.min(b, o.n) * N + Math.min(a, o.n))];
        v += o.a * lerp(lerp(g(ix, iy), g(ix + 1, iy), tx), lerp(g(ix, iy + 1), g(ix + 1, iy + 1), tx), ty); }
      v = clamp((v - 0.35) * 1.9, 0, 1); const i = (y * W + X) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = Math.round(255 * Math.pow(v, 1.3));
    }
    x.putImageData(img, 0, 0); fmSmokeCv = c; return c;
  }
  /* ---------- SROKA (siłownia/dieta) – glass iOS, niebieski, pion 1080×1920 ---------- */
  function srWrap(text, font, maxW) {
    mctx.font = font; const out = [];
    String(text || '').split('\n').forEach(par => {
      let line = '';
      par.split(/\s+/).filter(Boolean).forEach(w => { const t = line ? line + ' ' + w : w; if (mctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; });
      out.push(line);
    });
    return out;
  }
  function srBlobs(ctx, fw, fh, t, p, k = 1) {
    const B = [[0.15, 0.18, 0.55, p.c1], [0.85, 0.35, 0.5, p.c2], [0.3, 0.75, 0.6, p.c3], [0.8, 0.9, 0.45, p.c1]];
    B.forEach(([x, y, r, c], i) => {
      const cx = (x + 0.06 * Math.sin(t * 0.5 + i * 1.7)) * fw - fw / 2, cy = (y + 0.04 * Math.cos(t * 0.4 + i)) * fh - fh / 2, R = r * fw * k;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.75; ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    });
    ctx.globalAlpha = 1;
  }
  function srGlass(ctx, x, y, w, h, r, p, fw, fh, t, a = 1, strong = 0.12) {
    ctx.save(); ctx.globalAlpha *= a;
    ctx.shadowColor = 'rgba(0,10,40,0.45)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 24;
    rr(ctx, x, y, w, h, r); ctx.fillStyle = 'rgba(20,60,140,0.25)'; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.save(); rr(ctx, x, y, w, h, r); ctx.clip();
    if (p.bgMode !== 'none' && p.bgMode !== 'green') { ctx.globalAlpha *= 0.9; srBlobs(ctx, fw, fh, t, p, 1.5); ctx.globalAlpha = a; }
    const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, `rgba(255,255,255,${strong + 0.08})`); g.addColorStop(0.5, `rgba(255,255,255,${strong})`); g.addColorStop(1, `rgba(170,215,255,${strong + 0.04})`);
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    const hl = ctx.createLinearGradient(0, y, 0, y + Math.min(h, 160)); hl.addColorStop(0, 'rgba(255,255,255,0.22)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hl; ctx.fillRect(x, y, w, Math.min(h, 160));
    ctx.restore();
    const bg = ctx.createLinearGradient(x, y, x + w * 0.6, y + h); bg.addColorStop(0, 'rgba(255,255,255,0.85)'); bg.addColorStop(0.45, 'rgba(255,255,255,0.18)'); bg.addColorStop(1, 'rgba(160,210,255,0.55)');
    rr(ctx, x + 1, y + 1, w - 2, h - 2, r); ctx.strokeStyle = bg; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();
  }
  const SR_DEF = { skin: 'sroka', bgMode: 'blue', bg1: '#04122e', bg2: '#0b3d91', c1: '#1e7bff', c2: '#39c2ff', c3: '#6a5cff', accent: '#7cc8ff', txt: '#ffffff' };
  const SR_COLORS = [
    { k: 'bg1', l: 'Tło – góra', t: 'color' }, { k: 'bg2', l: 'Tło – dół', t: 'color' },
    { k: 'c1', l: 'Plama światła 1', t: 'color' }, { k: 'c2', l: 'Plama światła 2', t: 'color' }, { k: 'c3', l: 'Plama światła 3', t: 'color' },
    { k: 'accent', l: 'Akcent (linki, ikony)', t: 'color' }, { k: 'txt', l: 'Tekst', t: 'color' },
  ];
  const SR_BG = { k: 'bgMode', l: 'Tło', t: 'select', o: [['blue', 'Niebieskie tło z poświatą'], ['none', 'Przezroczyste (na wideo)'], ['green', 'Green screen']] };
  function srBg(ctx, p, fw, fh, t) {
    if (p.bgMode === 'none') return;
    if (p.bgMode === 'green') { ctx.fillStyle = '#00ff00'; ctx.fillRect(-fw / 2 - 2, -fh / 2 - 2, fw + 4, fh + 4); return; }
    const g = ctx.createLinearGradient(0, -fh / 2, 0, fh / 2); g.addColorStop(0, p.bg1); g.addColorStop(1, p.bg2);
    ctx.fillStyle = g; ctx.fillRect(-fw / 2 - 2, -fh / 2 - 2, fw + 4, fh + 4); srBlobs(ctx, fw, fh, t, p);
  }
  const SRF = (w, s, it) => `${it ? 'italic ' : ''}${w} ${Math.round(s)}px Inter, "SF Pro Display", system-ui, sans-serif`;
  TPL.srStudy = {
    label: 'Badanie naukowe – karta (Sroka, glass)',
    desc: 'Sroka: szklana (glass iOS) niebieska karta artykułu naukowego – typ, data, tytuł, autorzy, afiliacje, czasopismo, DOI + wniosek. Pion 1080×1920 pod rolki',
    fmt: [1080, 1920],
    dur: 8,
    defaults: Object.assign({}, SR_DEF, { bgMode: 'none',
      label: 'BADANIE NAUKOWE', kind: 'Article', date: '24 October 2020', pages: '17 Pages',
      title: 'Different Amounts of Water Supplementation Improved Cognitive Performance and Mood among Young Adults after 12 h Water Restriction in Baoding, China: A Randomized Controlled Trial (RCT)',
      authors: 'Jianfen Zhang¹˒², Na Zhang¹˒², Hairong He¹˒², Songming Du³ and Guansheng Ma¹˒²*',
      affil: '¹ Department of Nutrition and Food Hygiene, School of Public Health, Peking University, Beijing, China\n² Laboratory of Toxicological Research and Risk Assessment for Food Safety, Peking University, Beijing, China\n³ Chinese Nutrition Society, Beijing, China',
      journal: 'Int. J. Environ. Res. Public Health 2020, 17(21), 7792', doi: 'doi.org/10.3390/ijerph17217792',
      takeaway: 'Picie wody po 12 h bez niej poprawiło koncentrację, pamięć i nastrój',
    }),
    fields: [
      { k: 'shot', l: 'Zdjęcie / screen badania (dla Claude – nie pojawia się w animacji)', t: 'image' },
      { k: 'label', l: 'Plakietka nad kartą', t: 'text' },
      { k: 'kind', l: 'Typ (np. Article)', t: 'text' }, { k: 'date', l: 'Data', t: 'text' }, { k: 'pages', l: 'Strony', t: 'text' },
      { k: 'title', l: 'Tytuł badania', t: 'textarea' },
      { k: 'authors', l: 'Autorzy', t: 'textarea' },
      { k: 'affil', l: 'Afiliacje (każda w nowej linii, puste = brak)', t: 'textarea' },
      { k: 'journal', l: 'Czasopismo', t: 'text' }, { k: 'doi', l: 'DOI / link', t: 'text' },
      { k: 'takeaway', l: 'Wniosek pod kartą (puste = brak)', t: 'textarea' },
      SR_BG, ...SR_COLORS,
    ],
    box() { return { w: 1080, h: 1920 }; },
    natural() { return 8; },
    draw(ctx, p, lt, dur, env) {
      const fw = env.fw || 1080, fh = env.fh || 1920, U = Math.min(fw / 1080, fh / 1920);
      ctx.save(); ctx.translate(env.fx || 0, env.fy || 0);
      srBg(ctx, p, fw, fh, lt);
      const OUT = 0.5, o = E.inCubic(P(lt, dur - OUT, dur));
      ctx.scale(U, U);
      const W = 960, X = -W / 2, PAD = 54, IW = W - PAD * 2;
      // pomiar treści
      const fT = SRF(750, 54), tl = srWrap(p.title, fT, IW), lhT = 66;
      const fA = SRF(600, 30), al = srWrap(p.authors, fA, IW), lhA = 42;
      const fF = SRF(450, 24), fl = String(p.affil || '').trim() ? srWrap(p.affil, fF, IW) : [], lhF = 33;
      const fJ = SRF(500, 25, true), jl = srWrap(p.journal, fJ, IW), lhJ = 34;
      const fD = SRF(600, 25), dl = p.doi ? srWrap(p.doi, fD, IW) : [];
      let H = PAD + 58 + 64 + tl.length * lhT + 26 + al.length * lhA + (fl.length ? 22 + fl.length * lhF : 0) + 30 + 2 + 26 + jl.length * lhJ + dl.length * lhJ + PAD;
      const fK = SRF(700, 40), kl = String(p.takeaway || '').trim() ? srWrap(p.takeaway, fK, W - 210) : [], KH = kl.length ? kl.length * 52 + 70 : 0;
      const LBH = 76, total = LBH + 34 + H + (KH ? 40 + KH : 0);
      let y0 = -total / 2 - 20;
      const vis = 1 - o;
      // plakietka
      const la = E.outBack(P(lt, 0.3, 0.8)), lw = (mctx.font = SRF(700, 30), mctx.measureText(p.label).width) + 120;
      if (la > 0 && p.label) {
        ctx.save(); ctx.translate(0, y0 + LBH / 2 + (1 - P(lt, 0.3, 0.8)) * -40); ctx.globalAlpha *= Math.min(1, P(lt, 0.3, 0.6)) * vis;
        srGlass(ctx, -lw / 2, -LBH / 2, lw, LBH, LBH / 2, p, fw / U, fh / U, lt, 1, 0.16);
        // ikona dokumentu
        ctx.save(); ctx.translate(-lw / 2 + 48, 0); ctx.strokeStyle = p.accent; ctx.lineWidth = 3.5; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(-11, -16); ctx.lineTo(5, -16); ctx.lineTo(13, -8); ctx.lineTo(13, 16); ctx.lineTo(-11, 16); ctx.closePath(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-5, -2); ctx.lineTo(7, -2); ctx.moveTo(-5, 6); ctx.lineTo(7, 6); ctx.stroke(); ctx.restore();
        ctx.font = SRF(700, 30); ctx.fillStyle = p.txt; ctx.textBaseline = 'middle'; ctx.letterSpacing = '2px'; ctx.fillText(p.label, -lw / 2 + 80, 2); ctx.letterSpacing = '0px';
        ctx.restore();
      }
      y0 += LBH + 34;
      // karta
      const ca = P(lt, 0.1, 0.75), cs = lerp(0.9, 1, E.outBack(ca, 1.2)), cy = (1 - E.outCubic(ca)) * 160;
      if (ca <= 0) { ctx.restore(); return; }
      ctx.save(); ctx.translate(0, y0 + H / 2 + cy); ctx.scale(cs * (1 - 0.04 * o), cs * (1 - 0.04 * o)); ctx.translate(0, -H / 2);
      ctx.globalAlpha *= Math.min(1, ca * 2) * vis;
      srGlass(ctx, X, 0, W, H, 46, p, fw / U, fh / U, lt, 1, 0.1);
      // połysk
      [[3.2, 1.0], [7.2, 1.0]].forEach(([t0, d]) => { const s = P(lt, t0, t0 + d); if (s > 0 && s < 1) { ctx.save(); rr(ctx, X, 0, W, H, 46); ctx.clip(); const sx = X - 300 + (W + 600) * E.inOut(s); const g = ctx.createLinearGradient(sx - 160, 0, sx + 160, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.16)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.transform(1, 0, -0.35, 1, 0, 0); ctx.fillStyle = g; ctx.fillRect(sx - 400, 0, 800, H); ctx.restore(); } });
      const fade = (t0, d = 0.4) => E.outCubic(P(lt, t0, t0 + d));
      let y = PAD;
      ctx.textBaseline = 'alphabetic';
      // wiersz: typ + OA + data | strony
      { const a = fade(0.7); ctx.save(); ctx.globalAlpha *= a; ctx.translate((1 - a) * -30, 0);
        ctx.font = SRF(600, 26); const kw = ctx.measureText(p.kind).width + 40;
        rr(ctx, X + PAD, y, kw, 50, 14); ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = p.txt; ctx.fillText(p.kind, X + PAD + 20, y + 34);
        // ikona open access
        const ox = X + PAD + kw + 32, oy = y + 26; ctx.strokeStyle = p.accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(ox, oy + 5, 9, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(ox, oy - 8, 7, Math.PI, Math.PI * 1.95); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = SRF(500, 26); ctx.fillText(p.date, ox + 28, y + 34);
        ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText(p.pages, X + W - PAD, y + 34); ctx.textAlign = 'left';
        ctx.restore(); }
      y += 58 + 64;
      // tytuł – linie wjeżdżają od dołu
      ctx.font = fT;
      tl.forEach((l, i) => { const a = P(lt, 0.95 + i * 0.1, 1.45 + i * 0.1); if (a <= 0) return; ctx.save(); ctx.beginPath(); ctx.rect(X, y + i * lhT - 56, W, lhT + 4); ctx.clip(); ctx.globalAlpha *= Math.min(1, a * 2); ctx.fillStyle = p.txt; ctx.fillText(l, X + PAD, y + i * lhT + (1 - E.outCubic(a)) * lhT); ctx.restore(); });
      y += tl.length * lhT + 26;
      // autorzy + podkreślenie
      { const a = fade(1.6, 0.5); ctx.save(); ctx.globalAlpha *= a; ctx.font = fA; ctx.fillStyle = p.accent;
        al.forEach((l, i) => { ctx.fillText(l, X + PAD, y + i * lhA); const lw2 = ctx.measureText(l).width * E.inOut(P(lt, 1.8 + i * 0.15, 2.4 + i * 0.15)); ctx.fillRect(X + PAD, y + i * lhA + 7, lw2, 2.5); });
        ctx.restore(); }
      y += al.length * lhA;
      // afiliacje
      if (fl.length) { y += 22; ctx.font = fF; fl.forEach((l, i) => { const a = fade(2.1 + i * 0.07, 0.35); ctx.save(); ctx.globalAlpha *= a * 0.78; ctx.fillStyle = p.txt; ctx.fillText(l, X + PAD + (1 - a) * 20, y + i * lhF); ctx.restore(); }); y += fl.length * lhF; }
      // linia
      y += 30; { const a = E.inOut(P(lt, 2.4, 2.9)); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(X + PAD, y, IW * a, 2); }
      y += 2 + 26 + 8;
      // czasopismo + DOI
      { const a = fade(2.6); ctx.save(); ctx.globalAlpha *= a; ctx.font = fJ; ctx.fillStyle = 'rgba(255,255,255,0.88)'; jl.forEach((l, i) => ctx.fillText(l, X + PAD, y + i * lhJ)); ctx.restore(); }
      y += jl.length * lhJ;
      if (dl.length) { ctx.font = fD; dl.forEach((l, i) => { const n = Math.floor(l.length * P(lt, 2.85, 3.6)); if (!n) return; ctx.fillStyle = p.accent; ctx.fillText(l.slice(0, n), X + PAD, y + i * lhJ); }); }
      ctx.restore();
      // wniosek
      if (kl.length) {
        const ky = y0 + H + 40 + cy, a = P(lt, 3.3, 3.9), ks = E.outBack(a, 1.6);
        if (a > 0) {
          ctx.save(); ctx.translate(0, ky + KH / 2); ctx.scale(ks, ks); ctx.globalAlpha *= Math.min(1, a * 2) * vis;
          srGlass(ctx, X, -KH / 2, W, KH, 40, p, fw / U, fh / U, lt, 1, 0.14);
          // ikona ✓ w kółku
          const ix = X + 80; const cp = E.inOut(P(lt, 3.6, 4.0));
          ctx.beginPath(); ctx.arc(ix, 0, 36, 0, Math.PI * 2); ctx.fillStyle = p.accent; ctx.globalAlpha *= 0.95; ctx.fill(); ctx.globalAlpha /= 0.95;
          ctx.strokeStyle = '#06204d'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          ctx.beginPath(); ctx.moveTo(ix - 15, 1); if (cp > 0) { const p1 = Math.min(1, cp / 0.4), p2 = Math.max(0, (cp - 0.4) / 0.6); ctx.lineTo(ix - 15 + 11 * p1, 1 + 12 * p1); if (p2 > 0) ctx.lineTo(ix - 4 + 21 * p2, 13 - 26 * p2); ctx.stroke(); }
          ctx.font = fK; ctx.fillStyle = p.txt; ctx.textBaseline = 'middle';
          kl.forEach((l, i) => ctx.fillText(l, X + 150, (i - (kl.length - 1) / 2) * 52 + 2));
          ctx.restore();
        }
      }
      ctx.restore();
    },
  };
  TPL.srTip = {
    label: 'Porada / ciekawostka – okienko (Sroka, glass)',
    desc: 'Sroka: małe szklane okienko u góry jak powiadomienie iOS – ikonka, nagłówek PORADA/CIEKAWOSTKA i tekst (*gwiazdki* = akcent). Pion 1080×1920',
    fmt: [1080, 1920],
    dur: 5,
    defaults: Object.assign({}, SR_DEF, { bgMode: 'none', head: 'CIEKAWOSTKA', time: 'teraz', msg: 'Człowiek powinien pić *2–2,5 l wody* dziennie', icon: 'drop', pos: 0.13 }),
    fields: [
      { k: 'head', l: 'Nagłówek (np. CIEKAWOSTKA, PORADA)', t: 'text' },
      { k: 'time', l: 'Napis z prawej (np. teraz, puste = brak)', t: 'text' },
      { k: 'msg', l: 'Tekst (*gwiazdki* = kolor akcentu)', t: 'textarea' },
      { k: 'icon', l: 'Ikonka', t: 'select', o: [['drop', 'Kropla wody'], ['bulb', 'Żarówka (porada)'], ['info', 'Info „i”'], ['dumbbell', 'Hantel (siłownia)'], ['apple', 'Jabłko (dieta)']] },
      { k: 'pos', l: 'Wysokość okienka (0 = sama góra, 1 = dół)', t: 'num', min: 0, max: 1, step: 0.01 },
      SR_BG, ...SR_COLORS,
    ],
    box() { return { w: 1080, h: 1920 }; },
    natural() { return 5; },
    draw(ctx, p, lt, dur, env) {
      const fw = env.fw || 1080, fh = env.fh || 1920, U = Math.min(fw / 1080, fh / 1920);
      ctx.save(); ctx.translate(env.fx || 0, env.fy || 0);
      srBg(ctx, p, fw, fh, lt);
      ctx.scale(U, U);
      const W = 940, X = -W / 2, PAD = 34, IC = 96, TX = X + PAD + IC + 28, TW = W - (TX - X) - PAD;
      // tekst z akcentem – zawijanie słowami
      const fM = SRF(650, 40), words = []; let hi = false;
      String(p.msg || '').split('*').forEach((seg, i) => { if (i) hi = !hi; seg.split(/(\s+)/).forEach(w => { if (w && !/^\s+$/.test(w)) words.push([w, hi]); else if (w && words.length) words[words.length - 1].sp = true; }); });
      mctx.font = fM; const sp = mctx.measureText(' ').width, lines = [[]]; let lw = 0;
      words.forEach(w => { const ww = mctx.measureText(w[0]).width; if (lw + ww > TW && lines[lines.length - 1].length) { lines.push([]); lw = 0; } lines[lines.length - 1].push([w[0], w[1], lw]); lw += ww + sp; });
      const LH = 52, H = Math.max(IC + PAD * 2, PAD + 40 + 18 + lines.length * LH + PAD - 8);
      const cy = -fh / U / 2 + 60 + (fh / U - 120 - H) * p.pos;
      // ruch: wpada z góry ze sprężyną, na końcu odjeżdża w górę
      const a = P(lt, 0.05, 0.75), o = E.inBack(P(lt, dur - 0.45, dur), 1.4);
      const spring = 1 - Math.exp(-6 * a * 1.4) * Math.cos(a * 11);
      const dy = (1 - spring) * -(H + 260) - o * (H + 400 + cy + fh / U / 2);
      const sx = 1 + 0.05 * Math.max(0, Math.sin(a * Math.PI)) * (1 - a), sy = 1 / sx;
      if (a <= 0) { ctx.restore(); return; }
      ctx.save(); ctx.translate(0, cy + H / 2 + dy); ctx.scale(sx * (1 - 0.05 * o), sy * (1 - 0.05 * o)); ctx.translate(0, -H / 2);
      ctx.globalAlpha *= Math.min(1, a * 4) * (1 - P(lt, dur - 0.2, dur));
      srGlass(ctx, X, 0, W, H, 44, p, fw / U, fh / U, lt, 1, 0.13);
      // połysk
      const sh = P(lt, 1.3, 2.2); if (sh > 0 && sh < 1) { ctx.save(); rr(ctx, X, 0, W, H, 44); ctx.clip(); const gx = X - 300 + (W + 600) * E.inOut(sh); const g = ctx.createLinearGradient(gx - 140, 0, gx + 140, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.transform(1, 0, -0.35, 1, 0, 0); ctx.fillStyle = g; ctx.fillRect(gx - 300, 0, 600, H); ctx.restore(); }
      // ikonka
      const icx = X + PAD + IC / 2, icy = PAD + IC / 2, ip = E.outBack(P(lt, 0.35, 0.8), 2.2), pul = 1 + 0.04 * Math.sin(lt * 4) * P(lt, 0.8, 1.2);
      ctx.save(); ctx.translate(icx, icy); ctx.scale(ip * pul, ip * pul);
      rr(ctx, -IC / 2, -IC / 2, IC, IC, 26); const ig = ctx.createLinearGradient(0, -IC / 2, 0, IC / 2); ig.addColorStop(0, p.c2); ig.addColorStop(1, p.c1); ctx.fillStyle = ig; ctx.fill();
      rr(ctx, -IC / 2 + 1, -IC / 2 + 1, IC - 2, IC - 2, 25); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (p.icon === 'drop') { ctx.beginPath(); ctx.moveTo(0, -30); ctx.bezierCurveTo(14, -10, 24, 2, 24, 13); ctx.arc(0, 13, 24, 0, Math.PI); ctx.bezierCurveTo(-24, 2, -14, -10, 0, -30); ctx.fill(); ctx.fillStyle = 'rgba(30,123,255,0.55)'; ctx.beginPath(); ctx.arc(-9, 14, 6, 0, Math.PI * 2); ctx.fill(); }
      else if (p.icon === 'bulb') { ctx.beginPath(); ctx.arc(0, -8, 20, Math.PI * 0.8, Math.PI * 2.2); ctx.lineTo(9, 18); ctx.lineTo(-9, 18); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(-8, 26); ctx.lineTo(8, 26); ctx.stroke(); }
      else if (p.icon === 'info') { ctx.beginPath(); ctx.arc(0, -20, 6, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 24); ctx.lineWidth = 10; ctx.stroke(); }
      else if (p.icon === 'dumbbell') { ctx.fillRect(-18, -4, 36, 8); [[-30, 14, 34], [-22, 8, 24], [16, 14, 34], [14, 8, 24]].forEach(([x, w, h], i) => { rr(ctx, i < 2 ? x : x + (i === 2 ? 0 : -6), -h / 2, w, h, 3); ctx.fill(); }); }
      else { ctx.beginPath(); ctx.moveTo(0, -12); ctx.bezierCurveTo(14, -24, 30, -12, 26, 6); ctx.bezierCurveTo(22, 24, 8, 30, 0, 24); ctx.bezierCurveTo(-8, 30, -22, 24, -26, 6); ctx.bezierCurveTo(-30, -12, -14, -24, 0, -12); ctx.fill(); ctx.beginPath(); ctx.moveTo(0, -12); ctx.quadraticCurveTo(2, -24, 10, -30); ctx.lineWidth = 4; ctx.stroke(); }
      ctx.restore();
      // nagłówek
      const ha = E.outCubic(P(lt, 0.45, 0.85));
      ctx.save(); ctx.globalAlpha *= ha; ctx.textBaseline = 'alphabetic'; ctx.font = SRF(750, 27); ctx.letterSpacing = '3px'; ctx.fillStyle = p.accent; ctx.fillText(p.head, TX + (1 - ha) * 20, PAD + 30); ctx.letterSpacing = '0px';
      if (p.time) { ctx.font = SRF(500, 26); ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillText(p.time, X + W - PAD, PAD + 30); }
      ctx.restore();
      // tekst – słowa wskakują po kolei
      ctx.font = fM; ctx.textBaseline = 'alphabetic'; let n = 0;
      lines.forEach((ln, li) => ln.forEach(([w, h, x]) => { const t0 = 0.6 + n++ * 0.05, wa = P(lt, t0, t0 + 0.35); if (wa <= 0) return; ctx.save(); ctx.globalAlpha *= Math.min(1, wa * 2); ctx.fillStyle = h ? p.accent : p.txt; ctx.fillText(w, TX + x, PAD + 40 + 18 + 36 + li * LH + (1 - E.outCubic(wa)) * 16); ctx.restore(); }));
      ctx.restore(); ctx.restore();
    },
  };
  // napisy „po co właściwie jeść / WĘGLOWODANY / podczas wysiłku?” – małe + wielkie + odręczne
  const SR_STOP = new Set('i a w z o u na do po od za że to się nie jak czy ale bo the of and kiedy przez dla przy ten ta tym jest są być aby albo oraz lub jego jej ich mnie tobie tak też już tylko prostu'.split(' '));
  function srCapSplit(text, maxW = 6) {
    const screens = [];
    String(text || '').replace(/[„”"''«»]/g, '').split('\n').map(l => l.trim()).filter(Boolean).forEach(line => {
      if (line.includes('*')) { screens.push(line); return; }
      const ws = line.split(/\s+/); let cur = [];
      const flush = () => { if (cur.length) screens.push(cur.join(' ')); cur = []; };
      ws.forEach((w, i) => { cur.push(w); const left = ws.length - i - 1; if ((/[,.;:!?–-]$/.test(w) && cur.length >= 3 && left >= 2) || cur.length >= maxW && left >= 2) flush(); });
      flush();
    });
    return screens.map(sc => {
      if (sc.includes('*')) { const m = sc.match(/^(.*?)\*(.+?)\*(.*)$/); return m ? { a: m[1].trim(), b: m[2].trim(), c: m[3].trim() } : { a: '', b: sc.replace(/\*/g, ''), c: '' }; }
      const ws = sc.split(/\s+/); let bi = -1, best = -1;
      ws.forEach((w, i) => { const c = w.replace(/[^\p{L}\d]/gu, ''); if (SR_STOP.has(c.toLowerCase())) return; const sc2 = c.length + (i > 0 ? 1 : 0) + (i === ws.length - 1 ? -3 : 0); if (sc2 > best) { best = sc2; bi = i; } });
      if (bi < 0) bi = ws.length - 1;
      // jeśli następne słowo też „mięsne” i krótkie – dołącz (np. TRACISZ WODĘ)
      let bj = bi; const nx = ws[bi + 1]; if (nx && !/[,.;:!?]$/.test(ws[bi]) && !SR_STOP.has(nx.replace(/[^\p{L}]/gu, '').toLowerCase()) && (ws[bi] + nx).length <= 13) bj = bi + 1;
      return { a: ws.slice(0, bi).join(' '), b: ws.slice(bi, bj + 1).join(' ').replace(/[,;:]$/, ''), c: ws.slice(bj + 1).join(' ') };
    });
  }
  TPL.srCaption = {
    label: 'Napisy – małe / WIELKIE / odręczne (Sroka)',
    desc: 'Sroka: napisy jak w rolkach – mały biały tekst, WIELKIE niebieskie słowo i odręczny dopisek, przechylone. Długie zdanie samo dzieli na plansze. Pion 1080×1920',
    fmt: [1080, 1920],
    dur: 6,
    defaults: Object.assign({}, SR_DEF, { bgMode: 'none', text: 'Kiedy śpisz, po prostu tracisz wodę przez oddech, przez skórę i to normalne.', perScreen: 2.4, lower: true, big: '#33c6ff', big2: '#9fe6ff', tilt: -6, pos: 0.5, size: 1, maxWords: 8 }),
    fields: [
      { k: 'text', l: 'Tekst. Auto-podział na plansze. Ręcznie: każda linia = plansza, *gwiazdki* = WIELKIE słowo, przed = mały tekst, po = odręczny', t: 'textarea' },
      { k: 'perScreen', l: 'Czas jednej planszy (s)', t: 'num', min: 0.6, max: 8, step: 0.1 },
      { k: 'maxWords', l: 'Maks. słów na planszę (auto-podział)', t: 'num', min: 3, max: 12, step: 1 },
      { k: 'lower', l: 'Mały i odręczny tekst małymi literami', t: 'bool' },
      { k: 'tilt', l: 'Przechył (°)', t: 'num', min: -20, max: 20, step: 0.5 },
      { k: 'size', l: 'Wielkość', t: 'num', min: 0.4, max: 1.6, step: 0.05 },
      { k: 'pos', l: 'Wysokość na ekranie (0 = góra, 1 = dół)', t: 'num', min: 0, max: 1, step: 0.01 },
      { k: 'big', l: 'Kolor WIELKIEGO słowa', t: 'color' }, { k: 'big2', l: 'Kolor WIELKIEGO słowa – rozjaśnienie', t: 'color' },
      { k: 'txt', l: 'Kolor małego i odręcznego tekstu', t: 'color' },
      SR_BG,
    ],
    box() { return { w: 1080, h: 1920 }; },
    natural(p) { return +(srCapSplit(p.text, +p.maxWords || 8).length * (+p.perScreen || 2.4)).toFixed(2); },
    draw(ctx, p, lt, dur, env) {
      const fw = env.fw || 1080, fh = env.fh || 1920, U = Math.min(fw / 1080, fh / 1920);
      ctx.save(); ctx.translate(env.fx || 0, env.fy || 0);
      srBg(ctx, p, fw, fh, lt);
      const scr = srCapSplit(p.text, +p.maxWords || 8); if (!scr.length) { ctx.restore(); return; }
      const per = dur / scr.length, si = Math.min(scr.length - 1, Math.floor(lt / per)), st = lt - si * per, S = scr[si];
      const low = s => p.lower ? s.toLocaleLowerCase('pl') : s;
      ctx.scale(U, U); ctx.translate(0, (fh / U) * (p.pos - 0.5) * 0.8); ctx.rotate((+p.tilt || 0) * Math.PI / 180); ctx.scale(+p.size || 1, +p.size || 1);
      const last = si === scr.length - 1, out = last ? 0 : P(st, per - 0.14, per);
      ctx.globalAlpha *= 1 - out; const os = 1 - 0.08 * out; ctx.scale(os, os);
      // WIELKIE słowo
      const BIG = S.b.toLocaleUpperCase('pl');
      let bs = 250; mctx.font = `400 ${bs}px Anton, "Bebas Neue", Impact, sans-serif`; let bw = mctx.measureText(BIG).width; if (bw > 960) { bs *= 960 / bw; bw = 960; }
      const bf = `400 ${bs}px Anton, "Bebas Neue", Impact, sans-serif`, bx = -bw / 2, by = bs * 0.36;
      // mały tekst – nad, od lewej
      let as = 72; const af = s => `italic 800 ${s}px Inter, Montserrat, system-ui, sans-serif`; mctx.font = af(as); let aw = mctx.measureText(low(S.a)).width; if (aw > 960) { as *= 960 / aw; aw = 960; }
      // odręczny – pod, do prawej
      let cs = 96; const cf = s => `400 ${s}px "Kaushan Script", cursive`; mctx.font = cf(cs); let cw = mctx.measureText(low(S.c)).width; if (cw > 900) { cs *= 900 / cw; cw = 900; }
      const shadow = (c, b = 18, y = 8) => { c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = b; c.shadowOffsetY = y; };
      const ax = Math.max(-480, Math.min(bx + 30, 480 - aw)), ay = -bs * 0.6;
      if (S.a) {
        const a = P(st, 0.0, 0.28), k = E.outBack(a, 2.2);
        if (a > 0) { ctx.save(); ctx.translate(ax, ay); ctx.scale(k, k); ctx.globalAlpha *= Math.min(1, a * 3); ctx.font = af(as); ctx.textBaseline = 'alphabetic'; shadow(ctx); ctx.fillStyle = p.txt; ctx.fillText(low(S.a), 0, 0); ctx.restore(); }
      }
      // WIELKIE – litery wpadają po kolei
      { ctx.save(); ctx.font = bf; ctx.textBaseline = 'alphabetic'; let x = bx; const t0 = S.a ? 0.14 : 0.0;
        const g = ctx.createLinearGradient(0, by - bs * 0.75, 0, by); g.addColorStop(0, p.big2); g.addColorStop(0.55, p.big); g.addColorStop(1, p.big);
        [...BIG].forEach((ch, i) => { const w = ctx.measureText(ch).width, a = P(st, t0 + i * 0.03, t0 + i * 0.03 + 0.3); if (a > 0) { const k = lerp(1.9, 1, E.outCubic(a)); ctx.save(); ctx.translate(x + w / 2, by - bs * 0.36); ctx.scale(k, k); ctx.globalAlpha *= Math.min(1, a * 2.5); shadow(ctx, 26, 10); ctx.fillStyle = g; ctx.translate(0, bs * 0.36); ctx.fillText(ch, -w / 2, 0); ctx.shadowColor = 'transparent'; ctx.globalAlpha *= 0.9 * Math.max(0, 1 - a * 1.4); ctx.fillStyle = '#fff'; ctx.fillText(ch, -w / 2, 0); ctx.restore(); } x += w; });
        // poświata po wejściu
        const gl = P(st, t0 + BIG.length * 0.03 + 0.15, t0 + BIG.length * 0.03 + 0.6); if (gl > 0 && gl < 1) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= 0.35 * Math.sin(gl * Math.PI); ctx.shadowColor = p.big; ctx.shadowBlur = 50; ctx.fillStyle = p.big; ctx.fillText(BIG, bx, by); }
        ctx.restore(); }
      // odręczny – „pisanie” od lewej
      if (S.c) {
        const t0 = (S.a ? 0.14 : 0) + BIG.length * 0.03 + 0.12, a = P(st, t0, t0 + 0.55);
        if (a > 0) { const cx0 = Math.min(480 - cw, bx + bw - cw + 60), cy0 = by + cs * 0.55; ctx.save(); ctx.font = cf(cs); ctx.textBaseline = 'alphabetic'; ctx.beginPath(); ctx.rect(cx0 - 40, cy0 - cs * 1.4, (cw + 80) * E.outCubic(a), cs * 2.2); ctx.clip(); shadow(ctx); ctx.fillStyle = p.txt; ctx.fillText(low(S.c), cx0, cy0); ctx.restore(); }
      }
      ctx.restore();
    },
  };
  TPL.srFollow = {
    label: 'Obserwuj po więcej wiedzy (Sroka, glass)',
    desc: 'Sroka: szklana karta profilu z profilowym, imieniem i przyciskiem Obserwuj – palec klika, przycisk zmienia się na „Obserwujesz ✓”. Pion 1080×1920',
    fmt: [1080, 1920],
    dur: 4.5,
    defaults: Object.assign({}, SR_DEF, { bgMode: 'none', msg: 'Obserwuj po *więcej wiedzy*', name: 'Sroka', sub: 'Siłownia • Dieta • Wiedza', btn: 'Obserwuj', done: 'Obserwujesz', avatar: '', tapAt: 2.0, pos: 0.6, verified: true }),
    fields: [
      { k: 'msg', l: 'Napis nad kartą (*gwiazdki* = akcent, puste = brak)', t: 'text' },
      { k: 'avatar', l: 'Profilowe (puste = profilowe z ustawień zakładki)', t: 'image' },
      { k: 'name', l: 'Nazwa', t: 'text' }, { k: 'verified', l: 'Niebieski znaczek weryfikacji', t: 'bool' },
      { k: 'sub', l: 'Podpis pod nazwą', t: 'text' },
      { k: 'btn', l: 'Przycisk', t: 'text' }, { k: 'done', l: 'Przycisk po kliknięciu', t: 'text' },
      { k: 'tapAt', l: 'Kliknięcie w sekundzie', t: 'num', min: 0.8, max: 20, step: 0.1 },
      { k: 'pos', l: 'Wysokość (0 = góra, 1 = dół)', t: 'num', min: 0, max: 1, step: 0.01 },
      SR_BG, ...SR_COLORS,
    ],
    box() { return { w: 1080, h: 1920 }; },
    natural() { return 4.5; },
    draw(ctx, p, lt, dur, env) {
      const fw = env.fw || 1080, fh = env.fh || 1920, U = Math.min(fw / 1080, fh / 1920);
      ctx.save(); ctx.translate(env.fx || 0, env.fy || 0);
      srBg(ctx, p, fw, fh, lt);
      ctx.scale(U, U);
      const W = 880, X = -W / 2, H = 400, PAD = 40, cy0 = -fh / U / 2 + 220 + (fh / U - 440 - H) * p.pos;
      const o = E.inCubic(P(lt, dur - 0.4, dur)), vis = 1 - o, T = Math.min(+p.tapAt || 2, dur - 0.6);
      // napis nad kartą
      if (p.msg) {
        const fM = SRF(800, 66), words = []; let hi = false;
        String(p.msg).split('*').forEach((seg, i) => { if (i) hi = !hi; seg.split(/\s+/).filter(Boolean).forEach(w => words.push([w, hi])); });
        mctx.font = fM; const sp = mctx.measureText(' ').width; const tw = words.reduce((a, [w]) => a + mctx.measureText(w).width, 0) + sp * (words.length - 1);
        let sc = Math.min(1, 980 / tw), x = -tw / 2;
        ctx.save(); ctx.translate(0, cy0 - 70); ctx.scale(sc, sc); ctx.font = fM; ctx.textBaseline = 'alphabetic';
        words.forEach(([w, h], i) => { const ww = ctx.measureText(w).width, a = P(lt, 0.45 + i * 0.07, 0.8 + i * 0.07); if (a > 0) { const k = E.outBack(a, 2); ctx.save(); ctx.translate(x + ww / 2, 0); ctx.scale(k, k); ctx.globalAlpha *= Math.min(1, a * 3) * vis; ctx.shadowColor = 'rgba(0,10,40,0.6)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 6; if (h) { const g = ctx.createLinearGradient(0, -50, 0, 6); g.addColorStop(0, p.c2); g.addColorStop(1, p.accent); ctx.fillStyle = g; } else ctx.fillStyle = p.txt; ctx.fillText(w, -ww / 2, 0); ctx.restore(); } x += ww + sp; });
        ctx.restore();
      }
      // karta
      const a = P(lt, 0.05, 0.7); if (a <= 0) { ctx.restore(); return; }
      const sprg = 1 - Math.exp(-5 * a) * Math.cos(a * 9);
      ctx.save(); ctx.translate(0, cy0 + H / 2 + (1 - sprg) * 260 + o * 120); const cs = lerp(0.85, 1, sprg) * (1 - 0.06 * o); ctx.scale(cs, cs); ctx.translate(0, -H / 2);
      ctx.globalAlpha *= Math.min(1, a * 3) * vis;
      srGlass(ctx, X, 0, W, H, 50, p, fw / U, fh / U, lt, 1, 0.12);
      // profilowe z kręcącym się pierścieniem
      const R = 92, ax = X + PAD + R + 8, ay = PAD + R + 6, ap = E.outBack(P(lt, 0.3, 0.75), 1.8);
      ctx.save(); ctx.translate(ax, ay); ctx.scale(ap, ap);
      const rg = ctx.createConicGradient ? ctx.createConicGradient(lt * 1.8, 0, 0) : null;
      if (rg) { rg.addColorStop(0, p.c2); rg.addColorStop(0.33, p.c1); rg.addColorStop(0.66, p.c3); rg.addColorStop(1, p.c2); }
      ctx.beginPath(); ctx.arc(0, 0, R + 12, 0, Math.PI * 2); ctx.fillStyle = rg || p.c2; ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, R + 4, 0, Math.PI * 2); ctx.fillStyle = '#0a2350'; ctx.fill();
      const im = getImg(p.avatar || env.avatar);
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.save(); ctx.clip();
      if (im && im.width) { const k = Math.max(2 * R / im.width, 2 * R / im.height); ctx.drawImage(im, -im.width * k / 2, -im.height * k / 2, im.width * k, im.height * k); }
      else { const g = ctx.createLinearGradient(0, -R, 0, R); g.addColorStop(0, p.c2); g.addColorStop(1, p.c1); ctx.fillStyle = g; ctx.fillRect(-R, -R, 2 * R, 2 * R); ctx.fillStyle = '#fff'; ctx.font = SRF(800, 90); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText((p.name || '?')[0].toUpperCase(), 0, 6); }
      ctx.restore(); ctx.restore();
      // nazwa + podpis
      const tx = ax + R + 36, na = E.outCubic(P(lt, 0.45, 0.85));
      ctx.save(); ctx.globalAlpha *= na; ctx.translate((1 - na) * 30, 0); ctx.textBaseline = 'alphabetic';
      ctx.font = SRF(800, 58); ctx.fillStyle = p.txt; ctx.fillText(p.name, tx, ay - 6); const nw = ctx.measureText(p.name).width;
      if (p.verified) { const vx = tx + nw + 30, vy = ay - 26, vr = 20; ctx.beginPath(); for (let i = 0; i < 16; i++) { const an = i / 16 * Math.PI * 2, rr2 = i % 2 ? vr * 0.86 : vr * 1.08; ctx.lineTo(vx + Math.cos(an) * rr2, vy + Math.sin(an) * rr2); } ctx.closePath(); ctx.fillStyle = '#2f8bff'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(vx - 8, vy + 1); ctx.lineTo(vx - 2, vy + 7); ctx.lineTo(vx + 9, vy - 6); ctx.stroke(); }
      ctx.font = SRF(500, 31); ctx.fillStyle = 'rgba(255,255,255,0.72)'; ctx.fillText(p.sub, tx, ay + 44);
      ctx.restore();
      // przycisk
      const bx = X + PAD, by = H - PAD - 104, bw = W - PAD * 2, bh = 104, ba = E.outBack(P(lt, 0.6, 1.0), 1.4);
      const tp = lt - T, press = tp > 0 && tp < 0.22 ? Math.sin(tp / 0.22 * Math.PI) : 0, isDone = tp > 0.1, mf = E.outCubic(P(tp, 0.1, 0.4));
      if (ba > 0) {
        ctx.save(); ctx.translate(0, by + bh / 2); ctx.scale(ba * (1 - 0.05 * press), ba * (1 - 0.05 * press)); ctx.translate(0, -(by + bh / 2));
        rr(ctx, bx, by, bw, bh, bh / 2);
        if (!isDone || mf < 1) { const g = ctx.createLinearGradient(bx, 0, bx + bw, 0); g.addColorStop(0, p.c1); g.addColorStop(1, p.c2); ctx.save(); ctx.globalAlpha *= 1 - mf; ctx.fillStyle = g; ctx.shadowColor = p.c1; ctx.shadowBlur = 30; ctx.fill(); ctx.restore(); }
        if (isDone) { ctx.save(); ctx.globalAlpha *= mf; ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); }
        // połysk na przycisku
        const sh = (lt * 0.5) % 1; if (!isDone) { ctx.save(); rr(ctx, bx, by, bw, bh, bh / 2); ctx.clip(); const gx = bx - 200 + (bw + 400) * sh; const g = ctx.createLinearGradient(gx - 90, 0, gx + 90, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.28)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(bx, by, bw, bh); ctx.restore(); }
        ctx.font = SRF(750, 42); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
        if (!isDone) { ctx.fillText(p.btn, 0, by + bh / 2 + 2); }
        else { const lbl = p.done; const lw = ctx.measureText(lbl).width; ctx.save(); ctx.globalAlpha *= mf; ctx.fillText(lbl, 22, by + bh / 2 + 2); const cx2 = -lw / 2 - 18, cy2 = by + bh / 2, cp = E.inOut(P(tp, 0.2, 0.5)); ctx.strokeStyle = p.accent; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(cx2 - 13, cy2); if (cp > 0) { const p1 = Math.min(1, cp / 0.4), p2 = Math.max(0, (cp - 0.4) / 0.6); ctx.lineTo(cx2 - 13 + 9 * p1, cy2 + 9 * p1); if (p2 > 0) ctx.lineTo(cx2 - 4 + 17 * p2, cy2 + 9 - 20 * p2); ctx.stroke(); } ctx.restore(); }
        ctx.restore();
        // fala po kliknięciu
        if (tp > 0 && tp < 0.6) { const q = tp / 0.6; ctx.save(); ctx.beginPath(); ctx.arc(140, by + bh / 2, 40 + 170 * E.outCubic(q), 0, Math.PI * 2); ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - q)})`; ctx.lineWidth = 6; ctx.stroke(); ctx.restore(); }
        // iskierki
        if (tp > 0.05 && tp < 0.9) { const q = (tp - 0.05) / 0.85; for (let i = 0; i < 10; i++) { const an = i / 10 * Math.PI * 2 + 0.3, d = 60 + 220 * E.outCubic(q); ctx.save(); ctx.globalAlpha *= 1 - q; ctx.fillStyle = i % 2 ? p.c2 : '#fff'; ctx.beginPath(); ctx.arc(140 + Math.cos(an) * d, by + bh / 2 + Math.sin(an) * d * 0.7, 7 * (1 - q * 0.5), 0, Math.PI * 2); ctx.fill(); ctx.restore(); } }
      }
      ctx.restore();
      // palec (punkt dotyku)
      const fin = P(lt, T - 0.7, T - 0.05), fout = P(lt, T + 0.25, T + 0.6);
      if (fin > 0 && fout < 1) {
        const ex = 140, ey = cy0 + H - PAD - 52 + 8, sx2 = 330, sy2 = ey + 300, k = E.inOut(fin);
        const fx = lerp(sx2, ex, k), fy = lerp(sy2, ey, k) + fout * 160, r = 46 * (1 - 0.25 * press);
        ctx.save(); ctx.globalAlpha *= Math.min(1, fin * 3) * (1 - fout) * vis;
        ctx.beginPath(); ctx.arc(fx, fy, r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.stroke();
        ctx.beginPath(); ctx.arc(fx, fy, r * 0.42, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill(); ctx.restore();
      }
      ctx.restore();
    },
  };
  TPL.fmToday = {
    label: 'W dzisiejszym filmie (Fight Mode)',
    desc: 'Fight Mode: czarna plakietka „W DZISIEJSZYM” + ogromne czerwone „FILMIE” z uderzeniem, wstrząsem i paskami',
    dur: 3,
    defaults: Object.assign({}, FM_DEF, { top: 'W DZISIEJSZYM', main: 'FILMIE', bgMode: 'none', bgCol: '#00ff00', shake: true, flash: true }),
    fields: [
      SKIN_OPT,
      { k: 'top', l: 'Górny napis (czarna plakietka)', t: 'text' },
      { k: 'main', l: 'Główny napis (*gwiazdki* = czarne)', t: 'text' },
      { k: 'bgMode', l: 'Tło', t: 'select', o: [['none', 'Przezroczyste'], ['solid', 'Jednolity kolor (np. green screen)']] },
      { k: 'bgCol', l: 'Kolor tła (#00ff00 = green screen)', t: 'color' },
      { k: 'shake', l: 'Wstrząs przy uderzeniu', t: 'bool' },
      { k: 'flash', l: 'Błysk przy uderzeniu', t: 'bool' },
      ...FM_COLORS,
    ],
    box() { return { w: 1920, h: 1080 }; },
    natural() { return 3; },
    draw(ctx, p, lt, dur, env) {
      const fw = env.fw || 1920, fh = env.fh || 1080;
      ctx.save(); ctx.translate(env.fx || 0, env.fy || 0);
      if (p.bgMode === 'solid') { ctx.fillStyle = p.bgCol; ctx.fillRect(-fw / 2 - 2, -fh / 2 - 2, fw + 4, fh + 4); }
      const tHit = 0.5, OUT = Math.min(0.45, dur * 0.2), tOut = dur - OUT, o = P(lt, tOut, dur);
      const dh = lt - tHit; let sx = 0, sy = 0;
      if (p.shake && dh > 0 && dh < 0.45) { const a = 22 * Math.exp(-dh / 0.12); sx = Math.sin(dh * 90) * a; sy = Math.cos(dh * 73) * a * 0.7; }
      ctx.translate(sx, sy);
      // rozmiary
      const ms = fh * 0.34, mw = fmTextW(p.main, ms, 900, true, 'extra-condensed'), fit = Math.min(1, fw * 0.82 / Math.max(1, mw)), MS = ms * fit, MW = mw * fit;
      const ts = fh * 0.1, tw = fmTextW(p.top, ts, 900, true) + ts * 1.0, th = ts * 1.4;
      const my = fh * 0.06, ty = my - MS * 0.5 - th * 0.55;
      // paski za napisem
      const sa = fmEase(P(lt, tHit - 0.02, tHit + 0.35)), so = E.inCubic(P(lt, tOut, dur));
      if (sa > 0 && so < 1) {
        ctx.save(); ctx.fillStyle = p.black;
        [[-0.06, 0.16, 1], [0.18, 0.05, -1]].forEach(([oy, hh, dir], i) => {
          const L = fw * 1.2, w = L * sa * (1 - so), x0 = dir > 0 ? -L / 2 + L * so : L / 2 - w - L * so;
          ctx.globalAlpha = i ? 1 : 0.92; ctx.fillStyle = i ? p.red : p.black;
          ctx.save(); ctx.transform(1, 0, -0.25, 1, 0, 0); ctx.fillRect(x0, my + oy * fh - hh * fh / 2, w, hh * fh); ctx.restore();
        });
        ctx.restore();
      }
      // główny napis – uderzenie
      const q = P(lt, 0.18, tHit);
      if (q > 0) {
        const sc = lerp(2.8, 1, fmEase(q)) * (1 + 0.035 * E.outCubic(P(lt, tHit, tOut)));
        const oo = E.inBack(o), osc = 1 + 0.6 * oo;
        ctx.save(); ctx.translate(0, my); ctx.scale(sc * osc, sc * osc); ctx.globalAlpha *= Math.min(1, q * 3) * (1 - E.inCubic(o));
        // smuga ruchu
        if (q < 1) { ctx.save(); ctx.globalAlpha *= 0.25; ctx.scale(1.06, 1.06); fmText(ctx, p.main, 0, 0, MS, p.red, p.black, { align: 'center', st: 'extra-condensed' }); ctx.restore(); }
        fmText(ctx, p.main, MS * 0.025, MS * 0.03, MS, p.black, p.black, { align: 'center', st: 'extra-condensed' });
        fmText(ctx, p.main, 0, 0, MS, p.red, p.black, { align: 'center', st: 'extra-condensed' });
        ctx.restore();
      }
      // górna plakietka
      const la = fmEase(P(lt, tHit + 0.05, tHit + 0.4)), lo = E.inCubic(P(lt, tOut - 0.05, dur));
      if (la > 0 && lo < 1 && p.top) {
        const w = tw * la * (1 - lo), x = -tw / 2 + tw * lo;
        ctx.save(); ctx.translate(0, ty); ctx.transform(1, 0, -0.2, 1, 0, 0);
        ctx.fillStyle = p.red; ctx.fillRect(x + 10, -th / 2 + 10, w, th);
        ctx.fillStyle = p.black; ctx.fillRect(x, -th / 2, w, th); ctx.beginPath(); ctx.rect(x, -th / 2, w, th); ctx.clip();
        ctx.setTransform(ctx.getTransform().multiply(new DOMMatrix([1, 0, 0.2, 1, 0, 0])));
        fmText(ctx, p.top, 0, 0, ts, p.white, p.red, { align: 'center' }); ctx.restore();
      }
      // błysk
      if (p.flash && dh > 0 && dh < 0.18) { ctx.save(); ctx.globalAlpha *= (1 - dh / 0.18) * 0.55; ctx.fillStyle = '#fff'; ctx.fillRect(-fw, -fh, fw * 2, fh * 2); ctx.restore(); }
      ctx.restore();
    },
  };
  TPL.fmCharades = {
    label: 'Kalambury – zakryte hasło (Fight Mode)',
    desc: 'Fight Mode: plakietka KALAMBURY, karta z hasłem zakryta czerwoną zasłoną z odliczaniem – odsłania się po zadanym czasie',
    dur: 11,
    defaults: Object.assign({}, FM_DEF, { word: 'SZYBCY I *WŚCIEKLI*', label: 'KALAMBURY', cat: 'KATEGORIA: *FILM*', revealAt: 3, hold: 8, countdown: true, bar: true, bgMode: 'solid', bgCol: '#00ff00', shake: true }),
    fields: [
      SKIN_OPT,
      { k: 'word', l: 'Hasło (*gwiazdki* = czerwone, | = nowa linia)', t: 'text' },
      { k: 'label', l: 'Napis na górnej plakietce', t: 'text' },
      { k: 'cat', l: 'Kategoria / podpis (puste = brak)', t: 'text' },
      { k: 'revealAt', l: 'Odsłonięcie po (s)', t: 'num', min: 0.5, max: 30, step: 0.1 },
      { k: 'hold', l: 'Ile hasło zostaje po odsłonięciu (s)', t: 'num', min: 0.5, max: 60, step: 0.5 },
      { k: 'countdown', l: 'Odliczanie 3-2-1 na zasłonie', t: 'bool' },
      { k: 'bar', l: 'Pasek czasu pod kartą', t: 'bool' },
      { k: 'bgMode', l: 'Tło', t: 'select', o: [['solid', 'Jednolity kolor (np. green screen)'], ['none', 'Przezroczyste']] },
      { k: 'bgCol', l: 'Kolor tła (#00ff00 = green screen)', t: 'color' },
      { k: 'shake', l: 'Wstrząs przy odsłonięciu', t: 'bool' },
      ...FM_COLORS,
    ],
    box() { return { w: 1920, h: 1080 }; },
    natural(p) { return (+p.revealAt || 3) + (p.hold == null ? 8 : +p.hold); },
    draw(ctx, p, lt, dur, env) {
      const fw = env.fw || 1920, fh = env.fh || 1080, R = Math.min(Math.max(0.3, +p.revealAt || 3), Math.max(0.3, dur - 0.3));
      const out = 0; // bez wyjścia – hasło zostaje do końca
      ctx.save(); ctx.translate(env.fx || 0, env.fy || 0);
      // tło
      const bgA = 1; // pełne tło przez cały czas (pod kluczowanie)
      if (p.bgMode !== 'none' && bgA > 0) {
        ctx.save(); ctx.globalAlpha *= bgA; ctx.fillStyle = p.bgCol; ctx.fillRect(-fw / 2 - 2, -fh / 2 - 2, fw + 4, fh + 4);
        ctx.restore();
      }
      // wstrząs po odsłonięciu
      const dr = lt - R; let sx = 0, sy = 0;
      if (p.shake && dr > 0 && dr < 0.45) { const a = 18 * Math.exp(-dr / 0.12); sx = Math.sin(dr * 90) * a; sy = Math.cos(dr * 73) * a * 0.7; }
      ctx.translate(sx, sy);
      const oS = 1 + 0.25 * out; ctx.globalAlpha *= 1 - out; ctx.scale(oS, oS);
      // karta
      const cw = fw * 0.74, ch = fh * 0.36, cy = fh * 0.06, q = P(lt, 0.05, 0.45);
      if (q <= 0) { ctx.restore(); return; }
      const cs = lerp(1.7, 1, fmEase(q));
      ctx.save(); ctx.translate(0, cy); ctx.scale(cs, cs); ctx.globalAlpha *= Math.min(1, q * 3);
      const off = fh * 0.018;
      ctx.fillStyle = p.red; ctx.fillRect(-cw / 2 + off, -ch / 2 + off, cw, ch);
      ctx.fillStyle = p.black; ctx.fillRect(-cw / 2 - 8, -ch / 2 - 8, cw + 16, ch + 16);
      ctx.fillStyle = p.white; ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
      // hasło
      const lines = String(p.word || '').split('|').map(s => s.trim()).filter(Boolean);
      if (lines.length) {
        const n = lines.length; let sz = ch * (n > 1 ? 0.36 : 0.5);
        const mw = Math.max(...lines.map(l => fmTextW(l, sz, 900, true)));
        sz *= Math.min(1, cw * 0.88 / mw); sz = Math.min(sz, ch * 0.8 / (n * 1.05));
        const pop = dr > 0 ? 1 + 0.22 * (1 - fmEase(P(dr, 0, 0.35))) : 1;
        ctx.save(); ctx.beginPath(); ctx.rect(-cw / 2, -ch / 2, cw, ch); ctx.clip(); ctx.scale(pop, pop);
        lines.forEach((l, i) => fmText(ctx, l, 0, (i - (n - 1) / 2) * sz * 1.05, sz, p.black, p.red, { align: 'center' }));
        ctx.restore();
      }
      // zasłona
      const op = E.inOut(P(dr, 0, 0.42));
      if (op < 1) {
        ctx.save(); ctx.beginPath(); ctx.rect(-cw / 2, -ch / 2, cw, ch); ctx.clip();
        const half = (side) => {
          ctx.save(); ctx.translate(side * op * cw * 0.62, 0); ctx.rotate(side * op * 0.08);
          ctx.beginPath();
          const sk = ch * 0.18;
          if (side < 0) { ctx.moveTo(-cw / 2 - 4, -ch / 2 - 4); ctx.lineTo(sk, -ch / 2 - 4); ctx.lineTo(-sk, ch / 2 + 4); ctx.lineTo(-cw / 2 - 4, ch / 2 + 4); }
          else { ctx.moveTo(sk, -ch / 2 - 4); ctx.lineTo(cw / 2 + 4, -ch / 2 - 4); ctx.lineTo(cw / 2 + 4, ch / 2 + 4); ctx.lineTo(-sk, ch / 2 + 4); }
          ctx.closePath(); ctx.fillStyle = p.red; ctx.fill(); ctx.save(); ctx.clip();
          ctx.fillStyle = 'rgba(0,0,0,0.16)';
          const st = ch * 0.16, sh = (lt * 60) % (st * 2);
          for (let x = -cw - ch; x < cw + ch; x += st * 2) { ctx.beginPath(); ctx.moveTo(x + sh, -ch / 2); ctx.lineTo(x + sh + st, -ch / 2); ctx.lineTo(x + sh + st - ch, ch / 2); ctx.lineTo(x + sh - ch, ch / 2); ctx.closePath(); ctx.fill(); }
          ctx.restore();
          ctx.strokeStyle = p.black; ctx.lineWidth = 10; ctx.beginPath();
          if (side < 0) { ctx.moveTo(sk, -ch / 2 - 4); ctx.lineTo(-sk, ch / 2 + 4); } else { ctx.moveTo(sk, -ch / 2 - 4); ctx.lineTo(-sk, ch / 2 + 4); }
          ctx.stroke(); ctx.restore();
        };
        half(-1); half(1);
        // znak zapytania / odliczanie
        if (op <= 0) {
          const left = R - lt; let txt = '?', beat = (lt * 1.4) % 1, sc = 1 + 0.06 * Math.sin(lt * 6);
          if (p.countdown && left <= 3 && left > 0) { const k = Math.ceil(left); txt = String(k); const f = k - left; sc = 1 + 0.35 * Math.max(0, 1 - f / 0.25) - 0.0; }
          const ts = ch * 0.72;
          ctx.save(); ctx.scale(sc, sc);
          fmText(ctx, txt, 6, 6, ts, 'rgba(0,0,0,0.35)', 'rgba(0,0,0,0.35)', { align: 'center', st: 'extra-condensed' });
          fmText(ctx, txt, 0, 0, ts, p.white, p.white, { align: 'center', st: 'extra-condensed' });
          ctx.restore();
        }
        ctx.restore();
      }
      // błysk
      if (dr > 0 && dr < 0.25) { ctx.save(); ctx.globalAlpha *= (1 - dr / 0.25) * 0.85; ctx.fillStyle = '#fff'; ctx.fillRect(-cw / 2, -ch / 2, cw, ch); ctx.restore(); }
      ctx.restore();
      // pasek czasu
      if (p.bar) {
        const ba = P(lt, 0.3, 0.6) * (1 - P(dr, 0, 0.3)), by = cy + ch / 2 + fh * 0.075, bw = cw;
        if (ba > 0) {
          const pr = 1 - P(lt, 0.45, R);
          ctx.save(); ctx.globalAlpha *= ba; ctx.fillStyle = p.black; ctx.fillRect(-bw / 2, by - 9, bw, 18);
          ctx.fillStyle = p.red; ctx.fillRect(-bw / 2 + 4, by - 5, (bw - 8) * pr, 10); ctx.restore();
        }
      }
      // plakietki
      const ls = fh * 0.085, lw = fmTextW(p.label, ls, 900, true) + ls * 1.0, lh = ls * 1.4, ly = -fh * 0.3;
      const la = fmEase(P(lt, 0.25, 0.6));
      if (la > 0 && p.label) {
        const w = lw * la;
        ctx.save(); ctx.fillStyle = p.black; ctx.fillRect(-lw / 2, ly - lh / 2, w, lh); ctx.beginPath(); ctx.rect(-lw / 2, ly - lh / 2, w, lh); ctx.clip();
        fmText(ctx, p.label, 0, ly, ls, p.white, p.red, { align: 'center' }); ctx.restore();
      }
      const cs2 = fh * 0.042, cwid = fmTextW(p.cat, cs2, 900, true) + cs2 * 1.2, chh = cs2 * 1.5, cyy = ly + lh / 2 + chh / 2 + 6;
      const ca = fmEase(P(lt, 0.4, 0.75));
      if (ca > 0 && p.cat) {
        const w = cwid * ca;
        ctx.save(); ctx.fillStyle = p.red; ctx.fillRect(-cwid / 2, cyy - chh / 2, w, chh); ctx.beginPath(); ctx.rect(-cwid / 2, cyy - chh / 2, w, chh); ctx.clip();
        fmText(ctx, p.cat, 0, cyy, cs2, p.white, p.black, { align: 'center' }); ctx.restore();
      }
      ctx.restore();
    },
  };
  TPL.fmRound = {
    label: 'Tytuł rundy – pełny ekran (Fight Mode)',
    desc: 'Fight Mode: dym, ogromna czerwona cyfra rundy (rzymska jak w KV), czarna plakietka RUNDA',
    dur: 3,
    defaults: Object.assign({}, FM_DEF, { round: 1, roman: true, label: 'RUNDA', sub: 'FIGHT MODE *3*', bgMode: 'smoke', bgCol: '#eeeeee', shake: true }),
    fields: [
      SKIN_OPT,
      { k: 'round', l: 'Numer rundy', t: 'num', min: 1, max: 39, step: 1 },
      { k: 'roman', l: 'Cyfry rzymskie (I, II, III…)', t: 'bool' },
      { k: 'label', l: 'Napis na plakietce', t: 'text' },
      { k: 'sub', l: 'Czerwona plakietka pod spodem (*gwiazdki* = czarne)', t: 'text' },
      { k: 'bgMode', l: 'Tło', t: 'select', o: [['smoke', 'Jasne z dymem (jak KV)'], ['solid', 'Jednolity kolor'], ['none', 'Przezroczyste']] },
      { k: 'bgCol', l: 'Kolor tła', t: 'color' },
      { k: 'shake', l: 'Wstrząs przy uderzeniu', t: 'bool' },
      ...FM_COLORS,
    ],
    box() { return { w: 1920, h: 1080 }; },
    natural() { return 3; },
    draw(ctx, p, lt, dur, env) {
      const fw = env.fw || 1920, fh = env.fh || 1080, k = dur / 3, T = x => x * k;
      const tHit = T(0.42), tOut = dur - T(0.4), out = E.inCubic(P(lt, tOut, dur));
      ctx.save(); ctx.translate(env.fx || 0, env.fy || 0);
      // tło
      const bgA = P(lt, 0, T(0.25)) * (1 - out);
      if (p.bgMode !== 'none' && bgA > 0) {
        ctx.save(); ctx.globalAlpha *= bgA; ctx.fillStyle = p.bgCol; ctx.fillRect(-fw / 2 - 2, -fh / 2 - 2, fw + 4, fh + 4); ctx.restore();
      }
      let sx = 0, sy = 0;
      const dh = lt - tHit;
      if (p.shake && dh > 0 && dh < T(0.45)) { const a = 26 * Math.exp(-dh / T(0.12)); sx = Math.sin(dh * 90) * a; sy = Math.cos(dh * 73) * a * 0.7; }
      ctx.translate(sx, sy);
      // cyfra
      const num = p.roman ? fmRoman(p.round) : String(Math.round(p.round));
      const q = P(lt, T(0.12), tHit);
      if (q > 0) {
        const h = fh * 0.86, sz = h / 0.73;
        let nw = fmW(num, sz, 900, false, 'extra-condensed');
        const sc = lerp(2.6, 1, fmEase(q)) * (1 + 0.04 * E.outCubic(P(lt, tHit, tOut))) * (1 + 0.3 * out);
        const pil = p.roman && /^I+$/.test(num);
        if (pil) { const bw = h * 0.15, n = num.length; nw = n * bw * 1.36 + (n - 1) * bw * 0.42; }
        const fit2 = Math.min(1, fw * 0.8 / nw);
        ctx.save(); ctx.globalAlpha *= Math.min(1, q * 3) * (1 - out); ctx.translate(0, -fh * 0.02); ctx.scale(fit2 * sc, fit2 * sc);
        if (pil) {
          // kolumny jak rzymska III z KV: trzon + rozszerzone szeryfy
          const n = num.length, bw = h * 0.15, sw = bw * 1.36, gap = bw * 0.42, tot = n * sw + (n - 1) * gap, shh = h * 0.035, cr = h * 0.03;
          ctx.fillStyle = p.red;
          for (let i = 0; i < n; i++) {
            const cx = -tot / 2 + sw / 2 + i * (sw + gap), x1 = cx - bw / 2, x2 = cx + bw / 2, X1 = cx - sw / 2, X2 = cx + sw / 2, t = -h / 2, b = h / 2;
            ctx.beginPath(); ctx.moveTo(X1, t); ctx.lineTo(X2, t); ctx.lineTo(X2, t + shh); ctx.quadraticCurveTo(x2, t + shh, x2, t + shh + cr);
            ctx.lineTo(x2, b - shh - cr); ctx.quadraticCurveTo(x2, b - shh, X2, b - shh); ctx.lineTo(X2, b); ctx.lineTo(X1, b); ctx.lineTo(X1, b - shh);
            ctx.quadraticCurveTo(x1, b - shh, x1, b - shh - cr); ctx.lineTo(x1, t + shh + cr); ctx.quadraticCurveTo(x1, t + shh, X1, t + shh); ctx.closePath(); ctx.fill();
          }
        } else fmText(ctx, num, 0, 0, sz, p.red, p.red, { it: false, st: 'extra-condensed', align: 'center' });
        ctx.restore();
      }
      // dym nad cyfrą (dół zanika w biel jak w KV)
      if (p.bgMode === 'smoke' && bgA > 0) {
        const sm = fmSmoke(), dx = (lt * 40) % fw;
        ctx.save(); ctx.globalAlpha *= bgA * 0.7;
        ctx.drawImage(sm, -fw / 2 - 60 - dx * 0.3, -fh / 2 - 40, fw * 1.25, fh * 1.15);
        ctx.globalAlpha *= 0.6; ctx.scale(-1, 1); ctx.drawImage(sm, -fw / 2 - 80 + dx * 0.2, -fh / 2, fw * 1.2, fh * 1.1);
        ctx.restore();
        const g = ctx.createLinearGradient(0, fh * 0.05, 0, fh / 2);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.92)');
        ctx.save(); ctx.globalAlpha *= bgA; ctx.fillStyle = g; ctx.fillRect(-fw / 2 - 2, fh * 0.05, fw + 4, fh / 2); ctx.restore();
      }
      // błysk przy uderzeniu
      if (dh > 0 && dh < T(0.2)) { ctx.save(); ctx.globalAlpha *= (1 - dh / T(0.2)) * 0.7; ctx.fillStyle = '#fff'; ctx.fillRect(-fw, -fh, fw * 2, fh * 2); ctx.restore(); }
      // plakietki
      const ls = fh * 0.1, lw = fmTextW(p.label, ls, 900, true) + ls * 0.9, lh = ls * 1.4, ly = fh * 0.2;
      const la = fmEase(P(lt, tHit + T(0.05), tHit + T(0.4))), lo = E.inCubic(P(lt, tOut - T(0.05), tOut + T(0.25)));
      if (la > 0 && lo < 1) {
        const w = lw * la * (1 - lo), x = -lw / 2 + lw * lo;
        ctx.save(); ctx.fillStyle = p.black; ctx.fillRect(x, ly - lh / 2, w, lh); ctx.beginPath(); ctx.rect(x, ly - lh / 2, w, lh); ctx.clip();
        fmText(ctx, p.label, 0, ly, ls, p.white, p.red, { align: 'center' }); ctx.restore();
      }
      if (p.sub) {
        const ss = fh * 0.04, sw = fmTextW(p.sub, ss, 900, true, 'semi-condensed') + ss * 1.3, sh = ss * 1.75, sy2 = ly + lh / 2 + sh / 2;
        const sa = fmEase(P(lt, tHit + T(0.2), tHit + T(0.55))), so = E.inCubic(P(lt, tOut - T(0.1), tOut + T(0.2)));
        if (sa > 0 && so < 1) {
          const w = sw * sa * (1 - so), x = -sw / 2 + sw * so;
          ctx.save(); ctx.fillStyle = p.red; ctx.fillRect(x, sy2 - sh / 2, w, sh); ctx.beginPath(); ctx.rect(x, sy2 - sh / 2, w, sh); ctx.clip();
          fmText(ctx, p.sub, 0, sy2, ss, p.white, p.black, { align: 'center', st: 'semi-condensed' }); ctx.restore();
        }
      }
      ctx.restore();
    },
  };

  /* ================= SHINAAH: licznik + szybkie przejście ================= */
  const SH_IMG = { squishy: '/_blob/dd7f65b5423733fce6f4c3e8adee94e1', neon: '/_blob/3f0601b08247da84a68c9479d09fbf07' };
  TPL.shCount = {
    label: 'Licznik (np. 8 squishy)',
    desc: 'Duża liczba w żelkowym kółku nalicza się z „pyknięciem”, pod spodem napis – styl squishy albo GTA',
    dur: 3.5,
    defaults: { num: 8, from: 0, label: 'SQUISHY', prefix: '', countUp: true, countDur: 0.9, c1: '#ff9ccd', c2: '#ff3f93', lc1: '#c9a7ff', lc2: '#8f5cff', ink: '#ffffff', font: 'Baloo 2', confetti: true, skin: 'squishy' },
    fields: [
      SKIN_OPT,
      { k: 'num', l: 'Liczba', t: 'num', min: 0, max: 9999, step: 1 },
      { k: 'label', l: 'Napis pod liczbą (puste = brak)', t: 'text' },
      { k: 'prefix', l: 'Przed liczbą (np. ×, puste = brak)', t: 'text' },
      { k: 'countUp', l: 'Nalicza się od…', t: 'bool' },
      { k: 'from', l: '…tej liczby', t: 'num', min: 0, max: 9999, step: 1 },
      { k: 'countDur', l: 'Czas naliczania (s)', t: 'num', min: 0.2, max: 4, step: 0.05 },
      { k: 'c1', l: 'Kółko (góra)', t: 'color' },
      { k: 'c2', l: 'Kółko (dół)', t: 'color' },
      { k: 'lc1', l: 'Napis – tło (góra)', t: 'color' },
      { k: 'lc2', l: 'Napis – tło (dół)', t: 'color' },
      { k: 'ink', l: 'Kolor cyfr i napisu', t: 'color' },
      { k: 'font', l: 'Czcionka', t: 'select', o: FONT_OPTS },
      { k: 'confetti', l: 'Serduszka / gwiazdki', t: 'bool' },
    ],
    layout(p) {
      const txt = (p.prefix || '') + Math.round(p.num), fs = 200;
      mctx.font = F(p.font, fs); const nw = mctx.measureText(txt).width;
      const D = Math.max(320, nw + 120);
      mctx.font = F(p.font, 74); const lw = p.label ? mctx.measureText(p.label).width + 90 : 0;
      return { fs, D, lw, lh: 118 };
    },
    box(p) { const L = this.layout(p); return { w: Math.max(L.D, L.lw) + 160, h: L.D + (p.label ? L.lh + 40 : 0) + 220, oy: 20 }; },
    natural() { return 3.5; },
    draw(ctx, p, lt, dur, env) {
      const L = this.layout(p), seed = hash(env.id || 'shcount'), out = outro(lt, dur), neon = SKIN === 'neon';
      const dark = neon ? '#12001f' : shade(p.c2, -0.45), by = p.label ? -(L.lh + 40) / 2 : 0;
      const tc0 = 0.3, tc1 = tc0 + (p.countUp ? p.countDur : 0);
      let v = Math.round(p.num);
      if (p.countUp) { const q = P(lt, tc0, tc1); v = Math.round(lerp(+p.from || 0, p.num, E.outCubic(q))); }
      // "pyk" przy każdej zmianie cyfry + większe na końcu
      let bump = 0;
      if (p.countUp && lt >= tc0 && lt < tc1 + 0.05) { const f = E.outCubic(P(lt, tc0, tc1)) * (p.num - (p.from || 0)); bump = 0.07 * Math.max(0, 1 - (f - Math.floor(f)) * 3); }
      const e = lt - tc1; if (e > 0) bump = Math.max(bump, 0.25 * Math.exp(-e * 6) * Math.abs(Math.cos(e * 13)));
      const [jx, jy] = jellyIn(lt, 0);
      const idle = Math.sin(lt * 3.2) * 0.02 * P(lt, tc1, tc1 + 0.4);
      ctx.save(); ctx.scale(out, out);
      // kółko
      ctx.save(); ctx.translate(0, by); ctx.rotate(idle); ctx.scale(jx * (1 + bump), jy * (1 + bump * 0.6));
      jelly(ctx, -L.D / 2, -L.D / 2, L.D, L.D, L.D / 2, p.c1, p.c2);
      const txt = (p.prefix || '') + v;
      stickerText(ctx, txt, 0, L.D * 0.03, L.fs, p.font, p.ink, dark, 24, 'center', neon ? null : shade(p.c2, -0.55));
      ctx.restore();
      if (p.confetti) burst(ctx, lt, tc1, 0, by, seed, 18, 300);
      if (!neon && p.confetti) { for (let i = 0; i < 4; i++) { const a = i * 1.7 + lt * 0.8, r = L.D * 0.62; sparkle(ctx, Math.cos(a) * r, by + Math.sin(a) * r * 0.8, 18 + 6 * Math.sin(lt * 4 + i), P(lt, tc1, tc1 + 0.3) * (0.6 + 0.4 * Math.sin(lt * 5 + i * 2))); } }
      // napis
      if (p.label) {
        const [lx, ly] = jellyIn(lt, 0.35), w = L.lw, h = L.lh, cy = by + L.D / 2 + 20 + h / 2;
        ctx.save(); ctx.translate(0, cy); ctx.rotate(-0.04 + idle * 0.6); ctx.scale(lx, ly);
        jelly(ctx, -w / 2, -h / 2, w, h, h / 2, p.lc1, p.lc2);
        stickerText(ctx, p.label, 0, 4, 74, p.font, p.ink, dark, 14, 'center', neon ? null : shade(p.lc2, -0.5));
        ctx.restore();
      }
      ctx.restore();
    },
  };

  TPL.shTrans = {
    label: 'Szybkie przejście z Shinaah (≤1 s)',
    desc: 'Pełny ekran: squishy – pastelowe bąble i zdjęcie w ramce; GTA – neonowe skosy z zachodem słońca',
    dur: 0.9,
    defaults: { photo: SH_IMG.squishy, c1: '#ff9ccd', c2: '#c9a7ff', c3: '#9ff0e0', frame: '#ffffff', size: 470, skin: 'squishy' },
    fields: [
      SKIN_OPT,
      { k: 'photo', l: 'Zdjęcie na środku (puste = bez zdjęcia)', t: 'image' },
      { k: 'size', l: 'Wielkość zdjęcia (px)', t: 'num', min: 150, max: 1000, step: 10 },
      { k: 'c1', l: 'Kolor 1', t: 'color' },
      { k: 'c2', l: 'Kolor 2', t: 'color' },
      { k: 'c3', l: 'Kolor 3', t: 'color' },
      { k: 'frame', l: 'Ramka zdjęcia', t: 'color' },
    ],
    box() { return { w: 1920, h: 1080 }; },
    natural() { return 0.9; },
    draw(ctx, p, lt, dur, env) {
      const fw = env.fw || 1920, fh = env.fh || 1080, neon = SKIN === 'neon', seed = hash(env.id || 'shtrans');
      const tIn = dur * 0.4, tMid = dur * 0.3, tOut = dur * 0.6, a = P(lt, 0, tIn), o = P(lt, tOut, dur);
      ctx.save(); ctx.translate(env.fx || 0, env.fy || 0);
      const cols = [p.c1, p.c2, p.c3], diag = Math.hypot(fw, fh);
      ctx.save();
      if (!neon) {
        // bąble rosną z lewego dołu, wychodzimy dziurą od środka
        if (o > 0) { ctx.beginPath(); ctx.rect(-fw, -fh, fw * 2, fh * 2); ctx.arc(0, 0, diag * 0.62 * E.inCubic(o) + 1, 0, Math.PI * 2, true); ctx.clip('evenodd'); }
        cols.forEach((c, i) => {
          const q = P(lt, i * tIn * 0.18, tIn * (0.7 + i * 0.15)); if (q <= 0) return;
          const r = diag * 1.1 * E.outCubic(q), cx = -fw / 2 + i * 60, cy = fh / 2 - i * 40;
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill();
          // groszki na wierzchniej warstwie
          if (i === 2) { const R = rng(seed); ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,0.35)'; for (let k = 0; k < 40; k++) { const x = (R() - 0.5) * fw, y = (R() - 0.5) * fh, rr2 = 10 + R() * 26; ctx.beginPath(); ctx.arc(x, y, rr2, 0, Math.PI * 2); ctx.fill(); } ctx.restore(); }
        });
      } else {
        // neonowe skosy z zachodem słońca
        const sk = fh * 0.35, sunset = ctx.createLinearGradient(0, -fh / 2, 0, fh / 2);
        sunset.addColorStop(0, '#2b0a4a'); sunset.addColorStop(0.55, '#ff3d9a'); sunset.addColorStop(1, '#ff8a3d');
        const strip = (xr, fill, glow) => { ctx.beginPath(); ctx.moveTo(-fw, -fh); ctx.lineTo(xr + sk, -fh / 2 - 2); ctx.lineTo(xr - sk, fh / 2 + 2); ctx.lineTo(-fw, fh); ctx.closePath(); ctx.fillStyle = fill; if (glow) { ctx.save(); ctx.shadowColor = glow; ctx.shadowBlur = 60; ctx.fill(); ctx.restore(); } else ctx.fill(); };
        const stripL = (xl, fill, glow) => { ctx.beginPath(); ctx.moveTo(fw, -fh); ctx.lineTo(xl + sk, -fh / 2 - 2); ctx.lineTo(xl - sk, fh / 2 + 2); ctx.lineTo(fw, fh); ctx.closePath(); ctx.fillStyle = fill; if (glow) { ctx.save(); ctx.shadowColor = glow; ctx.shadowBlur = 60; ctx.fill(); ctx.restore(); } else ctx.fill(); };
        if (o <= 0) {
          const e = E.outCubic(a), span = fw + sk * 2 + 400;
          strip(-fw / 2 - sk - 200 + span * e, p.c3, p.c3);
          strip(-fw / 2 - sk - 260 + span * E.outCubic(P(lt, tIn * 0.12, tIn)), p.c1, p.c1);
          strip(-fw / 2 - sk - 330 + span * E.outCubic(P(lt, tIn * 0.25, tIn * 1.05)), sunset, null);
        } else {
          const e = E.inCubic(o), span = fw + sk * 2 + 500;
          stripL(-fw / 2 - sk - 120 + span * E.inCubic(P(o, 0.22, 1)), p.c3, p.c3);
          stripL(-fw / 2 - sk - 60 + span * E.inCubic(P(o, 0.11, 1)), p.c1, p.c1);
          stripL(-fw / 2 - sk + span * e, sunset, null);
        }
        // linie siatki "retro" na dole
        if (o <= 0 && a > 0.6) { ctx.save(); ctx.globalAlpha *= 0.25 * P(a, 0.6, 1); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; for (let i = 0; i < 8; i++) { const y = fh * 0.18 + Math.pow(i / 8, 1.7) * fh * 0.32; ctx.beginPath(); ctx.moveTo(-fw / 2, y); ctx.lineTo(fw / 2, y); ctx.stroke(); } ctx.restore(); }
      }
      ctx.restore();
      // zdjęcie
      const im = p.photo ? getImg(p.photo) : null;
      if (im) {
        const [jx, jy] = jellyIn(lt, tMid), sOut = 1 - E.inBack(P(lt, tOut - dur * 0.02, tOut + dur * 0.25), 2);
        if (jx > 0 && sOut > 0) {
          const S = p.size, R = neon ? S * 0.08 : S * 0.16, bw = neon ? 10 : 18;
          ctx.save(); ctx.rotate(neon ? 0 : -0.06 + 0.06 * P(lt, tMid, dur)); ctx.scale(jx * sOut, jy * sOut);
          if (neon) ctx.transform(1, 0, -0.12, 1, 0, 0);
          ctx.save(); if (neon) { ctx.shadowColor = p.c1; ctx.shadowBlur = 50; } else { ctx.shadowColor = 'rgba(90,30,110,0.35)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18; }
          rr(ctx, -S / 2 - bw, -S / 2 - bw, S + bw * 2, S + bw * 2, R + bw); ctx.fillStyle = neon ? p.c1 : p.frame; ctx.fill(); ctx.restore();
          ctx.save(); rr(ctx, -S / 2, -S / 2, S, S, R); ctx.clip(); ctx.drawImage(im, -S / 2, -S / 2, S, S); ctx.restore();
          if (neon) { rr(ctx, -S / 2 - bw / 2, -S / 2 - bw / 2, S + bw, S + bw, R + bw / 2); ctx.lineWidth = 4; ctx.strokeStyle = '#ffffff'; ctx.stroke(); }
          ctx.restore();
          if (!neon) { for (let i = 0; i < 5; i++) { const ang = i * 1.25 + 0.4, r = S * 0.78; sparkle(ctx, Math.cos(ang) * r, Math.sin(ang) * r * 0.8, 22, P(lt, tMid + 0.05 + i * 0.03, tMid + 0.2 + i * 0.03) * sOut); } }
        }
      }
      ctx.restore();
    },
  };

  function fmPillars(ctx, n, h, col) {
    const bw = h * 0.15, sw = bw * 1.36, gap = bw * 0.42, tot = n * sw + (n - 1) * gap, shh = h * 0.035, cr = h * 0.03;
    ctx.fillStyle = col;
    for (let i = 0; i < n; i++) {
      const cx = -tot / 2 + sw / 2 + i * (sw + gap), x1 = cx - bw / 2, x2 = cx + bw / 2, X1 = cx - sw / 2, X2 = cx + sw / 2, t = -h / 2, b = h / 2;
      ctx.beginPath(); ctx.moveTo(X1, t); ctx.lineTo(X2, t); ctx.lineTo(X2, t + shh); ctx.quadraticCurveTo(x2, t + shh, x2, t + shh + cr);
      ctx.lineTo(x2, b - shh - cr); ctx.quadraticCurveTo(x2, b - shh, X2, b - shh); ctx.lineTo(X2, b); ctx.lineTo(X1, b); ctx.lineTo(X1, b - shh);
      ctx.quadraticCurveTo(x1, b - shh, x1, b - shh - cr); ctx.lineTo(x1, t + shh + cr); ctx.quadraticCurveTo(x1, t + shh, X1, t + shh); ctx.closePath(); ctx.fill();
    }
    return tot;
  }
  TPL.fmTrans = {
    label: 'Przejście III + logo (Fight Mode)',
    desc: 'Fight Mode: szybkie przejście ¾ s – jasny dym, czerwone III uderza na środku, logo na wierzchu',
    dur: 0.75,
    defaults: Object.assign({}, FM_DEF, { logo: '', logoW: 820, num: 3, placeholder: 'FIGHT MODE *3*', bgCol: '#eeeeee', smoke: true, shake: true }),
    fields: [
      SKIN_OPT,
      { k: 'logo', l: 'Logo na środku (PNG z przezroczystością)', t: 'image' },
      { k: 'logoW', l: 'Szerokość logo (px)', t: 'num', min: 200, max: 1800, step: 10 },
      { k: 'placeholder', l: 'Napis zamiast logo, gdy brak obrazka (*gwiazdki* = czerwone)', t: 'text' },
      { k: 'num', l: 'Ile kolumn (rzymska cyfra)', t: 'num', min: 1, max: 3, step: 1 },
      { k: 'bgCol', l: 'Kolor tła', t: 'color' },
      { k: 'smoke', l: 'Dym', t: 'bool' },
      { k: 'shake', l: 'Wstrząs przy uderzeniu', t: 'bool' },
      ...FM_COLORS,
    ],
    box() { return { w: 1920, h: 1080 }; },
    natural() { return 0.75; },
    draw(ctx, p, lt, dur, env) {
      const fw = env.fw || 1920, fh = env.fh || 1080, k = dur / 0.75, T = x => x * k, sk = fh * 0.22, band = 90;
      const tIn = T(0.22), tHit = T(0.3), tOut = T(0.5);
      const a = fmEase(P(lt, 0, tIn)), o = E.inCubic(P(lt, tOut, dur));
      ctx.save(); ctx.translate(env.fx || 0, env.fy || 0);
      const span = fw + sk * 2 + band * 2 + 200;
      // kształt panelu: wejście – prawy skośny brzeg; wyjście – lewy skośny brzeg
      const panel = (xa, xb) => { ctx.beginPath(); ctx.moveTo(xa + sk, -fh / 2 - 2); ctx.lineTo(xb + sk, -fh / 2 - 2); ctx.lineTo(xb - sk, fh / 2 + 2); ctx.lineTo(xa - sk, fh / 2 + 2); ctx.closePath(); };
      let L = -fw, R = fw;
      if (o <= 0) R = -fw / 2 - sk - band - 100 + span * a; else L = -fw / 2 - sk - 100 + span * o;
      // czerwony pas na krawędzi
      ctx.fillStyle = p.red;
      if (o <= 0) { panel(-fw * 2, R); ctx.fill(); R -= band; } else { panel(L - band, fw * 2); ctx.fill(); }
      ctx.save(); panel(o > 0 ? L : -fw * 2, o > 0 ? fw * 2 : R); ctx.clip();
      ctx.fillStyle = p.bgCol; ctx.fillRect(-fw, -fh, fw * 2, fh * 2);
      if (p.smoke) { const sm = fmSmoke(); ctx.save(); ctx.globalAlpha *= 0.7; ctx.drawImage(sm, -fw / 2 - 60 - lt * 60, -fh / 2 - 40, fw * 1.25, fh * 1.15); ctx.globalAlpha *= 0.6; ctx.scale(-1, 1); ctx.drawImage(sm, -fw / 2 - 80 + lt * 40, -fh / 2, fw * 1.2, fh * 1.1); ctx.restore(); }
      let sx = 0, sy = 0; const dh = lt - tHit;
      if (p.shake && dh > 0 && dh < T(0.25)) { const am = 22 * Math.exp(-dh / T(0.07)); sx = Math.sin(dh * 120) * am; sy = Math.cos(dh * 95) * am * 0.7; }
      ctx.translate(sx + o * 160, sy);
      const zo = 1 + 0.12 * o;
      const q = P(lt, T(0.08), tHit);
      if (q > 0) {
        const sc = lerp(2.4, 1, fmEase(q)) * zo;
        ctx.save(); ctx.globalAlpha *= Math.min(1, q * 3); ctx.scale(sc, sc); fmPillars(ctx, Math.round(clamp(p.num, 1, 3)), fh * 0.64, p.red); ctx.restore();
      }
      // dół kolumn rozmyty w dymie
      if (p.smoke) { const g = ctx.createLinearGradient(0, fh * 0.12, 0, fh / 2); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.85)'); ctx.fillStyle = g; ctx.fillRect(-fw, fh * 0.12, fw * 2, fh); }
      // logo
      const lq = P(lt, tHit - T(0.02), tHit + T(0.12));
      if (lq > 0) {
        const ls = lerp(1.3, 1, fmEase(lq)) * zo, im = p.logo ? getImg(p.logo) : null;
        ctx.save(); ctx.globalAlpha *= Math.min(1, lq * 2); ctx.scale(ls, ls);
        if (im) { const w = p.logoW, h = w * im.naturalHeight / im.naturalWidth; ctx.drawImage(im, -w / 2, -h / 2, w, h); }
        else if (p.placeholder) {
          const fs = fh * 0.13, w = fmTextW(p.placeholder, fs, 900, true) + fs * 0.9, h = fs * 1.4;
          ctx.fillStyle = p.black; ctx.fillRect(-w / 2, -h / 2, w, h);
          fmText(ctx, p.placeholder, 0, 0, fs, p.white, p.red, { align: 'center' });
        }
        ctx.restore();
      }
      if (dh > 0 && dh < T(0.12)) { ctx.save(); ctx.globalAlpha *= (1 - dh / T(0.12)) * 0.75; ctx.fillStyle = '#fff'; ctx.fillRect(-fw, -fh, fw * 2, fh * 2); ctx.restore(); }
      ctx.restore();
      ctx.restore();
    },
  };

  /* ================= TERAZ WP: belka imię/nazwisko ================= */
  // klatki (25 kl./s) zmierzone z oryginalnej belki: przesunięcie poziome w px (przy wysokości wersalików 37 px)
  const TR_IN2 = [[0, -592], [1, -269], [2, -42], [3, 24], [4, 156], [5, 227], [6, 223], [7, 169], [8, 100], [9, 37], [10, -7], [11, -28], [12, -30], [13, -24], [14, -13], [15, -3], [16, 1], [17, 0]];
  const TR_IN1 = [[6, -509], [7, -411], [8, -319], [9, -235], [10, -160], [11, -96], [12, -46], [13, -13], [14, 0]];
  const TR_OUT1 = [[0, 0], [1, 1], [2, 2], [3, -1], [4, -7], [5, -18], [6, -29], [7, -19], [8, 16], [9, 74], [10, 142], [11, 204], [12, 237], [13, 239], [14, 206], [15, 112], [16, -42], [17, -269], [18, -620]];
  const TR_OUT2 = [[0, 0], [2, 0], [3, -13], [4, -47], [5, -97], [6, -160], [7, -235], [8, -320], [9, -411], [10, -509], [11, -611], [12, -760]];
  function trKF(kf, f, eb, ea) {
    const L = kf.length;
    if (f < kf[0][0]) { const [a, va] = kf[0], [b, vb] = kf[1]; return { v: eb ? va + (vb - va) * (f - a) / (b - a) : va, before: true }; }
    if (f > kf[L - 1][0]) { const [a, va] = kf[L - 2], [b, vb] = kf[L - 1]; return { v: ea ? vb + (vb - va) * (f - b) / (b - a) : vb, after: true }; }
    for (let i = 1; i < L; i++) if (f <= kf[i][0]) { const [a, va] = kf[i - 1], [b, vb] = kf[i]; return { v: va + (vb - va) * (f - a) / (b - a) }; }
    return { v: kf[L - 1][1] };
  }
  const trCv = [];
  function trCanvas(i, w, h) { let c = trCv[i]; if (!c) c = trCv[i] = document.createElement('canvas'); if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); } const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); return [c, x]; }
  TPL.trBar = {
    label: 'Belka imię i nazwisko (TERAZ WP)',
    desc: 'TERAZ WP: dwie półprzezroczyste czarne belki z tekstem Geist Mono i czerwonym kwadratem, wjazd z odbiciem i rozmyciem ruchu',
    dur: 6,
    defaults: { line1: 'ZBIGNIEW', line2: 'PARAFIANOWICZ', cap: 37, track: 0.09, font: 'Geist Mono', weight: 500, plate: '#000000', plateA: 0.6, red: '#cc0000', txt: '#ffffff', blur: true, edge: 159, upper: true, skin: 'teraz' },
    fields: [
      { k: 'line1', l: 'Górna linia (np. imię)', t: 'text' },
      { k: 'line2', l: 'Dolna linia (np. nazwisko) – puste = jedna belka', t: 'text' },
      { k: 'upper', l: 'WIELKIE LITERY', t: 'bool' },
      { k: 'cap', l: 'Wysokość liter (px, oryginał 37)', t: 'num', min: 10, max: 120, step: 0.5 },
      { k: 'track', l: 'Odstęp między literami (em)', t: 'num', min: -0.05, max: 0.4, step: 0.005 },
      { k: 'weight', l: 'Grubość fontu', t: 'select', o: [[300, 'Light'], [400, 'Regular'], [500, 'Medium'], [600, 'SemiBold'], [700, 'Bold']] },
      { k: 'plate', l: 'Kolor belki', t: 'color' },
      { k: 'plateA', l: 'Krycie belki (oryginał 0,6)', t: 'num', min: 0, max: 1, step: 0.05 },
      { k: 'red', l: 'Kwadrat', t: 'color' },
      { k: 'txt', l: 'Tekst', t: 'color' },
      { k: 'blur', l: 'Rozmycie ruchu', t: 'bool' },
      { k: 'edge', l: 'Odległość od krawędzi kadru, zza której wjeżdża (px)', t: 'num', min: 0, max: 1000, step: 1 },
    ],
    geo(p) {
      const k = p.cap / 37, fam = `"${p.font}", "Geist Mono", ui-monospace, monospace`;
      mctx.font = `${p.weight} 100px ${fam}`; const capM = mctx.measureText('H').actualBoundingBoxAscent || 71;
      const fs = 100 * p.cap / capM, ls = p.track * fs;
      const lines = [p.line1, p.line2].map(s => (p.upper ? String(s || '').toLocaleUpperCase('pl') : String(s || ''))).filter(Boolean);
      mctx.font = `${p.weight} ${fs}px ${fam}`; try { mctx.letterSpacing = ls + 'px'; } catch (e) {}
      const rows = lines.map(s => { const w = mctx.measureText(s).width - ls; return { s, W: Math.round(w + 44 * k + 32 * k) }; });
      try { mctx.letterSpacing = '0px'; } catch (e) {}
      return { k, fam, fs, ls, rows, H: Math.round(67.5 * k), sq: Math.round(31.5 * k) };
    },
    box(p) { const G = this.geo(p); return { w: Math.max(100, ...G.rows.map(r => r.W)) + 40, h: G.H * Math.max(1, G.rows.length) + 40 }; },
    natural() { return 6; },
    draw(ctx, p, lt, dur) {
      const G = this.geo(p), n = G.rows.length; if (!n) return;
      const maxW = Math.max(...G.rows.map(r => r.W)), x0 = -maxW / 2, y0 = -G.H * n / 2, k = G.k;
      const outStart = dur - 18 / 25;
      // jedna belka → używa ruchu dolnej linii (z odbiciem)
      const kin = n === 1 ? [TR_IN2] : [TR_IN1, TR_IN2], kout = n === 1 ? [TR_OUT2] : [TR_OUT1, TR_OUT2];
      let soft = false;
      const offAt = (i, t) => {
        if (t < outStart) { const r = trKF(kin[i], t * 25, soft, false); return r.before && !soft ? null : r.v * k; }
        const r = trKF(kout[i], (t - outStart) * 25, false, soft); return r.after && !soft ? null : r.v * k;
      };
      ctx.save();
      // krawędź kadru: belka wyłania się zza niej
      ctx.beginPath(); ctx.rect(x0 - p.edge * k, -10000, 20000, 20000); ctx.clip();
      G.rows.forEach((r, i) => {
        const y = y0 + i * G.H - (i ? 1 : 0), h = G.H + (i ? 1 : 0);
        const paint = (c, ox, oy) => {
          c.fillStyle = p.plate; c.globalAlpha = p.plateA; c.fillRect(ox, oy, r.W, h); c.globalAlpha = 1;
          c.fillStyle = p.red; c.fillRect(ox + r.W - G.sq, oy + (h - G.sq) / 2, G.sq, G.sq);
          c.font = `${p.weight} ${G.fs}px ${G.fam}`; try { c.letterSpacing = G.ls + 'px'; } catch (e) {}
          c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillStyle = p.txt;
          const cap = c.measureText('H').actualBoundingBoxAscent || G.fs * 0.7;
          c.fillText(r.s, ox, oy + h / 2 + cap / 2);
          try { c.letterSpacing = '0px'; } catch (e) {}
        };
        soft = false; const o = offAt(i, lt); if (o == null) return;
        soft = true; const o2 = offAt(i, lt - 0.02), o1 = offAt(i, lt + 0.02);
        const spread = p.blur && o1 != null && o2 != null ? Math.abs(o1 - o2) : 0;
        if (spread < 3) { ctx.save(); ctx.translate(x0 + o, y); paint(ctx, 0, 0); ctx.restore(); return; }
        // rozmycie ruchu: uśredniamy kilka pozycji w czasie migawki
        const pad = 4, [lc, lx] = trCanvas(0, Math.ceil(r.W + pad * 2), Math.ceil(h + pad * 2));
        paint(lx, pad, pad);
        const N = Math.min(64, Math.max(4, Math.ceil(spread / 4)));
        const [ac, ax] = trCanvas(1, Math.ceil(r.W + spread + pad * 2 + 4), Math.ceil(h + pad * 2));
        ax.globalCompositeOperation = 'lighter'; ax.globalAlpha = 1 / N;
        const lo = Math.min(o1, o2);
        for (let s = 0; s < N; s++) { const os = offAt(i, lt - 0.02 + 0.04 * s / (N - 1)); if (os == null) continue; ax.drawImage(lc, 0, 0, r.W + pad * 2, h + pad * 2, os - lo, 0, r.W + pad * 2, h + pad * 2); }
        ax.globalCompositeOperation = 'source-over'; ax.globalAlpha = 1;
        soft = false;
        ctx.drawImage(ac, 0, 0, Math.ceil(r.W + spread + pad * 2 + 4), Math.ceil(h + pad * 2), x0 + lo - pad, y - pad, Math.ceil(r.W + spread + pad * 2 + 4), Math.ceil(h + pad * 2));
      });
      ctx.restore();
    },
  };

  // tekst z *gwiazdkami* → czerwone fragmenty
  function trRuns(t) { const out = []; let hi = false; String(t || '').split('*').forEach((x, i) => { if (i) hi = !hi; if (x) out.push([x, hi]); }); return out; }
  TPL.trText = {
    label: 'Napisy do intra (TERAZ WP)',
    desc: 'TERAZ WP: dowolne linijki tekstu na półprzezroczystych belkach – wjazd z odbiciem albo pisanie na żywo, czerwony kwadrat',
    dur: 6,
    defaults: { msg: 'TO NIE BYŁ\nZWYKŁY DZIEŃ\nW *GDAŃSKU*', mode: 'swing', stagger: 6, cps: 18, sq: 'last', align: 'left', cap: 37, track: 0.09, font: 'Geist Mono', weight: 500, plate: '#000000', plateA: 0.6, red: '#cc0000', txt: '#ffffff', blur: true, edge: 159, upper: true, skin: 'teraz' },
    fields: [
      { k: 'msg', l: 'Tekst (każda linijka = osobna belka, *gwiazdki* = na czerwono)', t: 'textarea' },
      { k: 'mode', l: 'Animacja', t: 'select', o: [['swing', 'Wjazd z odbiciem (jak belka)'], ['type', 'Pisanie na żywo (kwadrat jako kursor)'], ['fade', 'Spokojne wysunięcie']] },
      { k: 'stagger', l: 'Odstęp między linijkami (klatki 25 kl./s)', t: 'num', min: 0, max: 50, step: 1 },
      { k: 'cps', l: 'Szybkość pisania (znaki/s)', t: 'num', min: 3, max: 80, step: 1 },
      { k: 'sq', l: 'Czerwony kwadrat', t: 'select', o: [['last', 'Tylko na ostatniej linijce'], ['all', 'Na każdej linijce'], ['none', 'Bez kwadratu']] },
      { k: 'align', l: 'Wyrównanie', t: 'select', o: [['left', 'Do lewej'], ['center', 'Do środka'], ['right', 'Do prawej']] },
      { k: 'upper', l: 'WIELKIE LITERY', t: 'bool' },
      { k: 'cap', l: 'Wysokość liter (px)', t: 'num', min: 10, max: 160, step: 0.5 },
      { k: 'track', l: 'Odstęp między literami (em)', t: 'num', min: -0.05, max: 0.4, step: 0.005 },
      { k: 'weight', l: 'Grubość fontu', t: 'select', o: [[300, 'Light'], [400, 'Regular'], [500, 'Medium'], [600, 'SemiBold'], [700, 'Bold']] },
      { k: 'plate', l: 'Kolor belki', t: 'color' },
      { k: 'plateA', l: 'Krycie belki', t: 'num', min: 0, max: 1, step: 0.05 },
      { k: 'red', l: 'Kwadrat i wyróżnienia', t: 'color' },
      { k: 'txt', l: 'Tekst', t: 'color' },
      { k: 'blur', l: 'Rozmycie ruchu', t: 'bool' },
      { k: 'edge', l: 'Odległość od krawędzi kadru (px, tryb z odbiciem)', t: 'num', min: 0, max: 1500, step: 1 },
    ],
    geo(p) {
      const k = p.cap / 37, fam = `"${p.font}", "Geist Mono", ui-monospace, monospace`;
      mctx.font = `${p.weight} 100px ${fam}`; const capM = mctx.measureText('H').actualBoundingBoxAscent || 71;
      const fs = 100 * p.cap / capM, ls = p.track * fs;
      const lines = String(p.msg || '').split('\n').map(s => (p.upper ? s.toLocaleUpperCase('pl') : s)).filter(s => s.replace(/\*/g, '').trim());
      mctx.font = `${p.weight} ${fs}px ${fam}`; try { mctx.letterSpacing = ls + 'px'; } catch (e) {}
      const tw = s => { mctx.font = `${p.weight} ${fs}px ${fam}`; try { mctx.letterSpacing = ls + 'px'; } catch (e) {} const w = Math.max(0, mctx.measureText(s.replace(/\*/g, '')).width - ls); try { mctx.letterSpacing = '0px'; } catch (e) {} return w; };
      const rows = lines.map((s, i) => { const sq = p.sq === 'all' || (p.sq === 'last' && i === lines.length - 1) || p.mode === 'type'; const plain = s.replace(/\*/g, ''); return { s, plain, sq, tw: tw(s), W: Math.round(tw(s) + (sq ? 44 * k + 32 * k : 26 * k)) }; });
      try { mctx.letterSpacing = '0px'; } catch (e) {}
      return { k, fam, fs, ls, rows, H: Math.round(67.5 * k), sqS: Math.round(31.5 * k), measure: tw };
    },
    box(p) { const G = this.geo(p); return { w: Math.max(100, ...G.rows.map(r => r.W)) + 40, h: G.H * Math.max(1, G.rows.length) + 40 }; },
    natural(p) {
      const G = this.geo(p), n = G.rows.length;
      if (p.mode === 'type') return Math.ceil((0.3 + G.rows.reduce((a, r) => a + Array.from(r.plain).length / p.cps + 0.15, 0) + 2.5 + 0.8) * 10) / 10;
      return Math.ceil(((n - 1) * p.stagger / 25 + 0.7 + 3 + 0.8) * 10) / 10;
    },
    draw(ctx, p, lt, dur) {
      const G = this.geo(p), n = G.rows.length; if (!n) return;
      const k = G.k, maxW = Math.max(...G.rows.map(r => r.W)), y0 = -G.H * n / 2;
      const outStart = dur - (18 + (n - 1) * 2) / 25;
      const xOf = r => p.align === 'center' ? -r.W / 2 : p.align === 'right' ? maxW / 2 - r.W : -maxW / 2;
      // tor ruchu linijki i (0 = góra)
      let soft = false;
      const offAt = (i, t) => {
        const kin = (n - 1 - i) % 2 === 0 ? TR_IN2 : TR_IN1, kout = (n - 1 - i) % 2 === 0 ? TR_OUT2 : TR_OUT1;
        const shift = p.mode === 'type' ? 0 : (i * p.stagger) - ((n - 1 - i) % 2 === 0 ? 0 : 6);
        if (t < outStart) {
          if (p.mode === 'fade') { const q = P(t * 25, i * p.stagger, i * p.stagger + 12); if (q <= 0 && !soft) return null; return (1 - E.outCubic(q)) * -60 * k; }
          if (p.mode === 'type') return 0;
          const r = trKF(kin, t * 25 - shift, soft, false); return r.before && !soft ? null : r.v * k;
        }
        const f = (t - outStart) * 25 - (n - 1 - i) * 2;
        if (f < 0) return 0;
        const r = trKF(kout, f, false, soft); return r.after && !soft ? null : r.v * k;
      };
      // pisanie: ile znaków widać w linijce i
      let tt = 0.3; const typeAt = [];
      G.rows.forEach(r => { const L = Array.from(r.plain).length; typeAt.push([tt, tt + L / p.cps]); tt += L / p.cps + 0.15; });
      ctx.save();
      if (p.mode === 'swing') { ctx.beginPath(); ctx.rect(-maxW / 2 - p.edge * k, -10000, 20000, 20000); ctx.clip(); }
      G.rows.forEach((r, i) => {
        const y = y0 + i * G.H - (i ? 1 : 0), h = G.H + (i ? 1 : 0);
        let txt = r.s, W = r.W, showSq = r.sq, blink = false;
        if (p.mode === 'type') {
          const [a, b] = typeAt[i]; if (lt < a && lt < outStart) return;
          const cnt = Math.floor(clamp((lt - a) * p.cps, 0, Array.from(r.plain).length));
          // obcinamy tekst z gwiazdkami do cnt widocznych znaków
          let c = 0, out = ''; for (const ch of Array.from(r.s)) { if (ch === '*') { out += ch; continue; } if (c >= cnt) break; out += ch; c++; }
          txt = out; W = Math.round(G.measure(out) + 44 * k * (cnt ? 1 : 0.4) + 32 * k);
          const last = i === n - 1, typing = lt < b + 0.05;
          showSq = typing || last || p.sq === 'all'; blink = typing ? false : (last && p.sq === 'none');
          if (blink && Math.floor(lt * 2.5) % 2) showSq = false;
          if (!typing && !last && p.sq !== 'all') W = Math.round(G.measure(out) + 26 * k);
        }
        const paint = (c, ox, oy) => {
          c.fillStyle = p.plate; c.globalAlpha = p.plateA; c.fillRect(ox, oy, W, h); c.globalAlpha = 1;
          if (showSq) { c.fillStyle = p.red; c.fillRect(ox + W - G.sqS, oy + (h - G.sqS) / 2, G.sqS, G.sqS); }
          c.font = `${p.weight} ${G.fs}px ${G.fam}`; try { c.letterSpacing = G.ls + 'px'; } catch (e) {}
          c.textBaseline = 'alphabetic'; c.textAlign = 'left';
          const cap = c.measureText('H').actualBoundingBoxAscent || G.fs * 0.7;
          let x = ox + (r.sq || p.mode === 'type' ? 0 : 13 * k) * 0;
          trRuns(txt).forEach(([s, hi]) => { c.fillStyle = hi ? p.red : p.txt; c.fillText(s, x, oy + h / 2 + cap / 2); x += c.measureText(s).width; });
          try { c.letterSpacing = '0px'; } catch (e) {}
        };
        const bx = xOf({ W: p.mode === 'type' ? r.W : W });
        soft = false; const o = offAt(i, lt); if (o == null) return;
        let alpha = 1; if (p.mode === 'fade' && lt < outStart) alpha = P(lt * 25, i * p.stagger, i * p.stagger + 10);
        soft = true; const o2 = offAt(i, lt - 0.02), o1 = offAt(i, lt + 0.02);
        const spread = p.blur && o1 != null && o2 != null ? Math.abs(o1 - o2) : 0;
        ctx.save(); ctx.globalAlpha *= alpha;
        if (spread < 3) { ctx.translate(bx + o, y); paint(ctx, 0, 0); ctx.restore(); soft = false; return; }
        const pad = 4, [lc, lx] = trCanvas(0, Math.ceil(W + pad * 2), Math.ceil(h + pad * 2));
        paint(lx, pad, pad);
        const N = Math.min(64, Math.max(4, Math.ceil(spread / 4))), lo = Math.min(o1, o2), AW = Math.ceil(W + spread + pad * 2 + 4), AH = Math.ceil(h + pad * 2);
        const [ac, ax] = trCanvas(1, AW, AH);
        ax.globalCompositeOperation = 'lighter'; ax.globalAlpha = 1 / N;
        for (let s2 = 0; s2 < N; s2++) { const os = offAt(i, lt - 0.02 + 0.04 * s2 / (N - 1)); if (os == null) continue; ax.drawImage(lc, 0, 0, W + pad * 2, AH, os - lo, 0, W + pad * 2, AH); }
        ax.globalCompositeOperation = 'source-over'; ax.globalAlpha = 1; soft = false;
        ctx.drawImage(ac, 0, 0, AW, AH, bx + lo - pad, y - pad, AW, AH);
        ctx.restore();
      });
      ctx.restore();
    },
  };

  // rysuje element poruszający się poziomo z rozmyciem ruchu (wspólne dla belek TERAZ WP)
  function trMove(ctx, W, h, x, y, offAt, blur, paint) {
    const o = offAt(lt0 => lt0, false); if (o == null) return;
    const o2 = offAt(-0.02, true), o1 = offAt(0.02, true);
    const spread = blur && o1 != null && o2 != null ? Math.abs(o1 - o2) : 0;
    if (spread < 3) { ctx.save(); ctx.translate(x + o, y); paint(ctx, 0, 0); ctx.restore(); return; }
    const pad = 4, [lc, lx] = trCanvas(0, Math.ceil(W + pad * 2), Math.ceil(h + pad * 2));
    paint(lx, pad, pad);
    const N = Math.min(64, Math.max(4, Math.ceil(spread / 4))), lo = Math.min(o1, o2), AW = Math.ceil(W + spread + pad * 2 + 4), AH = Math.ceil(h + pad * 2);
    const [ac, ax] = trCanvas(1, AW, AH);
    ax.globalCompositeOperation = 'lighter'; ax.globalAlpha = 1 / N;
    for (let s2 = 0; s2 < N; s2++) { const os = offAt(-0.02 + 0.04 * s2 / (N - 1), true); if (os == null) continue; ax.drawImage(lc, 0, 0, W + pad * 2, AH, os - lo, 0, W + pad * 2, AH); }
    ax.globalCompositeOperation = 'source-over'; ax.globalAlpha = 1;
    ctx.drawImage(ac, 0, 0, AW, AH, x + lo - pad, y - pad, AW, AH);
  }
  TPL.trQuestion = {
    label: 'Pytanie (TERAZ WP)',
    desc: 'TERAZ WP: większa belka z pytaniem – czerwona etykieta PYTANIE, tekst Geist Mono pisany na żywo, czerwony blok ze znakiem zapytania',
    dur: 7,
    defaults: { label: 'PYTANIE', msg: 'Czy *ktoś* wiedział o tym wcześniej?', typing: true, cps: 26, qmark: true, maxW: 1150, cap: 46, track: 0.06, font: 'Geist Mono', weight: 500, plate: '#000000', plateA: 0.6, red: '#cc0000', txt: '#ffffff', blur: true, edge: 159, upper: true, skin: 'teraz' },
    fields: [
      { k: 'msg', l: 'Pytanie (*gwiazdki* = na czerwono, Enter = nowa linia)', t: 'textarea' },
      { k: 'label', l: 'Etykieta nad belką (puste = brak)', t: 'text' },
      { k: 'typing', l: 'Pisanie na żywo', t: 'bool' },
      { k: 'cps', l: 'Szybkość pisania (znaki/s)', t: 'num', min: 3, max: 120, step: 1 },
      { k: 'qmark', l: 'Czerwony blok ze znakiem zapytania', t: 'bool' },
      { k: 'upper', l: 'WIELKIE LITERY', t: 'bool' },
      { k: 'maxW', l: 'Maks. szerokość tekstu (zawijanie)', t: 'num', min: 300, max: 1800, step: 10 },
      { k: 'cap', l: 'Wysokość liter (px)', t: 'num', min: 10, max: 160, step: 0.5 },
      { k: 'track', l: 'Odstęp między literami (em)', t: 'num', min: -0.05, max: 0.4, step: 0.005 },
      { k: 'weight', l: 'Grubość fontu', t: 'select', o: [[300, 'Light'], [400, 'Regular'], [500, 'Medium'], [600, 'SemiBold'], [700, 'Bold']] },
      { k: 'plate', l: 'Kolor belki', t: 'color' },
      { k: 'plateA', l: 'Krycie belki', t: 'num', min: 0, max: 1, step: 0.05 },
      { k: 'red', l: 'Czerwony', t: 'color' },
      { k: 'txt', l: 'Tekst', t: 'color' },
      { k: 'blur', l: 'Rozmycie ruchu', t: 'bool' },
      { k: 'edge', l: 'Odległość od krawędzi kadru (px)', t: 'num', min: 0, max: 1500, step: 1 },
    ],
    geo(p) {
      const k = p.cap / 37, fam = `"${p.font}", "Geist Mono", ui-monospace, monospace`;
      mctx.font = `${p.weight} 100px ${fam}`; const capM = mctx.measureText('H').actualBoundingBoxAscent || 71;
      const fs = 100 * p.cap / capM, ls = p.track * fs;
      const setM = (f) => { mctx.font = f; try { mctx.letterSpacing = ls + 'px'; } catch (e) {} };
      setM(`${p.weight} ${fs}px ${fam}`);
      const txt = p.upper ? String(p.msg || '').toLocaleUpperCase('pl') : String(p.msg || '');
      const lines = [];
      txt.split('\n').forEach(par => { let cur = ''; par.split(' ').forEach(w => { const t2 = cur ? cur + ' ' + w : w; if (cur && mctx.measureText(t2.replace(/\*/g, '')).width - ls > p.maxW) { lines.push(cur); cur = w; } else cur = t2; }); lines.push(cur); });
      // gwiazdki muszą się domykać w każdej linijce
      let open = false; const fixed = lines.map(l => { let s2 = (open ? '*' : '') + l; const c = (l.match(/\*/g) || []).length; if (c % 2) open = !open; if (open) s2 += '*'; return s2; });
      const tw = Math.max(...fixed.map(l => mctx.measureText(l.replace(/\*/g, '')).width - ls), 50);
      try { mctx.letterSpacing = '0px'; } catch (e) {}
      const lh = Math.round(p.cap * 1.75), padX = Math.round(30 * k), padY = Math.round(24 * k);
      const H = fixed.length * lh + padY * 2 - Math.round(p.cap * 0.75) + Math.round(p.cap * 0.75);
      const qW = p.qmark ? Math.round(Math.max(lh * 1.25, 74 * k)) : 0;
      const W = Math.round(padX * 2 + tw + qW);
      const lfs = fs * 0.5, lsL = lfs * 0.18; mctx.font = `600 ${lfs}px ${fam}`; try { mctx.letterSpacing = lsL + 'px'; } catch (e) {}
      const LW = p.label ? Math.round(mctx.measureText(String(p.label).toLocaleUpperCase('pl')).width - lsL + 36 * k) : 0, LH = Math.round(lfs * 1.9);
      try { mctx.letterSpacing = '0px'; } catch (e) {}
      return { k, fam, fs, ls, lines: fixed, lh, padX, padY, H, W, qW, lfs, lsL, LW, LH };
    },
    box(p) { const G = this.geo(p); return { w: Math.max(G.W, G.LW) + 40, h: G.H + G.LH + 40 }; },
    natural(p) { const G = this.geo(p), L = G.lines.reduce((a, l) => a + Array.from(l.replace(/\*/g, '')).length, 0); return Math.ceil(((p.typing ? 0.8 + L / p.cps : 0.9) + 3 + 0.8) * 10) / 10; },
    draw(ctx, p, lt, dur) {
      const G = this.geo(p), k = G.k, totW = Math.max(G.W, G.LW), x0 = -totW / 2, top = -(G.H + G.LH) / 2, py = top + G.LH;
      const outStart = dur - 20 / 25;
      const mk = (kin, kout, shift, outShift) => (dt, soft) => {
        const t = lt + (typeof dt === 'number' ? dt : 0);
        if (t < outStart) { const r = trKF(kin, t * 25 - shift, soft, false); return r.before && !soft ? null : r.v * k; }
        const f = (t - outStart) * 25 - outShift; if (f < 0) return 0;
        const r = trKF(kout, f, false, soft); return r.after && !soft ? null : r.v * k;
      };
      ctx.save(); ctx.beginPath(); ctx.rect(x0 - p.edge * k, -10000, 20000, 20000); ctx.clip();
      // główna belka
      const total = G.lines.reduce((a, l) => a + Array.from(l.replace(/\*/g, '')).length, 0), t0 = 0.75;
      const shown = p.typing ? Math.floor(clamp((lt - t0) * p.cps, 0, total)) : total, tEnd = t0 + total / p.cps;
      trMove(ctx, G.W, G.H, x0, py, mk(TR_IN2, TR_OUT2, 0, 2), p.blur, (c, ox, oy) => {
        c.fillStyle = p.plate; c.globalAlpha = p.plateA; c.fillRect(ox, oy, G.W, G.H); c.globalAlpha = 1;
        c.font = `${p.weight} ${G.fs}px ${G.fam}`; try { c.letterSpacing = G.ls + 'px'; } catch (e) {}
        c.textBaseline = 'alphabetic'; c.textAlign = 'left';
        const cap = c.measureText('H').actualBoundingBoxAscent || G.fs * 0.7;
        let left = (!p.typing || lt >= t0) ? shown : 0, caret = null;
        G.lines.forEach((ln, i) => {
          const cy = oy + G.padY + G.lh * i + G.lh / 2; let x = ox + G.padX;
          trRuns(ln).forEach(([s2, hi]) => { if (left <= 0) return; const ch = Array.from(s2), vis = ch.slice(0, left).join(''); left -= ch.length; c.fillStyle = hi ? p.red : p.txt; c.fillText(vis, x, cy + cap / 2); x += c.measureText(vis).width; });
          if (left >= 0 && x > ox + G.padX) caret = [x, cy];
        });
        try { c.letterSpacing = '0px'; } catch (e) {}
        if (p.typing && lt >= t0 && lt < tEnd + 0.6 && Math.floor(lt * 2.5) % 2 === 0) { const cc = caret || [ox + G.padX, oy + G.padY + G.lh / 2]; c.fillStyle = p.red; c.fillRect(cc[0] + 4 * k, cc[1] - cap * 0.55, Math.round(cap * 0.55), Math.round(cap * 1.1)); }
        if (p.qmark) {
          const q = p.typing ? E.outBack(P(lt, tEnd + 0.1, tEnd + 0.4), 2) : 1;
          if (q > 0) {
            c.fillStyle = p.red; const qx = ox + G.W - G.qW;
            c.save(); c.beginPath(); c.rect(qx, oy, G.qW, G.H); c.clip();
            c.fillRect(qx + G.qW * (1 - Math.min(1, q)), oy, G.qW, G.H);
            c.font = `700 ${G.fs * 1.5}px ${G.fam}`; c.fillStyle = p.txt; c.textAlign = 'center';
            const qc = c.measureText('?').actualBoundingBoxAscent || G.fs;
            c.save(); c.translate(qx + G.qW / 2, oy + G.H / 2); c.scale(q, q); c.fillText('?', 0, qc / 2); c.restore();
            c.restore();
          }
        }
      });
      // etykieta
      if (p.label) {
        const lab = String(p.label).toLocaleUpperCase('pl');
        trMove(ctx, G.LW, G.LH, x0, top, mk(TR_IN1, TR_OUT1, 2, 0), p.blur, (c, ox, oy) => {
          c.fillStyle = p.red; c.fillRect(ox, oy, G.LW, G.LH);
          c.font = `600 ${G.lfs}px ${G.fam}`; try { c.letterSpacing = G.lsL + 'px'; } catch (e) {}
          c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillStyle = p.txt;
          const cap = c.measureText('H').actualBoundingBoxAscent || G.lfs * 0.7;
          c.fillText(lab, ox + 18 * k, oy + G.LH / 2 + cap / 2);
          try { c.letterSpacing = '0px'; } catch (e) {}
        });
      }
      ctx.restore();
    },
  };

  /* ---------- F5. ŚWIĄTECZNE PRZEJŚCIE III (własne grafiki, wydłużalne) ---------- */
  const fmCuts = new Map();
  function fmIIICuts(im) {
    let c = fmCuts.get(im.src); if (c) return c;
    try {
      const w = 400, h = Math.round(im.naturalHeight * w / im.naturalWidth), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const x = cv.getContext('2d'); x.drawImage(im, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data;
      const cov = []; for (let X = 0; X < w; X++) { let n = 0; for (let y = 0; y < h; y += 2) if (d[(y * w + X) * 4 + 3] > 128) n++; cov.push(n / (h / 2)); }
      const runs = []; let on = -1; cov.forEach((v, X) => { if (v > 0.5 && on < 0) on = X; if (v <= 0.5 && on >= 0) { runs.push([on, X]); on = -1; } }); if (on >= 0) runs.push([on, w]);
      const r = runs.filter(([a, b]) => b - a > w * 0.04);
      const cuts = [0]; for (let i = 0; i < r.length - 1; i++) cuts.push((r[i][1] + r[i + 1][0]) / 2 / w); cuts.push(1);
      c = cuts.length >= 2 ? cuts : [0, 1 / 3, 2 / 3, 1];
    } catch (e) { c = [0, 1 / 3, 2 / 3, 1]; }
    fmCuts.set(im.src, c); return c;
  }
  // pionowe rozmycie ruchu: rysuje funkcją draw(ctx,dy) kilka pozycji i uśrednia
  function fmVBlur(ctx, x, y, w, h, yAt, draw) {
    const y0 = yAt(0), ya = yAt(-1 / 120), yb = yAt(1 / 120), spread = Math.abs(yb - ya);
    if (spread < 3) { draw(ctx, x, y + y0); return; }
    const N = Math.min(24, Math.max(4, Math.ceil(spread / 6))), lo = Math.min(ya, yb), pad = 4;
    const AW = Math.ceil(w + pad * 2), AH = Math.ceil(h + spread + pad * 2), [ac, ax] = trCanvas(1, AW, AH);
    const [lc, lx] = trCanvas(0, AW, Math.ceil(h + pad * 2)); draw(lx, pad, pad);
    ax.globalCompositeOperation = 'lighter'; ax.globalAlpha = 1 / N;
    for (let i = 0; i < N; i++) { const yy = yAt(-1 / 120 + (2 / 120) * i / (N - 1)); ax.drawImage(lc, 0, 0, AW, h + pad * 2, 0, yy - lo, AW, h + pad * 2); }
    ax.globalCompositeOperation = 'source-over'; ax.globalAlpha = 1;
    ctx.drawImage(ac, 0, 0, AW, AH, x - pad, y + lo - pad, AW, AH);
  }
  // lampki na logo: wykrywa żarówki (jasne, niezielone kropki) i dzieli je na 3 grupy do migania
  const fmLightCache = new Map();
  function fmLights(im) {
    let L = fmLightCache.get(im.src); if (L !== undefined) return L;
    try {
      const W = im.naturalWidth, H = im.naturalHeight, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const x = cv.getContext('2d'); x.drawImage(im, 0, 0); const id = x.getImageData(0, 0, W, H), d = id.data;
      const m = new Uint8Array(W * H);
      for (let i = 0, p = 0; i < W * H; i++, p += 4) {
        const r = d[p], g = d[p + 1], b = d[p + 2], a = d[p + 3];
        if (a < 200) continue; if (g > r + 25 && g > b + 15) continue; if (Math.max(r, g, b) < 170) continue;
        const X = i % W, Y = (i / W) | 0; if (X < 0.19 * W && Y < 0.30 * H) continue; // czapka
        m[i] = 1;
      }
      // otwarcie morfologiczne – usuwa cienki kabelek, zostawia żarówki
      const morph = (src, rad, erode) => { const t = new Uint8Array(W * H), o = new Uint8Array(W * H);
        for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) { let v = erode ? 1 : 0; for (let k = -rad; k <= rad; k++) { const xx = X + k; const s = xx < 0 || xx >= W ? 0 : src[y * W + xx]; if (erode ? !s : s) { v = erode ? 0 : 1; break; } } t[y * W + X] = v; }
        for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) { let v = erode ? 1 : 0; for (let k = -rad; k <= rad; k++) { const yy = y + k; const s = yy < 0 || yy >= H ? 0 : t[yy * W + X]; if (erode ? !s : s) { v = erode ? 0 : 1; break; } } o[y * W + X] = v; }
        return o; };
      const rad = Math.max(1, Math.round(W / 640));
      const op = morph(morph(m, rad, true), rad + 1, false);
      // składowe spójne → grupy (pomijamy duże bombki)
      const lab = new Int32Array(W * H).fill(-1), groups = [[], [], []]; let n = 0; const st = [];
      for (let i = 0; i < W * H; i++) {
        if (!op[i] || !m[i] || lab[i] >= 0) continue;
        const pix = []; st.push(i); lab[i] = n;
        while (st.length) { const j = st.pop(); pix.push(j); const X = j % W, Y = (j / W) | 0;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = X + dx, yy = Y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const q = yy * W + xx; if (op[q] && m[q] && lab[q] < 0) { lab[q] = n; st.push(q); } } }
        if (pix.length < (W / 400) ** 2 * 4 || pix.length > (W / 100) ** 2 * 4) { n++; continue; }
        groups[hash('b' + n) % 3].push(pix); n++;
      }
      L = groups.map(gp => {
        const on = document.createElement('canvas'), off = document.createElement('canvas'); on.width = off.width = W; on.height = off.height = H;
        const oi = new ImageData(W, H), fi = new ImageData(W, H);
        gp.forEach(pix => pix.forEach(j => { const p = j * 4; for (let c = 0; c < 3; c++) { oi.data[p + c] = d[p + c]; fi.data[p + c] = d[p + c] * 0.28 + 20; } oi.data[p + 3] = 255; fi.data[p + 3] = 255; }));
        on.getContext('2d').putImageData(oi, 0, 0); off.getContext('2d').putImageData(fi, 0, 0);
        const glow = document.createElement('canvas'); glow.width = W; glow.height = H; const gx = glow.getContext('2d');
        gx.filter = `blur(${Math.round(W / 220)}px)`; gx.drawImage(on, 0, 0); gx.filter = 'none'; gx.globalCompositeOperation = 'lighter'; gx.drawImage(on, 0, 0);
        return { off, glow, count: gp.length };
      });
    } catch (e) { L = null; }
    fmLightCache.set(im.src, L); return L;
  }
  TPL.fmXmas = {
    label: 'Przejście III – święta (Fight Mode)',
    desc: 'Fight Mode: dym w tle, kolumny III wchodzą pojedynczo z góry i z dołu, na środku logo z cieniem. Wydłużasz warstwę = dłużej stoi.',
    dur: 1.6,
    defaults: Object.assign({}, FM_DEF, { iii: '/_blob/6ce98b66bc4e455a765c56a2913416fd', smoke: '/_blob/453aa17ac94ec124f65426eca6fb3721', logo: '/_blob/91fb4baef28a7a57df20a94ead97581b', inLen: 0.9, outLen: 0.4, logoW: 1240, iiiH: 0.88, bgCol: '#f2f2f2', lights: true, lightsMode: 'chase', lightsSpeed: 3, shadow: true, shadowA: 0.55, flash: true, drift: true, placeholder: 'FIGHT MODE' }),
    fields: [
      SKIN_OPT,
      { k: 'iii', l: 'Grafika III (PNG z przezroczystością – sama się podzieli na 3 kolumny)', t: 'image' },
      { k: 'smoke', l: 'Tło z dymem (obraz)', t: 'image' },
      { k: 'logo', l: 'Logo na środku (PNG)', t: 'image' },
      { k: 'inLen', l: 'Długość wejścia (s) – im więcej, tym wolniej wchodzi', t: 'num', min: 0.2, max: 4, step: 0.05 },
      { k: 'outLen', l: 'Długość wyjścia (s)', t: 'num', min: 0.15, max: 3, step: 0.05 },
      { k: 'logoW', l: 'Szerokość logo (px)', t: 'num', min: 200, max: 1900, step: 10 },
      { k: 'iiiH', l: 'Wysokość III (część kadru)', t: 'num', min: 0.3, max: 1.2, step: 0.01 },
      { k: 'lights', l: 'Migające lampki na logo', t: 'bool' },
      { k: 'lightsMode', l: 'Sposób migania', t: 'select', o: [['chase', 'Na zmianę (biegnące)'], ['twinkle', 'Losowo (iskrzenie)'], ['all', 'Wszystkie razem']] },
      { k: 'lightsSpeed', l: 'Szybkość migania', t: 'num', min: 0.5, max: 10, step: 0.5 },
      { k: 'shadow', l: 'Cień pod logo', t: 'bool' },
      { k: 'shadowA', l: 'Siła cienia', t: 'num', min: 0, max: 1, step: 0.05 },
      { k: 'flash', l: 'Błysk przy lądowaniu logo', t: 'bool' },
      { k: 'drift', l: 'Dym powoli płynie', t: 'bool' },
      { k: 'bgCol', l: 'Kolor tła (pod dymem)', t: 'color' },
      { k: 'placeholder', l: 'Napis, gdy brak logo', t: 'text' },
      ...FM_COLORS,
    ],
    box() { return { w: 1920, h: 1080 }; },
    natural(p) { return Math.round(((+p.inLen || 0.9) + (+p.outLen || 0.4) + 0.3) * 100) / 100; },
    draw(ctx, p, lt, dur, env) {
      const fw = env.fw || 1920, fh = env.fh || 1080;
      // oś czasu: wejście 0,42 s i wyjście 0,33 s mają stałą długość, środek się wydłuża
      let IN = +p.inLen || 0.9, OUTL = +p.outLen || 0.4;
      if (dur < IN + OUTL) { const f = dur / (IN + OUTL); IN *= f; OUTL *= f; }
      const hold = Math.max(0, dur - IN - OUTL);
      // czas "bazowy" (oryginalne 0,75 s: wejście 0–0,42, wyjście 0,42–0,75) rozciągnięty do wybranych długości
      const base = t => (t < IN ? t * 0.42 / IN : t > IN + hold ? 0.42 + (t - IN - hold) * 0.33 / OUTL : 0.42);
      const tb = base(lt);
      const tIn = 0.14, tOut = 0.56, a = 1 - Math.pow(1 - P(tb, 0, tIn), 4), o = Math.pow(P(tb, tOut, 0.75), 4), sk = fh * 0.2;
      ctx.save(); ctx.translate(env.fx || 0, env.fy || 0);
      // panel tła
      ctx.save(); ctx.beginPath();
      if (o <= 0) { const xr = -fw / 2 - sk - 40 + (fw + 2 * sk + 80) * a; ctx.moveTo(-fw, -fh); ctx.lineTo(xr + sk, -fh / 2); ctx.lineTo(xr - sk, fh / 2); ctx.lineTo(-fw, fh); }
      else { const xl = -fw / 2 - sk - 40 + (fw + 2 * sk + 80) * o; ctx.moveTo(fw, -fh); ctx.lineTo(xl + sk, -fh / 2); ctx.lineTo(xl - sk, fh / 2); ctx.lineTo(fw, fh); }
      ctx.closePath(); ctx.clip();
      ctx.fillStyle = p.bgCol; ctx.fillRect(-fw, -fh, fw * 2, fh * 2);
      const sm = p.smoke ? getImg(p.smoke) : null;
      if (sm) { const r = Math.max(fw / sm.naturalWidth, fh / sm.naturalHeight) * 1.12, w = sm.naturalWidth * r, h = sm.naturalHeight * r, dy = p.drift ? -lt * 30 : 0; ctx.drawImage(sm, -w / 2, -h / 2 + fh * 0.05 + dy, w, h); }
      else { const s2 = fmSmoke(); ctx.globalAlpha = 0.7; ctx.drawImage(s2, -fw / 2 - 60 - (p.drift ? lt * 40 : 0), -fh / 2 - 40, fw * 1.25, fh * 1.15); ctx.globalAlpha = 1; }
      ctx.restore();
      // kolumny
      const im = p.iii ? getImg(p.iii) : null, IH = fh * p.iiiH;
      let cols;
      if (im) {
        const cuts = fmIIICuts(im), IW = im.naturalWidth * IH / im.naturalHeight;
        cols = cuts.slice(0, -1).map((c0, i) => ({ sx: c0 * im.naturalWidth, sw: (cuts[i + 1] - c0) * im.naturalWidth, x: -IW / 2 + c0 * IW, w: (cuts[i + 1] - c0) * IW }));
      } else {
        const bw = IH * 0.15, swd = bw * 1.36, gap = bw * 0.42, tot = 3 * swd + 2 * gap;
        cols = [0, 1, 2].map(i => ({ x: -tot / 2 + i * (swd + gap), w: swd }));
      }
      cols.forEach((c, i) => {
        const sIn = 0.06 + i * 0.06, sOut = 0.52 + i * 0.03, dir = i % 2 === 0 ? -1 : 1, D = (fh + IH) * 0.75;
        const yAt = dt => { const t2 = base(lt + dt); const qi = 1 - Math.pow(1 - P(t2, sIn, sIn + 0.2), 4), qo = Math.pow(P(t2, sOut, sOut + 0.2), 4); return dir * (1 - qi) * D - dir * qo * D; };
        if (tb < sIn || tb > sOut + 0.2) return;
        fmVBlur(ctx, c.x, -IH / 2, c.w, IH, yAt, (cx2, x, y) => {
          if (im) cx2.drawImage(im, c.sx, 0, c.sw, im.naturalHeight, x, y, c.w, IH);
          else { cx2.save(); cx2.translate(x + c.w / 2, y + IH / 2); fmPillars(cx2, 1, IH, p.red); cx2.restore(); }
        });
      });
      // logo
      const lq = P(tb, 0.24, 0.36);
      if (lq > 0) {
        const lo = P(tb, tOut - 0.02, tOut + 0.14), sc = (1.25 - 0.25 * E.outBack(lq, 1.4)) * (1 + 0.12 * lo), al = Math.min(1, lq * 2) * (1 - lo);
        const li = p.logo ? getImg(p.logo) : null;
        ctx.save(); ctx.globalAlpha *= al; ctx.translate(0, -fh * 0.03); ctx.scale(sc, sc);
        if (p.shadow) { ctx.shadowColor = `rgba(0,0,0,${p.shadowA})`; ctx.shadowBlur = 28; ctx.shadowOffsetX = 8; ctx.shadowOffsetY = 12; }
        if (li) {
          const w = p.logoW, h = w * li.naturalHeight / li.naturalWidth; ctx.drawImage(li, -w / 2, -h / 2, w, h);
          const LL = p.lights ? fmLights(li) : null;
          if (LL) {
            ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
            LL.forEach((g, gi) => {
              let on;
              if (p.lightsMode === 'all') on = Math.sin(lt * p.lightsSpeed * Math.PI) > 0 ? 1 : 0;
              else if (p.lightsMode === 'twinkle') { const k2 = Math.floor(lt * p.lightsSpeed * 2 + gi * 0.37); on = hash('tw' + gi + ':' + k2) % 3 ? 1 : 0; }
              else on = Math.floor(lt * p.lightsSpeed * 1.5 + gi) % 3 === 0 ? 0 : 1;
              const ga = ctx.globalAlpha;
              if (!on) ctx.drawImage(g.off, -w / 2, -h / 2, w, h);
              else { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ga * 0.55; ctx.drawImage(g.glow, -w / 2, -h / 2, w, h); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = ga; }
            });
          }
        }
        else if (p.placeholder) { const fs = fh * 0.16; ctx.shadowColor = 'transparent'; const w = fmTextW(p.placeholder, fs, 900, true) + fs * 0.9, h = fs * 1.4; ctx.fillStyle = p.black; ctx.fillRect(-w / 2, -h / 2, w, h); fmText(ctx, p.placeholder, 0, 0, fs, p.white, p.red, { align: 'center' }); }
        ctx.restore();
      }
      if (p.flash) { const dh = tb - 0.33; if (dh > 0 && dh < 0.08) { ctx.save(); ctx.globalAlpha *= (1 - dh / 0.08) * 0.45; ctx.fillStyle = '#fff'; ctx.fillRect(-fw, -fh, fw * 2, fh * 2); ctx.restore(); } }
      ctx.restore();
    },
  };

  const SKIN_PRESETS = {
    neon: {
      subscribe: { skin: 'neon', c1: '#ff3d9a', c2: '#ff8a3d', cAfter: '#25d9e8', font: 'Anton' },
      like: { skin: 'neon', c1: '#ff3d9a', c2: '#ff8a3d', bubble: '#1a0b2e', labelColor: '#ffffff', labelStroke: '#ff3d9a', font: 'Anton' },
      comment: { theme: 'dark' },
      translate: { skin: 'neon', accent: '#ff3d9a', font: 'Anton', bodyFont: 'Nunito', tag: 'TŁUMACZ' },
      receipt: { skin: 'neon', title: 'NEON BANK', accent: '#ff3d9a', font: 'Anton', stamp: 'PŁATNOŚĆ ZAAKCEPTOWANA', items: 'Sklep z squishy; 24,99\nSquishy truskawka; 19,99\nMega squishy jednorożec; 49,99' },
      map: { skin: 'neon', font: 'Anton', route: '#b44cff', pin: '#ffd640' },
      shop: { skin: 'neon', stripes: '#ff3d9a', stripes2: '#1a0b2e', board: '#1a0b2e', ink: '#ffffff', accent: '#25d9e8', font: 'Anton', label: 'KUPIONE W:' },
      price: { skin: 'neon', c1: '#ff3d9a', c2: '#ff8a3d', badgeColor: '#25d9e8', font: 'Anton' },
      shCount: { skin: 'neon', c1: '#ff3d9a', c2: '#b44cff', lc1: '#25d9e8', lc2: '#2a7bff', font: 'Anton' },
      shTrans: { skin: 'neon', photo: SH_IMG.neon, c1: '#ff3d9a', c2: '#b44cff', c3: '#25d9e8' },
      rank: { skin: 'neon', ribbon: '#ff3d9a', font: 'Anton' },
      news: { skin: 'neon', c1: '#ff3d9a', c2: '#ff8a3d', bar: '#1a0b2e', ink: '#ffffff', outline: '#12001f', tickerBg: '#25d9e8', tickerInk: '#12001f', font: 'Anton', tag: 'BREAKING', source: '' },
      shot: { skin: 'neon', c1: '#ff3d9a', c2: '#ff8a3d', font: 'Anton', caption: 'PAMIĘTACIE TO?!', introText: 'REWIND…' },
      timer: { skin: 'neon', c1: '#ff3d9a', c2: '#ff8a3d', done: '#25d9e8', font: 'Anton', label: 'CZAS MISJI', endText: 'MISJA ZALICZONA!' },
      reveal: { skin: 'neon', frame: '#ff3d9a', bgA: '#1a0b2e', inkA: '#ffffff', bgB: '#2a0f4a', inkB: '#ffd23f', font: 'Anton', stitch: false, textA: 'ZGADNIJ, CO DZIŚ ROBIMY…', textB: 'NOWA MISJA!', style: 'doors' },
    },
    wyjadacze: {
      subscribe: { skin: 'wyjadacze', c1: '#d50c32', c2: '#161312', cAfter: '#161312', font: 'Boldonse' },
      like: { skin: 'wyjadacze', c1: '#d50c32', c2: '#161312', bubble: '#fff2d8', labelColor: '#fff2d8', labelStroke: '#161312', font: 'Boldonse' },
      timer: { skin: 'wyjadacze', c1: '#d50c32', c2: '#161312', done: '#defa3d', font: 'Boldonse', label: 'CZAS', endText: 'GOTOWE!' },
      price: { skin: 'wyjadacze', c1: '#d50c32', c2: '#161312', badgeColor: '#defa3d', font: 'Boldonse' },
      reveal: { skin: 'wyjadacze', frame: '#161312', bgA: '#fff2d8', inkA: '#161312', bgB: '#d50c32', inkB: '#fff2d8', font: 'Boldonse', stitch: false, textA: 'CO DZIŚ JEMY?', textB: 'SMASH BURGER!' },
      rank: { skin: 'wyjadacze', ribbon: '#d50c32', font: 'Boldonse' },
      receipt: { skin: 'wyjadacze', accent: '#d50c32', ink: '#161312', font: 'Boldonse', title: 'RACHUNEK' },
    },
    gossip: {
      subscribe: { skin: 'gossip', c1: '#f77fb3', c2: '#e2367f', cAfter: '#b98aa3', font: 'Bebas Neue' },
      like: { skin: 'gossip', c1: '#f77fb3', c2: '#e2367f', bubble: '#ffffff', labelColor: '#ffffff', labelStroke: '#e2367f', font: 'Bebas Neue' },
      comment: { theme: 'light', text: 'Nie wierzę, że to prawda 😱 Kto jeszcze to widział?' },
      reveal: { skin: 'gossip', frame: '#ffffff', bgA: '#f29bc4', inkA: '#ffffff', bgB: '#e2367f', inkB: '#ffffff', font: 'Bebas Neue', stitch: false, textA: 'PLOTKA DNIA…', textB: 'TO JUŻ OFICJALNE', style: 'flip', confetti: true },
      timer: { skin: 'gossip', c1: '#f77fb3', c2: '#e2367f', done: '#ffffff', font: 'Bebas Neue', label: 'ZOSTAŁO', endText: 'CZAS MINĄŁ' },
      shot: { skin: 'gossip', c1: '#f77fb3', c2: '#e2367f', card: '#ffffff', ink: '#2b1a24', font: 'Bebas Neue', caption: 'TO SIĘ STAŁO NAPRAWDĘ?', introText: 'COFAMY SIĘ…' },
      news: { skin: 'gossip' },
      translate: { skin: 'gossip', accent: '#e2367f', ink: '#2b1a24', card: '#ffffff' },
      receipt: { skin: 'gossip', accent: '#e2367f', ink: '#2b1a24', font: 'Bebas Neue', title: 'SHOPPING DAY' },
      map: { skin: 'gossip', ground: '#fdeef5', block1: '#f9c6dc', block2: '#ffffff', block3: '#fbe3ee', route: '#e2367f', pin: '#e2367f', frame: '#f29bc4', font: 'Bebas Neue' },
      shop: { skin: 'gossip', stripes: '#f29bc4', stripes2: '#ffffff', board: '#ffffff', ink: '#2b1a24', accent: '#e2367f', font: 'Bebas Neue' },
      price: { skin: 'gossip', c1: '#f77fb3', c2: '#e2367f', badgeColor: '#ffffff', font: 'Bebas Neue' },
      rank: { skin: 'gossip', ribbon: '#e2367f', font: 'Bebas Neue' },
      topic: { skin: 'gossip', style: 'news' },
    },
    squishy: { shCount: { skin: 'squishy' }, shTrans: { skin: 'squishy', photo: SH_IMG.squishy }, translate: { skin: 'squishy', accent: '#ff3f93', ink: '#3a1d4f', font: 'Baloo 2', bodyFont: 'Baloo 2' }, shop: {}, price: {}, rank: {}, news: { skin: 'squishy', c1: '#ff3f93', c2: '#ff9ccd', bar: '#ffffff', ink: '#3a1d4f', outline: '#ffffff', tickerBg: '#ff3f93', tickerInk: '#ffffff', font: 'Baloo 2' } },
  };
  window.Engine = { syncVideos, seekVideos, getVid, rampSpeed, rampTotal, rampMean, rampLocal, SKIN_PRESETS, TPL, render, ready, layerBox, getImg, loadImg, IN_OPTS, FONTS, onImage: null, hash };
})();
