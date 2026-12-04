// J.A.R.V.I.S.-style 2D heads-up display drawn on a canvas overlay.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

const MONO = '"Cascadia Mono", Consolas, "Courier New", monospace';
const HEAD = 'Bahnschrift, "Segoe UI", "Microsoft YaHei", sans-serif';
const CY = (a) => `rgba(120,236,255,${a})`;
const ICE = (a) => `rgba(220,252,255,${a})`;
const AMB = (a) => `rgba(255,186,64,${a})`;
const RED = (a) => `rgba(255,62,46,${a})`;
const GRN = (a) => `rgba(110,255,190,${a})`;

const LOG = [
  [0.25, 'J.A.R.V.I.S. KERNEL', 'v12.6.0', 'ok'],
  [0.5, 'BIOMETRIC SCAN', 'VERIFIED', 'ok'],
  [0.75, 'NEURAL LINK', 'SYNCED', 'ok'],
  [1.05, 'HUD OPTICS', 'CALIBRATED', 'ok'],
  [1.4, 'ARC REACTOR', 'ASSEMBLING', 'warn'],
  [2.1, 'NEW ELEMENT CORE', 'STABLE', 'ok'],
  [2.7, 'REPULSOR ARRAY', 'ONLINE', 'ok'],
  [3.3, 'FLIGHT STABILIZERS', 'ONLINE', 'ok'],
  [3.8, 'ANTIGRAVITY ENGINE', 'SPOOLING', 'warn'],
  [4.4, 'AGENT MANAGER', 'ONLINE', 'ok'],
  [4.9, 'AI CORE UPLINK', 'ESTABLISHED', 'ok'],
  [5.4, 'POWER OUTPUT', '400% !!', 'crit'],
  [6.05, 'ALL SYSTEMS', 'NOMINAL', 'ok'],
];
export const LOG_TIMES = LOG.map((l) => l[0]);

