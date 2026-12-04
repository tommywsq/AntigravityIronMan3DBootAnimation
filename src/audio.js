// Procedural cinematic sound design (Web Audio API) – no audio files needed.
export function createAudio(muted, externalCtx = null) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if ((!AC && !externalCtx) || muted) return null;
  const ctx = externalCtx || new AC();

  const master = ctx.createGain();
  master.gain.value = 0.85;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 12;
  comp.ratio.value = 4;
  comp.attack.value = 0.004;
  comp.release.value = 0.25;
  master.connect(comp).connect(ctx.destination);

  // Synthetic reverb
  const verb = ctx.createConvolver();
  verb.buffer = (() => {
    const sec = 3.4, len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    return b;
  })();
  const verbGain = ctx.createGain();
  verbGain.gain.value = 0.55;
  verb.connect(verbGain).connect(master);

  const noiseBuf = (() => {
    const len = ctx.sampleRate * 3;
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  })();

  let base = 0;
  const T = (t) => base + t;

  function out(node, wet = 0.3) {
    node.connect(master);
    if (wet > 0) {
      const s = ctx.createGain();
      s.gain.value = wet;
      node.connect(s).connect(verb);
    }
  }
  function noise(t, dur) {
    const n = ctx.createBufferSource();
    n.buffer = noiseBuf;
    n.loop = true;
    n.start(T(t), Math.random() * 2);
    n.stop(T(t + dur));
    return n;
  }
  function osc(type, freq, t, dur) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, T(t));
    o.start(T(t));
    o.stop(T(t + dur));
    return o;
  }
  function gain(v = 0) {
    const g = ctx.createGain();
    g.gain.value = v;
    return g;
  }
  function perc(g, t, peak, decay, attack = 0.003) {
    g.gain.setValueAtTime(0.0001, T(t));
    g.gain.linearRampToValueAtTime(peak, T(t + attack));
    g.gain.exponentialRampToValueAtTime(0.0001, T(t + attack + decay));
  }

  const api = {
    ctx,
    begin(offset = 0.05) { base = ctx.currentTime + offset; },
    resume() { return ctx.state === 'suspended' ? ctx.resume() : Promise.resolve(); },

    blip(t, f = 1900, vol = 0.05) {
      const o = osc('square', f, t, 0.08);
      o.frequency.exponentialRampToValueAtTime(f * 1.5, T(t + 0.05));
      const g = gain();
      perc(g, t, vol, 0.06);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 5000;
      o.connect(lp).connect(g); out(g, 0.15);
    },

    clank(t, pitch = 1, vol = 0.5) {
      const n = noise(t, 0.4);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 2400 * pitch; bp.Q.value = 6;
      const g1 = gain(); perc(g1, t, vol * 0.7, 0.22);
      n.connect(bp).connect(g1); out(g1, 0.35);

      const o = osc('sine', 190 * pitch, t, 0.4);
      o.frequency.exponentialRampToValueAtTime(48 * pitch, T(t + 0.18));
      const g2 = gain(); perc(g2, t, vol * 0.9, 0.25);
      o.connect(g2); out(g2, 0.2);

      [1230, 1870, 2950].forEach((f, i) => {
        const r = osc('sine', f * pitch, t, 0.9);
        const g = gain(); perc(g, t, vol * 0.06 / (i + 1), 0.7);
        r.connect(g); out(g, 0.5);
      });
    },

    drone(t0, tSwell, tCut) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.Q.value = 6;
      lp.frequency.setValueAtTime(140, T(t0));
      lp.frequency.linearRampToValueAtTime(260, T(tSwell - 2));
      lp.frequency.exponentialRampToValueAtTime(1400, T(tCut));
      const g = gain();
      g.gain.setValueAtTime(0.0001, T(t0));
      g.gain.linearRampToValueAtTime(0.16, T(t0 + 1.6));
      g.gain.linearRampToValueAtTime(0.2, T(tSwell));
      g.gain.linearRampToValueAtTime(0.3, T(tCut - 0.05));
      g.gain.linearRampToValueAtTime(0.0001, T(tCut));
      [55, 55.7, 82.4].forEach((f) => osc('sawtooth', f, t0, tCut - t0 + 0.1).connect(lp));
      osc('sine', 27.5, t0, tCut - t0 + 0.1).connect(lp);
      lp.connect(g); out(g, 0.25);
    },

    whine(t0, t1) {
      const o = osc('sawtooth', 180, t0, t1 - t0 + 0.05);
      o.frequency.exponentialRampToValueAtTime(2600, T(t1));
      const o2 = osc('sine', 360, t0, t1 - t0 + 0.05);
      o2.frequency.exponentialRampToValueAtTime(5200, T(t1));
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.Q.value = 3;
      bp.frequency.setValueAtTime(400, T(t0));
      bp.frequency.exponentialRampToValueAtTime(4200, T(t1));
      const trem = gain(1);
      const lfo = osc('sine', 5, t0, t1 - t0 + 0.05);
      lfo.frequency.exponentialRampToValueAtTime(34, T(t1));
      const lfoAmt = gain(0.45);
      lfo.connect(lfoAmt).connect(trem.gain);
      const g = gain();
      g.gain.setValueAtTime(0.0001, T(t0));
      g.gain.exponentialRampToValueAtTime(0.11, T(t1 - 0.05));
      g.gain.linearRampToValueAtTime(0.0001, T(t1));
      o.connect(bp); o2.connect(bp); bp.connect(trem).connect(g); out(g, 0.3);
    },

    suck(t0, t1) {
      const n = noise(t0, t1 - t0 + 0.05);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.Q.value = 1.4;
      bp.frequency.setValueAtTime(250, T(t0));
      bp.frequency.exponentialRampToValueAtTime(7000, T(t1));
      const g = gain();
      g.gain.setValueAtTime(0.0001, T(t0));
      g.gain.exponentialRampToValueAtTime(0.4, T(t1 - 0.02));
      g.gain.linearRampToValueAtTime(0.0001, T(t1));
      n.connect(bp).connect(g); out(g, 0.2);
    },

    boom(t) {
      const o = osc('sine', 120, t, 2.6);
      o.frequency.exponentialRampToValueAtTime(26, T(t + 1.2));
      const g = gain(); perc(g, t, 1.0, 2.3, 0.005);
      o.connect(g); out(g, 0.35);

      const o2 = osc('triangle', 60, t, 1.5);
      o2.frequency.exponentialRampToValueAtTime(22, T(t + 1.0));
      const g2 = gain(); perc(g2, t, 0.6, 1.3, 0.005);
      o2.connect(g2); out(g2, 0.2);

      const n = noise(t, 2.5);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(6000, T(t));
      lp.frequency.exponentialRampToValueAtTime(140, T(t + 1.6));
      const g3 = gain(); perc(g3, t, 0.85, 1.9, 0.004);
      n.connect(lp).connect(g3); out(g3, 0.7);

      const n2 = noise(t, 0.3);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 2500;
      const g4 = gain(); perc(g4, t, 0.5, 0.14, 0.002);
      n2.connect(hp).connect(g4); out(g4, 0.5);
    },

    shimmer(t0, tRelease, tEnd) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(500, T(t0));
      lp.frequency.exponentialRampToValueAtTime(6000, T(t0 + 2.5));
      const g = gain();
      g.gain.setValueAtTime(0.0001, T(t0));
      g.gain.linearRampToValueAtTime(0.5, T(t0 + 1.6));
      g.gain.setValueAtTime(0.5, T(tRelease));
      g.gain.linearRampToValueAtTime(0.0001, T(tEnd));
      [110, 164.81, 220, 277.18, 329.63, 440, 554.37, 659.25, 880].forEach((f, i) => {
        [-4, 4].forEach((cents) => {
          const o = osc(i % 2 ? 'sine' : 'triangle', f, t0, tEnd - t0 + 0.1);
          o.detune.value = cents;
          const og = gain(0.028 / (1 + i * 0.15));
          o.connect(og).connect(lp);
        });
      });
      lp.connect(g); out(g, 0.8);
    },

    logoHit(t) {
      const o = osc('sine', 80, t, 1.2);
      o.frequency.exponentialRampToValueAtTime(38, T(t + 0.5));
      const g = gain(); perc(g, t, 0.7, 0.8, 0.004);
      o.connect(g); out(g, 0.3);
      [1318.5, 1975.5, 2637, 3951].forEach((f, i) => {
        const b = osc('sine', f, t, 3.5);
        const bg = gain(); perc(bg, t, 0.07 / (i + 1), 3.0, 0.002);
        b.connect(bg); out(bg, 0.8);
      });
    },

    whoosh(t, dur = 0.9) {
      const n = noise(t, dur + 0.1);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.Q.value = 1.2;
      bp.frequency.setValueAtTime(4500, T(t));
      bp.frequency.exponentialRampToValueAtTime(260, T(t + dur));
      const g = gain();
      g.gain.setValueAtTime(0.0001, T(t));
      g.gain.linearRampToValueAtTime(0.18, T(t + dur * 0.3));
      g.gain.linearRampToValueAtTime(0.0001, T(t + dur));
      n.connect(bp).connect(g); out(g, 0.4);
    },

    fadeOut(sec = 0.4) {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0.0001, now + sec);
    },
  };
  return api;
}
