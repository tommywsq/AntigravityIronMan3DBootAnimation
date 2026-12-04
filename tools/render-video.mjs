// Renders the 3D boot animation + synchronized procedural audio into:
//   1) video/Antigravity_IronMan_16x9_HD.mp4      (1920x1080, 30fps, stereo AAC)
//   2) video/Antigravity_IronMan_Douyin_9x16.mp4  (1080x1920, 30fps, Douyin vertical showcase)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT_DIR = path.join(ROOT, 'video');
fs.mkdirSync(OUT_DIR, { recursive: true });

const FPS = 30;
const DURATION = 10.8;
const TOTAL_FRAMES = Math.round(FPS * DURATION); // 324 frames
const W = 1280, H = 720;
const PORT = 19222;

const edgeCandidates = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
];
const BROWSER = edgeCandidates.find((p) => fs.existsSync(p));
if (!BROWSER) throw new Error('Edge/Chrome not found');

const profileDir = path.join(os.tmpdir(), 'agy-boot-video-prof');
fs.rmSync(profileDir, { recursive: true, force: true });

const browserProc = spawn(BROWSER, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profileDir}`,
  '--enable-webgl',
  '--ignore-gpu-blocklist',
  '--use-angle=d3d11',
  '--hide-scrollbars',
  '--force-device-scale-factor=1',
  `--window-size=${W},${H}`,
  'about:blank',
], { stdio: 'ignore' });

async function waitForTarget() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await res.json();
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Timed out waiting for CDP');
}

function connectCdp(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let id = 0;
    const pending = new Map();
    ws.addEventListener('open', () => {
      resolve({
        send(method, params = {}) {
          const mid = ++id;
          return new Promise((res, rej) => {
            pending.set(mid, { res, rej });
            ws.send(JSON.stringify({ id: mid, method, params }));
          });
        },
        close() { ws.close(); },
      });
    });
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      }
    });
    ws.addEventListener('error', reject);
  });
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => { err += d.toString(); });
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${err.slice(-600)}`))));
  });
}

const OVERLAY_JS = `(() => {
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 1920;
  const g = c.getContext('2d');
  const HEAD = '"Microsoft YaHei", "PingFang SC", Bahnschrift, sans-serif';
  const MONO = 'Bahnschrift, Consolas, sans-serif';

  // Subtle top/bottom vignette
  const tv = g.createLinearGradient(0, 0, 0, 560);
  tv.addColorStop(0, 'rgba(1,3,8,0.88)'); tv.addColorStop(1, 'rgba(1,3,8,0)');
  g.fillStyle = tv; g.fillRect(0, 0, 1080, 560);
  const bv = g.createLinearGradient(0, 1260, 0, 1920);
  bv.addColorStop(0, 'rgba(1,3,8,0)'); bv.addColorStop(0.55, 'rgba(1,3,8,0.85)'); bv.addColorStop(1, 'rgba(1,3,8,0.96)');
  g.fillStyle = bv; g.fillRect(0, 1260, 1080, 660);

  // Top badge
  g.save();
  g.font = '700 26px ' + MONO;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(120,236,255,0.85)';
  g.fillText('STARK INDUSTRIES  //  ANTIGRAVITY', 540, 275);

  // Accent line
  const lg1 = g.createLinearGradient(220, 0, 860, 0);
  lg1.addColorStop(0, 'rgba(70,230,255,0)');
  lg1.addColorStop(0.5, 'rgba(120,240,255,0.95)');
  lg1.addColorStop(1, 'rgba(70,230,255,0)');
  g.fillStyle = lg1; g.fillRect(220, 305, 640, 2);

  // Main headline (Douyin hook)
  g.font = '900 54px ' + HEAD;
  g.fillStyle = '#e8f9ff';
  g.shadowColor = 'rgba(70,220,255,0.6)'; g.shadowBlur = 16;
  g.fillText('给 Antigravity 做了个', 540, 378);

  const goldGrd = g.createLinearGradient(0, 415, 0, 505);
  goldGrd.addColorStop(0, '#fff7e0');
  goldGrd.addColorStop(0.5, '#ffd06b');
  goldGrd.addColorStop(1, '#ff5930');
  g.font = '900 76px ' + HEAD;
  g.fillStyle = goldGrd;
  g.shadowColor = 'rgba(255,140,40,0.65)'; g.shadowBlur = 24;
  g.fillText('钢铁侠 3D 开机动画', 540, 466);

  g.shadowBlur = 0;
  g.font = '600 28px ' + HEAD;
  g.fillStyle = 'rgba(165,240,255,0.88)';
  g.fillText('打开软件自动全屏播放 · 播完无缝进入界面', 540, 542);
  g.restore();

  // Viewport frame around 1080x608 video at y=636..1244
  const vy = 636, vh = 608;
  g.save();
  const bar = g.createLinearGradient(0, 0, 1080, 0);
  bar.addColorStop(0, 'rgba(70,230,255,0.15)');
  bar.addColorStop(0.2, 'rgba(120,245,255,0.95)');
  bar.addColorStop(0.5, 'rgba(255,200,90,0.95)');
  bar.addColorStop(0.8, 'rgba(120,245,255,0.95)');
  bar.addColorStop(1, 'rgba(70,230,255,0.15)');
  g.shadowColor = 'rgba(80,230,255,0.85)'; g.shadowBlur = 14;
  g.fillStyle = bar;
  g.fillRect(0, vy - 3, 1080, 3);
  g.fillRect(0, vy + vh, 1080, 3);
  g.restore();

  // Bottom feature pills (safely above Douyin caption area y=1520+)
  const tags = ['Three.js 实时 3D', '纯代码电影音效', '双屏无缝预加载'];
  const pw = 290, ph = 52, gap = 26;
  const x0 = (1080 - (pw * 3 + gap * 2)) / 2, py = 1308;
  g.save();
  g.font = '700 26px ' + HEAD; g.textAlign = 'center'; g.textBaseline = 'middle';
  tags.forEach((txt, i) => {
    const x = x0 + i * (pw + gap);
    g.fillStyle = 'rgba(10,36,56,0.72)';
    g.strokeStyle = 'rgba(100,232,255,0.75)';
    g.lineWidth = 2;
    g.beginPath(); g.roundRect(x, py, pw, ph, 10); g.fill(); g.stroke();
    g.fillStyle = '#dffaff';
    g.fillText(txt, x + pw / 2, py + ph / 2 + 1);
  });

  // Bottom CTA
  g.font = '700 32px ' + HEAD;
  g.fillStyle = '#ffcf6e';
  g.shadowColor = 'rgba(255,170,50,0.5)'; g.shadowBlur = 12;
  g.fillText('完整源码已开源 GitHub · 评论区 / 主页自取', 540, 1420);
  g.restore();

  return c.toDataURL('image/png').split(',')[1];
})()`;