export function createHud(canvas) {
  const g = canvas.getContext('2d');
  let W = 0, H = 0, u = 1;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    u = Math.max(0.6, Math.min(W / 1920, H / 1080) * 1.0);
  }
  resize();
  window.addEventListener('resize', resize);

  const font = (px, fam = MONO, w = 400) => `${w} ${Math.round(px * u)}px ${fam}`;
  const line = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };

  function corners(t, a) {
    const p = sstep(0.05, 0.7, t);
    const m = 30 * u, L = 110 * u * p;
    g.strokeStyle = CY(0.85 * a); g.lineWidth = 2 * u;
    [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(([x, y, sx, sy]) => {
      g.beginPath(); g.moveTo(x, y + L * sy); g.lineTo(x, y); g.lineTo(x + L * sx, y); g.stroke();
      g.lineWidth = 1 * u;
      line(x + 8 * u * sx, y + 14 * u * sy, x + 8 * u * sx, y + (14 + 40 * p) * u * sy);
      g.lineWidth = 2 * u;
    });
    if (p < 0.6) return;
    const ta = a * sstep(0.6, 1, p);
    g.font = font(13); g.fillStyle = CY(0.8 * ta);
    g.textAlign = 'left'; g.textBaseline = 'top';
    g.fillText('STARK INDUSTRIES  //  MARK LXXXV HUD', m + 20 * u, m + 10 * u);
    g.fillStyle = CY(0.45 * ta);
    g.fillText('SECURE CHANNEL 7  ·  ENCRYPTION AES-4096', m + 20 * u, m + 30 * u);
    g.textAlign = 'right';
    const d = new Date();
    const pad = (n, k = 2) => String(n).padStart(k, '0');
    g.fillStyle = CY(0.8 * ta);
    g.fillText(`${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`, W - m - 20 * u, m + 10 * u);
    g.fillStyle = CY(0.45 * ta);
    g.fillText(`${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}  ·  T+${t.toFixed(2)}s`, W - m - 20 * u, m + 30 * u);
    g.textBaseline = 'bottom'; g.textAlign = 'left';
    g.fillText('LAT 34.0259 N   LON 118.7798 W   ALT 1,284 m', m + 20 * u, H - m - 10 * u);
    g.textAlign = 'right';
    g.fillText(`SUIT TEMP 36.${Math.floor(hash(Math.floor(t * 4)) * 9)}°C   O2 98%   INTEGRITY 100%`, W - m - 20 * u, H - m - 10 * u);
  }

  function compass(t, a) {
    const p = sstep(0.3, 1.0, t);
    if (p <= 0) return;
    const cx = W / 2, y = 64 * u, w = Math.min(W * 0.42, 760 * u) * p;
    const hdg = (312 + t * 7 + Math.sin(t * 0.7) * 6 + 360) % 360;
    const ppd = w / 80;
    g.save();
    g.lineWidth = 1.2 * u; g.textAlign = 'center'; g.textBaseline = 'bottom';
    g.font = font(11);
    for (let d = Math.floor(hdg - 40); d <= hdg + 40; d++) {
      if (d % 5) continue;
      const x = cx + (d - hdg) * ppd;
      const fall = 1 - Math.abs(x - cx) / (w / 2 + 1);
      const big = d % 15 === 0;
      g.strokeStyle = CY(a * fall * (big ? 0.9 : 0.5));
      line(x, y, x, y - (big ? 12 : 6) * u);
      if (big) {
        const dd = ((d % 360) + 360) % 360;
        const lbl = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[dd] ?? String(dd).padStart(3, '0');
        g.fillStyle = CY(a * fall * 0.85);
        g.fillText(lbl, x, y - 15 * u);
      }
    }
    g.strokeStyle = CY(0.35 * a);
    line(cx - w / 2, y + 2 * u, cx + w / 2, y + 2 * u);
    g.fillStyle = ICE(0.95 * a);
    g.beginPath(); g.moveTo(cx, y + 4 * u); g.lineTo(cx - 6 * u, y + 13 * u); g.lineTo(cx + 6 * u, y + 13 * u); g.closePath(); g.fill();
    g.font = font(15, HEAD, 600); g.textBaseline = 'top';
    g.fillText(`HDG ${String(Math.round(hdg) % 360).padStart(3, '0')}°`, cx, y + 17 * u);
    g.restore();
  }

  function tapes(t, a, power) {
    const p = sstep(0.8, 1.6, t) * (1 - sstep(6.2, 6.9, t));
    if (p <= 0) return;
    const ta = a * (1 - sstep(6.2, 6.9, t));
    const h = H * 0.34 * p, cy = H * 0.5;
    [[W * 0.5 - Math.min(W * 0.3, 560 * u), 'SPD', 120 + t * 28 + power * 180, 1],
     [W * 0.5 + Math.min(W * 0.3, 560 * u), 'ALT', 1284 + t * 35 + power * 400, -1]].forEach(([x, lbl, val, side]) => {
      g.save();
      g.beginPath(); g.rect(x - 60 * u, cy - h / 2, 120 * u, h); g.clip();
      g.lineWidth = 1 * u; g.font = font(10); g.textBaseline = 'middle';
      g.textAlign = side > 0 ? 'right' : 'left';
      const step = 10, pps = 7 * u;
      for (let v = Math.floor((val - h / 2 / pps) / step) * step; v < val + h / 2 / pps; v += step) {
        const y = cy - (v - val) * pps;
        const fall = 1 - Math.abs(y - cy) / (h / 2);
        const big = v % 50 === 0;
        g.strokeStyle = CY(ta * fall * (big ? 0.8 : 0.4));
        line(x, y, x + side * (big ? 14 : 7) * u, y);
        if (big) { g.fillStyle = CY(ta * fall * 0.7); g.fillText(String(v), x - side * 6 * u, y); }
      }
      g.restore();
      g.strokeStyle = CY(0.5 * ta); g.lineWidth = 1 * u;
      line(x, cy - h / 2, x, cy + h / 2);
      g.fillStyle = `rgba(0,20,30,${0.6 * ta})`; g.strokeStyle = ICE(0.9 * ta);
      const bx = side > 0 ? x - 78 * u : x + 8 * u;
      g.fillRect(bx, cy - 11 * u, 70 * u, 22 * u); g.strokeRect(bx, cy - 11 * u, 70 * u, 22 * u);
      g.fillStyle = ICE(ta); g.font = font(13, HEAD, 600); g.textAlign = 'center';
      g.fillText(String(Math.round(val)), bx + 35 * u, cy + 1 * u);
      g.fillStyle = CY(0.7 * ta); g.font = font(11, HEAD, 600);
      g.fillText(lbl, bx + 35 * u, cy - h / 2 - 12 * u);
    });
  }

  function bootLog(t, a) {
    const x = 48 * u, y0 = H * 0.25, lh = 21 * u;
    if (t < 0.15) return;
    g.font = font(13, HEAD, 600); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = CY(0.9 * a);
    g.fillText('SYSTEM DIAGNOSTICS', x, y0 - 22 * u);
    g.strokeStyle = CY(0.5 * a); g.lineWidth = 1 * u;
    line(x, y0 - 14 * u, x + 330 * u * sstep(0.15, 0.6, t), y0 - 14 * u);
    // spinner
    g.beginPath(); g.arc(x + 320 * u, y0 - 27 * u, 6 * u, t * 6, t * 6 + 4.2); g.stroke();
    g.font = font(13);
    let last = -1;
    LOG.forEach(([ti, label, status, kind], i) => {
      if (t < ti) return;
      last = i;
      const full = ('> ' + label + ' ').padEnd(26, '.') + ' ' + status;
      const n = Math.min(full.length, Math.floor((t - ti) * 80));
      const vis = full.slice(0, n);
      const lab = vis.slice(0, 27);
      const st = vis.slice(27);
      const y = y0 + i * lh;
      g.fillStyle = CY(0.75 * a);
      g.fillText(lab, x, y);
      if (st) {
        const blink = kind === 'crit' ? (Math.floor(t * 8) % 2 ? 1 : 0.35) : 1;
        g.fillStyle = (kind === 'ok' ? GRN : kind === 'warn' ? AMB : RED)(a * blink);
        g.fillText(st, x + g.measureText(full.slice(0, 27)).width, y);
      }
    });
    if (last >= 0 && Math.floor(t * 3) % 2 === 0) {
      g.fillStyle = CY(0.9 * a);
      g.fillRect(x, y0 + (last + 1) * lh - 11 * u, 8 * u, 13 * u);
    }
  }

  function rightPanel(t, a, power) {
    const pa = a * sstep(0.6, 1.3, t);
    if (pa <= 0) return;
    const pw = 300 * u, x0 = W - 48 * u - pw;
    // Gauge
    const gx = x0 + 62 * u, gy = H * 0.27, r = 50 * u;
    const pct = clamp(power) * 400;
    const fr = clamp(pct / 400);
    g.lineCap = 'butt';
    g.lineWidth = 6 * u; g.strokeStyle = CY(0.15 * pa);
    g.beginPath(); g.arc(gx, gy, r, Math.PI * 0.75, Math.PI * 2.25); g.stroke();
    g.strokeStyle = (pct > 300 ? RED : pct > 180 ? AMB : CY)(0.95 * pa);
    g.beginPath(); g.arc(gx, gy, r, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * fr)); g.stroke();
    g.lineWidth = 1 * u; g.strokeStyle = CY(0.5 * pa);
    for (let i = 0; i <= 20; i++) {
      const an = Math.PI * (0.75 + 1.5 * i / 20);
      const r1 = r + 7 * u, r2 = r + (i % 5 ? 10 : 15) * u;
      line(gx + Math.cos(an) * r1, gy + Math.sin(an) * r1, gx + Math.cos(an) * r2, gy + Math.sin(an) * r2);
    }
    g.beginPath(); g.arc(gx, gy, r - 12 * u, t * 2, t * 2 + 1.2); g.stroke();
    g.beginPath(); g.arc(gx, gy, r - 12 * u, t * 2 + Math.PI, t * 2 + Math.PI + 1.2); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = ICE(pa); g.font = font(24, HEAD, 700);
    g.fillText(`${Math.round(pct)}%`, gx, gy);
    g.font = font(10, HEAD, 600); g.fillStyle = CY(0.7 * pa);
    g.fillText('ARC OUTPUT', gx, gy + r + 4 * u);

    g.textAlign = 'left'; g.font = font(12);
    const stats = [
      ['CORE TEMP', `${Math.round(300 + power * 2400 + hash(Math.floor(t * 10)) * 30)} K`],
      ['FLUX', `${(power * 3.21 + 0.02).toFixed(2)} GJ/s`],
      ['STABILITY', `${(99.1 + hash(Math.floor(t * 5)) * 0.8).toFixed(1)} %`],
      ['FIELD', power > 0.9 ? 'ANTIGRAV LOCK' : 'CHARGING'],
    ];
    stats.forEach(([k, v], i) => {
      const y = gy - 34 * u + i * 22 * u;
      g.fillStyle = CY(0.5 * pa); g.fillText(k, x0 + 135 * u, y);
      g.fillStyle = ICE(0.9 * pa); g.textAlign = 'right'; g.fillText(v, x0 + pw, y); g.textAlign = 'left';
    });

    // Bars
    const by = H * 0.43, bh = 46 * u, nb = 28, bw = pw / nb;
    g.font = font(10, HEAD, 600); g.fillStyle = CY(0.7 * pa);
    g.fillText('SPECTRAL ANALYSIS', x0, by - bh - 8 * u);
    for (let i = 0; i < nb; i++) {
      const v = 0.12 + (0.5 + 0.5 * Math.sin(t * (3 + hash(i) * 6) + i)) * (0.25 + power * 0.65) * (0.6 + hash(i + 9) * 0.4);
      const hh = bh * clamp(v);
      g.fillStyle = (v > 0.85 ? AMB : CY)(0.75 * pa);
      g.fillRect(x0 + i * bw, by - hh, bw * 0.65, hh);
    }
    g.strokeStyle = CY(0.4 * pa); line(x0, by + 2 * u, x0 + pw, by + 2 * u);

    // Oscilloscope
    const wy = H * 0.52, wh = 30 * u;
    g.fillStyle = CY(0.7 * pa); g.fillText('REPULSOR HARMONICS', x0, wy - wh - 10 * u);
    g.strokeStyle = ICE(0.9 * pa); g.lineWidth = 1.4 * u;
    g.beginPath();
    for (let i = 0; i <= 120; i++) {
      const xx = i / 120;
      const amp = (0.15 + power * 0.85);
      const v = Math.sin(xx * 24 + t * 14) * 0.5 + Math.sin(xx * 61 - t * 23) * 0.3 * power + (hash(i + Math.floor(t * 30)) - 0.5) * 0.4 * power;
      const yy = wy + v * wh * amp * Math.sin(xx * Math.PI);
      if (i === 0) g.moveTo(x0 + xx * pw, yy); else g.lineTo(x0 + xx * pw, yy);
    }
    g.stroke();
    g.lineWidth = 1 * u; g.strokeStyle = CY(0.2 * pa);
    g.strokeRect(x0, wy - wh, pw, wh * 2);

    // Hex stream
    g.font = font(11); g.fillStyle = CY(0.38 * pa);
    const row0 = Math.floor(t * 9);
    for (let rI = 0; rI < 8; rI++) {
      let s = '0x' + Math.floor(hash(row0 + rI) * 65535).toString(16).toUpperCase().padStart(4, '0') + '  ';
      for (let k = 0; k < 8; k++) s += Math.floor(hash((row0 + rI) * 13 + k) * 255).toString(16).toUpperCase().padStart(2, '0') + ' ';
      g.fillText(s, x0, H * 0.6 + rI * 16 * u);
    }
  }

  function progress(t, a, boom) {
    const pa = a * sstep(0.4, 1.0, t);
    if (pa <= 0) return;
    const w = Math.min(W * 0.36, 640 * u), cx = W / 2, y = H - 92 * u;
    const raw = clamp(t / boom);
    const p = clamp(raw * raw * (3 - 2 * raw) * 0.96 + (t >= boom ? 1 : 0));
    g.font = font(12, HEAD, 600); g.textBaseline = 'bottom';
    g.textAlign = 'left'; g.fillStyle = CY(0.85 * pa);
    g.fillText(t >= boom ? 'ANTIGRAVITY CORE  ·  ONLINE' : 'INITIALIZING ANTIGRAVITY CORE', cx - w / 2, y - 8 * u);
    g.textAlign = 'right'; g.fillStyle = ICE(pa);
    g.fillText(`${Math.floor(p * 100)}%`, cx + w / 2, y - 8 * u);
    const n = 48, sw = w / n;
    for (let i = 0; i < n; i++) {
      const on = i / n < p;
      g.fillStyle = on ? (t >= boom ? AMB(0.95 * pa) : CY(0.9 * pa)) : CY(0.12 * pa);
      g.fillRect(cx - w / 2 + i * sw, y, sw * 0.7, 9 * u);
    }
  }

  function reactorCallout(t, a, rs) {
    if (!rs) return;
    const p = sstep(1.5, 2.3, t) * (1 - sstep(4.8, 5.4, t));
    if (p <= 0) return;
    const pa = a * p;
    const { x, y, r } = rs;
    // lock-on brackets shrinking
    const lock = sstep(1.5, 2.2, t);
    const R = r * (1.35 + (1 - lock) * 2.2);
    g.strokeStyle = (lock < 1 ? AMB : CY)(0.9 * pa); g.lineWidth = 2 * u;
    const L = R * 0.28;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
      g.beginPath();
      g.moveTo(x + sx * R, y + sy * (R - L)); g.lineTo(x + sx * R, y + sy * R); g.lineTo(x + sx * (R - L), y + sy * R);
      g.stroke();
    });
    // rotating dashed arcs
    g.lineWidth = 1.2 * u; g.strokeStyle = CY(0.6 * pa);
    for (let k = 0; k < 4; k++) {
      const s = t * 0.8 + k * Math.PI / 2;
      g.beginPath(); g.arc(x, y, r * 1.18, s, s + 0.9); g.stroke();
    }
    // leader line
    const an = -Math.PI / 4;
    const sx = x + Math.cos(an) * r * 1.18, sy = y + Math.sin(an) * r * 1.18;
    const ex = sx + 70 * u, ey = sy - 70 * u;
    const lx = ex + 190 * u;
    const dl = sstep(2.0, 2.6, t);
    g.strokeStyle = CY(0.8 * pa);
    g.beginPath(); g.moveTo(sx, sy);
    g.lineTo(sx + (ex - sx) * Math.min(1, dl * 2), sy + (ey - sy) * Math.min(1, dl * 2));
    if (dl > 0.5) g.lineTo(ex + (lx - ex) * (dl - 0.5) * 2, ey);
    g.stroke();
    g.fillStyle = ICE(pa); g.beginPath(); g.arc(sx, sy, 3 * u, 0, Math.PI * 2); g.fill();
    if (dl >= 1) {
      g.textAlign = 'left'; g.textBaseline = 'bottom';
      g.font = font(14, HEAD, 700); g.fillStyle = ICE(pa);
      g.fillText('ARC REACTOR  ·  MARK VII', ex + 4 * u, ey - 5 * u);
      g.textBaseline = 'top'; g.font = font(11); g.fillStyle = (lock < 1 ? AMB : CY)(0.8 * pa);
      g.fillText(t < 3.6 ? 'STATUS: ASSEMBLY IN PROGRESS' : 'STATUS: POWER RAMP  ·  TARGET LOCKED', ex + 4 * u, ey + 5 * u);
    }
  }

  function warning(t, a) {
    if (t < 5.0 || t > 6.0) return;
    const blink = Math.floor(t * 7) % 2 ? 1 : 0.25;
    const cx = W / 2, y = 136 * u;
    g.font = font(17, HEAD, 700); g.textAlign = 'center'; g.textBaseline = 'middle';
    const txt = '⚠  POWER SURGE  —  400% CAPACITY  ⚠';
    const tw = g.measureText(txt).width + 40 * u;
    g.fillStyle = RED(0.18 * a * blink); g.fillRect(cx - tw / 2, y - 16 * u, tw, 32 * u);
    g.strokeStyle = RED(0.9 * a * blink); g.lineWidth = 1.5 * u; g.strokeRect(cx - tw / 2, y - 16 * u, tw, 32 * u);
    g.fillStyle = RED(a * blink); g.fillText(txt, cx, y + 1 * u);
  }

  function title(t, s) {
    if (s.titleY == null) return;
    const a = s.titleAlpha;
    if (a <= 0) return;
    const cx = W / 2, y = s.titleY;
    const lw = Math.min(W * 0.5, 820 * u) * sstep(7.5, 8.3, t);
    const grd = g.createLinearGradient(cx - lw / 2, 0, cx + lw / 2, 0);
    grd.addColorStop(0, CY(0)); grd.addColorStop(0.5, ICE(0.95 * a)); grd.addColorStop(1, CY(0));
    g.fillStyle = grd; g.fillRect(cx - lw / 2, y, lw, 1.5 * u);
    g.textAlign = 'center'; g.textBaseline = 'top';
    const sub = 'J . A . R . V . I . S .    O N L I N E    //    A L L    S Y S T E M S    N O M I N A L';
    const n = Math.floor(sstep(7.7, 8.6, t) * sub.length);
    g.font = font(15, HEAD, 600); g.fillStyle = CY(0.95 * a);
    g.fillText(sub.slice(0, n), cx, y + 14 * u);
    if (t > 8.5) {
      const wa = a * sstep(8.5, 9.0, t);
      g.font = font(20, HEAD, 300); g.fillStyle = AMB(wa);
      g.fillText('W E L C O M E   B A C K ,   S I R .', cx, y + 44 * u);
    }
  }

  function draw(t, s) {
    g.clearRect(0, 0, W, H);
    let a = s.hudAlpha;
    g.save();
    if (s.glitch > 0.01) {
      g.translate((Math.random() - 0.5) * 40 * s.glitch * u, 0);
      a *= 0.6 + Math.random() * 0.4;
    }
    if (a > 0.01) {
      corners(t, a);
      compass(t, a);
      tapes(t, a, s.power);
      bootLog(t, a);
      rightPanel(t, a, s.power);
      progress(t, a, s.boom);
      reactorCallout(t, a, s.reactorScreen);
      warning(t, a);
    }
    g.restore();
    title(t, s);
  }

  return { draw, resize };
}