try {
  const wsUrl = await waitForTarget();
  const cdp = await connectCdp(wsUrl);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });

  const url = pathToFileURL(path.join(ROOT, 'index.html')).href + '?capture=1';
  await cdp.send('Page.navigate', { url });

  // Wait for window.__renderAt
  for (let i = 0; i < 60; i++) {
    const r = await cdp.send('Runtime.evaluate', { expression: 'typeof window.__renderAt === "function"', returnByValue: true });
    if (r.result?.value) break;
    await new Promise((res) => setTimeout(res, 150));
  }

  // 1) Render exact synchronized 48kHz stereo soundtrack
  console.log('Rendering procedural stereo audio...');
  const wavRes = await cdp.send('Runtime.evaluate', {
    expression: `window.__renderAudioWav(${DURATION}, 48000)`,
    awaitPromise: true,
    returnByValue: true,
  });
  const wavPath = path.join(OUT_DIR, 'audio.wav');
  fs.writeFileSync(wavPath, Buffer.from(wavRes.result.value, 'base64'));
  console.log(`Audio rendered -> ${wavPath}`);

  // 2) Generate crisp 1080x1920 Douyin graphic overlay PNG
  const ovRes = await cdp.send('Runtime.evaluate', { expression: OVERLAY_JS, returnByValue: true });
  const overlayPath = path.join(OUT_DIR, 'douyin_overlay.png');
  fs.writeFileSync(overlayPath, Buffer.from(ovRes.result.value, 'base64'));

  // 3) Stream 324 frames directly into ffmpeg to build 1920x1080 HD MP4
  const hdOut = path.join(OUT_DIR, 'Antigravity_IronMan_16x9_HD.mp4');
  const ff = spawn('ffmpeg', [
    '-y',
    '-f', 'image2pipe', '-vcodec', 'mjpeg', '-r', String(FPS), '-i', '-',
    '-i', wavPath,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
    '-movflags', '+faststart', '-shortest',
    hdOut,
  ], { stdio: ['pipe', 'ignore', 'pipe'] });
  let ffErr = '';
  ff.stderr.on('data', (d) => { ffErr += d.toString(); });
  const ffDone = new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error(ffErr.slice(-500))))));

  const tStart = Date.now();
  for (let i = 0; i < TOTAL_FRAMES; i++) {
    const t = Math.min(i / FPS, 10.7);
    await cdp.send('Runtime.evaluate', { expression: `window.__renderAt(${t.toFixed(4)})` });
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94 });
    const buf = Buffer.from(shot.data, 'base64');
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % 30 === 0 || i === TOTAL_FRAMES - 1) {
      const sec = ((Date.now() - tStart) / 1000).toFixed(1);
      console.log(`Frame ${i + 1}/${TOTAL_FRAMES} (t=${t.toFixed(2)}s) elapsed=${sec}s`);
    }
  }
  ff.stdin.end();
  await ffDone;
  console.log(`16:9 HD video done -> ${hdOut}`);

  // 4) Compose 1080x1920 Douyin vertical showcase video
  const dyOut = path.join(OUT_DIR, 'Antigravity_IronMan_Douyin_9x16.mp4');
  await runFfmpeg([
    '-y',
    '-i', hdOut,
    '-i', overlayPath,
    '-filter_complex',
    '[0:v]split=2[bg][fg];' +
    '[bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,gblur=sigma=32,eq=brightness=-0.22:saturation=1.25[bgb];' +
    '[fg]scale=1080:608:flags=lanczos[fgs];' +
    '[bgb][fgs]overlay=0:636[comp];' +
    '[comp][1:v]overlay=0:0[v]',
    '-map', '[v]', '-map', '0:a',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
    '-c:a', 'copy',
    '-movflags', '+faststart',
    dyOut,
  ]);
  console.log(`9:16 Douyin video done -> ${dyOut}`);

  // Clean up intermediate wav & overlay png
  fs.rmSync(wavPath, { force: true });
  fs.rmSync(overlayPath, { force: true });

  cdp.close();
} finally {
  browserProc.kill();
  setTimeout(() => fs.rmSync(profileDir, { recursive: true, force: true }), 500);
}
