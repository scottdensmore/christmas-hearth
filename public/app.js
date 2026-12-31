'use strict';

(() => {
  // Exact normalized geometry extracted from hearth.webp transparent cutouts (1344 x 756)
  const SCENE = {
    width: 1344,
    height: 756,
    firebox: { x: 0.2284, y: 0.5384, w: 0.2158, h: 0.336 },
    window: { x: 0.7195, y: 0.2077, w: 0.192, h: 0.5278 },
    // Painted candle flames & cocoa mug coordinates for subtle living accents
    candles: [
      { x: 0.198, y: 0.165, r: 0.045 },
      { x: 0.232, y: 0.215, r: 0.038 },
      { x: 0.491, y: 0.212, r: 0.042 },
    ],
    mug: { x: 0.448, y: 0.258 },
  };

  const PRESETS = [
    { g: 1.0, label: 'Classic Hearth' },
    { g: 0.16, label: 'Lunar Embers' },
    { g: 0.0, label: 'Ember Orbit' },
    { g: -0.3, label: 'Rising Snow' },
  ];

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = reducedMotionQuery.matches;
  reducedMotionQuery.addEventListener?.('change', (e) => {
    reducedMotion = e.matches;
  });

  const canvas = document.getElementById('hearth-canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const controlsShell = document.getElementById('controls-shell');
  const controlsDock = document.getElementById('controls-dock');
  const nudgeHint = document.getElementById('nudge-hint');
  const gravitySlider = document.getElementById('gravity-slider');
  const gravityReadout = document.getElementById('gravity-readout');
  const gravityLabel = document.getElementById('gravity-label');
  const dialArcFill = document.getElementById('dial-arc-fill');
  const dialNeedle = document.getElementById('dial-needle');
  const presetBtns = Array.from(document.querySelectorAll('.preset-btn'));
  const btnAudio = document.getElementById('btn-audio');
  const audioCaption = document.getElementById('audio-caption');
  const btnFullscreen = document.getElementById('btn-fullscreen');

  // --- Asset Loading ---
  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  const assets = {
    hearth: null,
    windowSky: null,
    logs: [],
    ready: false,
  };

  Promise.all([
    loadImage('/assets/hearth.webp'),
    loadImage('/assets/window-sky.webp'),
    loadImage('/assets/log-oak.webp'),
    loadImage('/assets/log-birch.webp'),
    loadImage('/assets/log-pine.webp'),
  ]).then(([hearth, windowSky, oak, birch, pine]) => {
    assets.hearth = hearth;
    assets.windowSky = windowSky;
    assets.logs = [oak, birch, pine].filter(Boolean);
    assets.ready = true;
  });

  // --- Synthesized Web Audio Hearth Engine (zero audio files) ---
  class HearthAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.rumbleGain = null;
      this.rumbleFilter = null;
      this.crackleBedGain = null;
      this.orbitHumGain = null;
      this.orbitOsc1 = null;
      this.orbitOsc2 = null;
      this.windGain = null;
      this.windFilter = null;
      this.noiseBuffer = null;
      this.active = false;
      this.userMuted = false;
      this.nextPopAt = 0;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.0001;
      this.master.connect(this.ctx.destination);

      // Build 3-second warm white/pink noise buffer
      const sr = this.ctx.sampleRate;
      const len = sr * 3;
      this.noiseBuffer = this.ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const data = this.noiseBuffer.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
          b6 = white * 0.115926;
        }
      }

      // 1. Deep Hearth Rumble (warm chimney draft + flame roar)
      const rumbleSrc = this.ctx.createBufferSource();
      rumbleSrc.buffer = this.noiseBuffer;
      rumbleSrc.loop = true;

      this.rumbleFilter = this.ctx.createBiquadFilter();
      this.rumbleFilter.type = 'lowpass';
      this.rumbleFilter.frequency.value = 145;
      this.rumbleFilter.Q.value = 1.1;

      const subBoost = this.ctx.createBiquadFilter();
      subBoost.type = 'lowshelf';
      subBoost.frequency.value = 95;
      subBoost.gain.value = 7;

      this.rumbleGain = this.ctx.createGain();
      this.rumbleGain.gain.value = 0.82;

      rumbleSrc.connect(this.rumbleFilter);
      this.rumbleFilter.connect(subBoost);
      subBoost.connect(this.rumbleGain);
      this.rumbleGain.connect(this.master);
      rumbleSrc.start();

      // 2. Soft Sizzling Crackle Bed (gentle ember hiss)
      const hissSrc = this.ctx.createBufferSource();
      hissSrc.buffer = this.noiseBuffer;
      hissSrc.loop = true;
      hissSrc.playbackRate.value = 1.17;

      const hissFilter = this.ctx.createBiquadFilter();
      hissFilter.type = 'bandpass';
      hissFilter.frequency.value = 2600;
      hissFilter.Q.value = 0.9;

      this.crackleBedGain = this.ctx.createGain();
      this.crackleBedGain.gain.value = 0.085;

      hissSrc.connect(hissFilter);
      hissFilter.connect(this.crackleBedGain);
      this.crackleBedGain.connect(this.master);
      hissSrc.start();

      // 3. Subtle Zero-G Warm Harmonic Ember Resonance (audible near 0.0g)
      this.orbitHumGain = this.ctx.createGain();
      this.orbitHumGain.gain.value = 0.0001;

      const orbitFilter = this.ctx.createBiquadFilter();
      orbitFilter.type = 'lowpass';
      orbitFilter.frequency.value = 520;

      this.orbitOsc1 = this.ctx.createOscillator();
      this.orbitOsc1.type = 'sine';
      this.orbitOsc1.frequency.value = 146.83; // D3

      this.orbitOsc2 = this.ctx.createOscillator();
      this.orbitOsc2.type = 'triangle';
      this.orbitOsc2.frequency.value = 220.0; // A3

      this.orbitOsc1.connect(orbitFilter);
      this.orbitOsc2.connect(orbitFilter);
      orbitFilter.connect(this.orbitHumGain);
      this.orbitHumGain.connect(this.master);
      this.orbitOsc1.start();
      this.orbitOsc2.start();

      // 4. Subtle Winter Window Breeze (rises softly in negative gravity)
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = this.noiseBuffer;
      windSrc.loop = true;
      windSrc.playbackRate.value = 0.85;

      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 620;
      this.windFilter.Q.value = 3.5;

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.015;

      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.master);
      windSrc.start();

      this.nextPopAt = this.ctx.currentTime + 0.15;
    }

    async setEnabled(enabled, explicitUser = true) {
      if (explicitUser) this.userMuted = !enabled;
      if (enabled) {
        this.init();
        if (!this.ctx) return false;
        if (this.ctx.state === 'suspended') {
          await this.ctx.resume();
        }
        this.active = true;
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setTargetAtTime(0.85, now, 0.22);
      } else {
        this.active = false;
        if (this.ctx && this.master) {
          const now = this.ctx.currentTime;
          this.master.gain.cancelScheduledValues(now);
          this.master.gain.setTargetAtTime(0.0001, now, 0.12);
        }
      }
      return this.active;
    }

    triggerCrackle(strength = 1.0, pan = (Math.random() - 0.5) * 0.55) {
      if (!this.active || !this.ctx || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const offset = Math.random() * 2.4;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1700 + Math.random() * 4400;
      bp.Q.value = 1.4 + Math.random() * 2.4;

      const env = this.ctx.createGain();
      const peak = (0.14 + Math.random() * 0.28) * strength;
      const dur = 0.012 + Math.random() * 0.028;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.002);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      src.connect(bp);
      bp.connect(env);
      if (panner) {
        panner.pan.value = Math.max(-0.8, Math.min(0.8, pan));
        env.connect(panner);
        panner.connect(this.master);
      } else {
        env.connect(this.master);
      }

      src.start(now, offset, dur + 0.02);
    }

    triggerWoodPop(intensity = 1.0) {
      if (!this.active || !this.ctx) return;
      const now = this.ctx.currentTime;

      // Crisp woody resonant snap
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const baseFreq = 180 + Math.random() * 210;
      osc.frequency.setValueAtTime(baseFreq * 1.45, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.48, now + 0.048);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.22 * intensity, now + 0.003);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

      osc.connect(env);
      env.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.065);

      // Paired spark crackle
      this.triggerCrackle(1.15 * intensity);
    }

    triggerNudge(pan = 0) {
      if (!this.active || !this.ctx) return;
      const now = this.ctx.currentTime;

      // Warm hollow log knock
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(135 + Math.random() * 35, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.11);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.32, now + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);

      osc.connect(env);
      env.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.14);

      // Spark cascade
      for (let i = 0; i < 4; i++) {
        setTimeout(() => {
          this.triggerCrackle(0.85 + Math.random() * 0.55, pan + (Math.random() - 0.5) * 0.35);
        }, i * 32 + Math.random() * 25);
      }
    }

    update(gravity, fireEnergy, timeSec) {
      if (!this.active || !this.ctx) return;
      const now = this.ctx.currentTime;

      // Modulate rumble filter with flickering fire energy
      const targetFreq = 115 + fireEnergy * 78 + Math.sin(timeSec * 1.7) * 16;
      this.rumbleFilter.frequency.setTargetAtTime(targetFreq, now, 0.15);
      this.rumbleGain.gain.setTargetAtTime(0.66 + fireEnergy * 0.32, now, 0.18);

      // Zero-g harmonic warmth swells gracefully near 0.0g
      const zeroGProximity = Math.max(0, 1 - Math.abs(gravity) / 0.24);
      this.orbitHumGain.gain.setTargetAtTime(0.0001 + zeroGProximity * 0.055, now, 0.35);

      // Airy frosty breeze swells gently when snow rises (< 0g)
      const invProximity = Math.max(0, -gravity / 0.3);
      this.windGain.gain.setTargetAtTime(0.012 + invProximity * 0.085, now, 0.3);
      this.windFilter.frequency.setTargetAtTime(520 + invProximity * 440 + Math.sin(timeSec * 0.6) * 80, now, 0.25);

      // Schedule natural stochastic crackles and wood pops
      if (now >= this.nextPopAt) {
        const roll = Math.random();
        if (roll < 0.22) {
          this.triggerWoodPop(0.65 + Math.random() * 0.6);
        } else {
          this.triggerCrackle(0.55 + Math.random() * 0.85);
          if (Math.random() < 0.35) {
            setTimeout(() => this.triggerCrackle(0.5 + Math.random() * 0.5), 35 + Math.random() * 65);
          }
        }
        // Slightly calmer cadence in low/zero gravity
        const pace = 0.22 + (1 - Math.max(0, gravity)) * 0.25;
        this.nextPopAt = now + pace + Math.random() * 0.72;
      }
    }
  }

  const audio = new HearthAudio();

  // --- Simulation State ---
  const state = {
    gravity: 1.0,
    targetGravity: 1.0,
    fireFlare: 0,
    fireEnergy: 0.7,
    time: 0,
    pointerInFirebox: false,
    view: {
      w: window.innerWidth,
      h: window.innerHeight,
      dpr: Math.min(window.devicePixelRatio || 1, 2),
      scale: 1,
      ox: 0,
      oy: 0,
    },
  };

  // Firebox normalized local coordinates (0..1 inside firebox box)
  const logs = [
    {
      spriteIndex: 0, // oak bottom-left
      homeX: 0.38, homeY: 0.83, homeAngle: -0.09,
      x: 0.38, y: 0.83, vx: 0, vy: 0, angle: -0.09, va: 0,
      widthRatio: 0.54,
      orbitRadiusX: 0.28, orbitRadiusY: 0.21, orbitPhase: 0.1, orbitSpeed: 0.52,
      glow: 0.7,
    },
    {
      spriteIndex: 2, // glowing charred pine center-right
      homeX: 0.63, homeY: 0.81, homeAngle: 0.13,
      x: 0.63, y: 0.81, vx: 0, vy: 0, angle: 0.13, va: 0,
      widthRatio: 0.50,
      orbitRadiusX: 0.31, orbitRadiusY: 0.24, orbitPhase: 2.25, orbitSpeed: -0.44,
      glow: 0.95,
    },
    {
      spriteIndex: 1, // birch leaning top
      homeX: 0.50, homeY: 0.71, homeAngle: -0.17,
      x: 0.50, y: 0.71, vx: 0, vy: 0, angle: -0.17, va: 0,
      widthRatio: 0.49,
      orbitRadiusX: 0.24, orbitRadiusY: 0.26, orbitPhase: 4.35, orbitSpeed: 0.62,
      glow: 0.65,
    },
    {
      spriteIndex: 2, // smaller back glowing ember billet
      homeX: 0.49, homeY: 0.88, homeAngle: 0.04,
      x: 0.49, y: 0.88, vx: 0, vy: 0, angle: 0.04, va: 0,
      widthRatio: 0.38,
      orbitRadiusX: 0.18, orbitRadiusY: 0.15, orbitPhase: 1.15, orbitSpeed: -0.74,
      glow: 1.0,
    },
  ];

  // --- Pre-baked Organic Flame & Smoke Sprites (turbulent feathered silhouettes, zero hard edges) ---
  function createOrganicSprite(w, h, colorStops, seedOffset = 0, isSmoke = false) {
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d');
    const img = octx.createImageData(w, h);
    const data = img.data;

    const cx = w * 0.5;
    const cy = isSmoke ? h * 0.5 : h * 0.62;
    const rx = w * 0.44;
    const ry = isSmoke ? h * 0.44 : h * 0.56;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // Taper width gently toward top for flame teardrop shape
        const ny = (y - cy) / ry;
        const taper = isSmoke ? 1.0 : ny < 0 ? Math.max(0.28, 1.0 + ny * 0.62) : 1.0 - ny * 0.18;
        const nx = (x - cx) / (rx * taper);
        const dist = Math.hypot(nx, ny);

        // Layered organic noise perturbation for realistic wispy fire edges
        const ang = Math.atan2(ny, nx);
        const n1 = Math.sin(ang * 3.0 + dist * 4.5 + seedOffset) * 0.11;
        const n2 = Math.cos(ang * 5.0 - dist * 7.2 + seedOffset * 1.9) * 0.065;
        const n3 = Math.sin(nx * 5.2 + ny * 6.4 + seedOffset * 2.7) * 0.055;
        const d = dist + (n1 + n2 + n3) * Math.min(1, dist * 1.25);

        if (d >= 1.0) continue;

        // Smooth cubic falloff to guaranteed 0 alpha before canvas edge
        const falloff = Math.pow(1.0 - d, isSmoke ? 1.9 : 1.65);
        const t = Math.max(0, Math.min(1, d));

        // Interpolate colorStops: [{ stop, r, g, b, a }]
        let c0 = colorStops[0];
        let c1 = colorStops[colorStops.length - 1];
        for (let k = 0; k < colorStops.length - 1; k++) {
          if (t >= colorStops[k].stop && t <= colorStops[k + 1].stop) {
            c0 = colorStops[k];
            c1 = colorStops[k + 1];
            break;
          }
        }
        const span = Math.max(0.0001, c1.stop - c0.stop);
        const f = Math.max(0, Math.min(1, (t - c0.stop) / span));

        const r = c0.r + (c1.r - c0.r) * f;
        const g = c0.g + (c1.g - c0.g) * f;
        const b = c0.b + (c1.b - c0.b) * f;
        const a = (c0.a + (c1.a - c0.a) * f) * falloff;

        const idx = (y * w + x) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = Math.max(0, Math.min(255, Math.round(a * 255)));
      }
    }

    octx.putImageData(img, 0, 0);
    return off;
  }

  const fireSprites = {
    core: createOrganicSprite(72, 96, [
      { stop: 0.0, r: 255, g: 252, b: 230, a: 0.95 },
      { stop: 0.35, r: 255, g: 224, b: 120, a: 0.80 },
      { stop: 0.72, r: 255, g: 148, b: 32, a: 0.35 },
      { stop: 1.0, r: 220, g: 64, b: 8, a: 0.0 },
    ], 0.4),
    gold: createOrganicSprite(72, 96, [
      { stop: 0.0, r: 255, g: 216, b: 92, a: 0.88 },
      { stop: 0.40, r: 255, g: 140, b: 24, a: 0.72 },
      { stop: 0.76, r: 224, g: 58, b: 10, a: 0.28 },
      { stop: 1.0, r: 150, g: 22, b: 4, a: 0.0 },
    ], 1.7),
    orange: createOrganicSprite(72, 96, [
      { stop: 0.0, r: 255, g: 134, b: 24, a: 0.82 },
      { stop: 0.45, r: 226, g: 62, b: 10, a: 0.60 },
      { stop: 0.80, r: 158, g: 24, b: 5, a: 0.22 },
      { stop: 1.0, r: 90, g: 10, b: 2, a: 0.0 },
    ], 3.1),
    crimson: createOrganicSprite(72, 96, [
      { stop: 0.0, r: 210, g: 52, b: 10, a: 0.65 },
      { stop: 0.50, r: 140, g: 22, b: 6, a: 0.38 },
      { stop: 0.85, r: 72, g: 10, b: 4, a: 0.12 },
      { stop: 1.0, r: 40, g: 6, b: 4, a: 0.0 },
    ], 4.6),
    smoke: createOrganicSprite(72, 72, [
      { stop: 0.0, r: 28, g: 18, b: 14, a: 0.42 },
      { stop: 0.55, r: 22, g: 14, b: 11, a: 0.22 },
      { stop: 1.0, r: 16, g: 10, b: 8, a: 0.0 },
    ], 2.2, true),
  };

  // Particles
  const flameParcels = [];
  const smokeParcels = [];
  const coals = [];
  const embers = [];
  const fgSparks = [];
  const snow = [];
  const steam = [];
  const stars = [];

  const FLAME_COUNT = 190;
  const SMOKE_COUNT = 26;

  function createFlameParcel(randomAge = false, forcePos = null) {
    // Spawn directly along one of the live logs or between the hot coals
    const useLog = !forcePos && Math.random() < 0.78;
    let sx, sy;
    if (forcePos) {
      sx = forcePos.x + (Math.random() - 0.5) * 0.12;
      sy = forcePos.y + (Math.random() - 0.5) * 0.08;
    } else if (useLog) {
      const log = logs[Math.floor(Math.random() * logs.length)];
      const along = (Math.random() - 0.5) * log.widthRatio * 0.76;
      const ca = Math.cos(log.angle);
      const sa = Math.sin(log.angle);
      sx = log.x + along * ca + (Math.random() - 0.5) * 0.04;
      sy = log.y + along * sa + (Math.random() - 0.5) * 0.045;
    } else {
      sx = 0.28 + Math.random() * 0.44;
      sy = 0.80 + Math.random() * 0.12;
    }

    const life = randomAge ? Math.random() : 1.0;
    const isFront = Math.random() < 0.38;
    const baseSize = isFront
      ? 0.055 + Math.random() * 0.065
      : 0.085 + Math.random() * 0.105;

    return {
      x: Math.max(0.14, Math.min(0.86, sx)),
      y: Math.max(0.16, Math.min(0.94, sy)),
      vx: (Math.random() - 0.5) * 0.14,
      vy: -(0.18 + Math.random() * 0.32),
      life,
      decay: (isFront ? 1.15 : 0.88) + Math.random() * 0.75,
      size: baseSize,
      seed: Math.random() * Math.PI * 2,
      layer: isFront ? 'front' : 'back',
      hotness: 0.78 + Math.random() * 0.26,
      orbitAngle: Math.random() * Math.PI * 2,
      orbitRadius: 0.05 + Math.random() * 0.22,
      orbitSpeed: (Math.random() < 0.5 ? 1 : -1) * (1.2 + Math.random() * 1.9),
    };
  }

  function createSmokeParcel(randomAge = false) {
    return {
      x: 0.28 + Math.random() * 0.44,
      y: randomAge ? 0.05 + Math.random() * 0.55 : 0.42 + Math.random() * 0.18,
      vx: (Math.random() - 0.5) * 0.06,
      vy: -(0.10 + Math.random() * 0.14),
      life: randomAge ? Math.random() : 1.0,
      decay: 0.35 + Math.random() * 0.25,
      size: 0.14 + Math.random() * 0.14,
      seed: Math.random() * Math.PI * 2,
    };
  }

  function initParticles() {
    flameParcels.length = 0;
    for (let i = 0; i < FLAME_COUNT; i++) {
      flameParcels.push(createFlameParcel(true));
    }

    smokeParcels.length = 0;
    for (let i = 0; i < SMOKE_COUNT; i++) {
      smokeParcels.push(createSmokeParcel(true));
    }

    coals.length = 0;
    for (let i = 0; i < 34; i++) {
      const spread = (i / 33) - 0.5;
      coals.push({
        x: 0.50 + spread * 0.58 + (Math.random() - 0.5) * 0.06,
        y: 0.85 + Math.random() * 0.11 - (1 - Math.abs(spread) * 2) * 0.03,
        rx: 0.022 + Math.random() * 0.036,
        ry: 0.011 + Math.random() * 0.018,
        phase: Math.random() * Math.PI * 2,
        speed: 1.4 + Math.random() * 2.8,
        bright: 0.55 + Math.random() * 0.45,
      });
    }

    embers.length = 0;
    for (let i = 0; i < 95; i++) {
      embers.push(createEmber(true));
    }

    snow.length = 0;
    for (let i = 0; i < 120; i++) {
      snow.push({
        x: Math.random(),
        y: Math.random(),
        depth: 0.35 + Math.random() * 0.95,
        size: 1.2 + Math.random() * 3.1,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.6 + Math.random() * 1.4,
        vx: 0,
        vy: 0,
      });
    }

    stars.length = 0;
    for (let i = 0; i < 28; i++) {
      stars.push({
        x: 0.06 + Math.random() * 0.88,
        y: 0.04 + Math.random() * 0.42,
        r: 0.7 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        speed: 1.2 + Math.random() * 2.4,
      });
    }

    steam.length = 0;
    for (let i = 0; i < 8; i++) {
      steam.push({
        x: 0,
        y: i / 8,
        phase: Math.random() * Math.PI * 2,
        size: 4 + Math.random() * 5,
      });
    }
  }

  function createEmber(randomLife = false) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 0.12 + Math.random() * 0.32;
    return {
      x: 0.18 + Math.random() * 0.64,
      y: randomLife ? Math.random() : 0.78 + Math.random() * 0.16,
      vx: (Math.random() - 0.5) * 0.18,
      vy: -(0.18 + Math.random() * 0.42),
      life: randomLife ? Math.random() : 1.0,
      decay: 0.22 + Math.random() * 0.36,
      size: 1.1 + Math.random() * 2.4,
      orbitAngle: angle,
      orbitRadius: radius,
      orbitSpeed: (Math.random() < 0.5 ? 1 : -1) * (0.9 + Math.random() * 1.7),
      hue: 22 + Math.random() * 26,
    };
  }

  function spawnNudgeSparks(normX, normY) {
    const count = reducedMotion ? 10 : 34;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.28 + Math.random() * 0.95;
      embers.push({
        x: normX + (Math.random() - 0.5) * 0.06,
        y: normY + (Math.random() - 0.5) * 0.06,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.25,
        life: 0.9 + Math.random() * 0.5,
        decay: 0.55 + Math.random() * 0.45,
        size: 1.4 + Math.random() * 2.6,
        orbitAngle: ang,
        orbitRadius: 0.14 + Math.random() * 0.28,
        orbitSpeed: (Math.random() < 0.5 ? 1 : -1) * (1.8 + Math.random() * 2.1),
        hue: 32 + Math.random() * 22,
      });
    }

    // Also burst a lively flare of turbulent flame parcels from the poke point
    const flareCount = reducedMotion ? 8 : 26;
    for (let i = 0; i < flareCount; i++) {
      const p = createFlameParcel(false, { x: normX, y: normY });
      p.vx += (Math.random() - 0.5) * 0.55;
      p.vy += (state.gravity < -0.05 ? 0.35 : -0.45) - Math.random() * 0.25;
      p.hotness = 1.05;
      p.size *= 1.18;
      flameParcels.push(p);
    }

    // Add a few stray sparks that escape gently across the stone hearth foreground
    const fgCount = reducedMotion ? 3 : 9;
    const fb = SCENE.firebox;
    const sx = fb.x + normX * fb.w;
    const sy = fb.y + normY * fb.h;
    for (let i = 0; i < fgCount; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 2.1;
      const spd = 0.04 + Math.random() * 0.11;
      fgSparks.push({
        x: sx,
        y: sy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 1.0,
        decay: 0.65 + Math.random() * 0.5,
        size: 1.6 + Math.random() * 2.2,
      });
    }
  }

  initParticles();

  // --- Layout & Coordinate Transforms ---
  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);

    const scale = Math.max(w / SCENE.width, h / SCENE.height);
    const drawW = SCENE.width * scale;
    const drawH = SCENE.height * scale;

    // On portrait/narrow screens, bias framing toward the hearth while keeping the snowy window visible
    const aspect = w / h;
    const focusX = aspect < 1.15 ? 0.43 : 0.5;
    const ox = Math.min(0, Math.max(w - drawW, w * 0.5 - drawW * focusX));
    const oy = (h - drawH) * 0.5;

    state.view = { w, h, dpr, scale, ox, oy };
  }

  window.addEventListener('resize', resize);
  resize();

  function sceneToScreen(nx, ny) {
    const { scale, ox, oy } = state.view;
    return {
      x: ox + nx * SCENE.width * scale,
      y: oy + ny * SCENE.height * scale,
    };
  }

  function screenToScene(px, py) {
    const { scale, ox, oy } = state.view;
    return {
      x: (px - ox) / (SCENE.width * scale),
      y: (py - oy) / (SCENE.height * scale),
    };
  }

  function isInsideFirebox(scenePt) {
    const fb = SCENE.firebox;
    const nx = (scenePt.x - fb.x) / fb.w;
    const ny = (scenePt.y - fb.y) / fb.h;
    if (nx < 0.02 || nx > 0.98 || ny < 0.03 || ny > 0.98) return false;
    // Soft arch test on top third
    if (ny < 0.32) {
      const dx = (nx - 0.5) / 0.48;
      const dy = (0.32 - ny) / 0.32;
      return dx * dx + dy * dy <= 1.05;
    }
    return true;
  }

  function isInsideWindow(scenePt) {
    const win = SCENE.window;
    return (
      scenePt.x >= win.x &&
      scenePt.x <= win.x + win.w &&
      scenePt.y >= win.y &&
      scenePt.y <= win.y + win.h
    );
  }

  // --- Controls & Gravity UI ---
  const ARC_LENGTH = 54;
  if (dialArcFill) {
    dialArcFill.style.strokeDasharray = `${ARC_LENGTH}`;
  }

  function describeGravity(g) {
    if (g >= 0.62) return 'Classic Hearth';
    if (g >= 0.07) return 'Lunar Embers';
    if (g >= -0.09) return 'Ember Orbit';
    return 'Rising Snow';
  }

  function updateDialUI(g) {
    const clamped = Math.max(-0.3, Math.min(1.0, g));
    const t = (clamped - -0.3) / 1.3; // 0 at -0.3g, 1 at 1.0g
    const sign = clamped > -0.005 && clamped < 0.005 ? '' : clamped < 0 ? '-' : '';
    const formatted = `${sign}${Math.abs(clamped).toFixed(2)}g`;
    const modeLabel = describeGravity(clamped);

    gravityReadout.textContent = formatted;
    gravityLabel.textContent = modeLabel;
    gravitySlider.value = clamped.toFixed(2);
    gravitySlider.setAttribute('aria-valuenow', clamped.toFixed(2));
    gravitySlider.setAttribute('aria-valuetext', `${formatted} ${modeLabel}`);

    // Update arc & needle
    if (dialArcFill && dialNeedle) {
      const offset = ARC_LENGTH * (1 - t);
      dialArcFill.style.strokeDashoffset = `${offset.toFixed(1)}`;
      dialArcFill.style.stroke = clamped < -0.05 ? '#9bd0ff' : clamped < 0.08 ? '#ffe29a' : '#ff9c42';
      const theta = Math.PI * (1 - t);
      const cx = 22 + Math.cos(theta) * 17;
      const cy = 22 - Math.sin(theta) * 17;
      dialNeedle.setAttribute('cx', cx.toFixed(1));
      dialNeedle.setAttribute('cy', cy.toFixed(1));
    }

    // Highlight closest matching preset
    presetBtns.forEach((btn) => {
      const pg = Number(btn.dataset.gravity);
      btn.classList.toggle('is-active', Math.abs(clamped - pg) < 0.04);
    });
  }

  function setTargetGravity(g) {
    const prev = state.targetGravity;
    state.targetGravity = Math.max(-0.3, Math.min(1.0, g));
    updateDialUI(state.targetGravity);

    // Give logs a tiny natural drift impulse when switching into zero-g or inverted gravity
    if (prev > 0.1 && state.targetGravity <= 0.05) {
      logs.forEach((log, i) => {
        log.vy -= 0.16 + i * 0.04;
        log.vx += (i % 2 === 0 ? -1 : 1) * 0.08;
        log.va += (i % 2 === 0 ? 1 : -1) * 0.4;
      });
      state.fireFlare = Math.min(1.0, state.fireFlare + 0.35);
    }
  }

  gravitySlider.addEventListener('input', (e) => {
    setTargetGravity(Number(e.target.value));
    wakeControls();
  });

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      setTargetGravity(Number(btn.dataset.gravity));
      wakeControls();
    });
  });

  updateDialUI(1.0);

  // Audio button
  function syncAudioButton(isOn) {
    btnAudio.setAttribute('aria-pressed', String(isOn));
    btnAudio.setAttribute('aria-label', isOn ? 'Mute fireplace audio' : 'Enable fireplace crackle audio');
    audioCaption.textContent = isOn ? 'On' : 'Sound';
  }

  btnAudio.addEventListener('click', async () => {
    const next = !audio.active;
    const ok = await audio.setEnabled(next, true);
    syncAudioButton(ok);
    wakeControls();
  });

  // Fullscreen button
  const fsSupported = Boolean(
    document.fullscreenEnabled ||
    document.webkitFullscreenEnabled ||
    document.documentElement.requestFullscreen ||
    document.documentElement.webkitRequestFullscreen
  );

  if (!fsSupported) {
    btnFullscreen.hidden = true;
  }

  function syncFullscreenButton() {
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    btnFullscreen.setAttribute('aria-pressed', String(isFs));
    btnFullscreen.setAttribute('aria-label', isFs ? 'Exit fullscreen' : 'Enter fullscreen');
  }

  btnFullscreen.addEventListener('click', async () => {
    try {
      const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      if (!isFs) {
        const el = document.documentElement;
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      } else {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      }
    } catch (_) {
      // Ignore fullscreen rejection if restricted by host
    }
    wakeControls();
  });

  document.addEventListener('fullscreenchange', syncFullscreenButton);
  document.addEventListener('webkitfullscreenchange', syncFullscreenButton);

  // --- Auto-Hiding Controls ---
  let hideTimer = null;
  let dockHovered = false;
  let hasNudged = false;

  function wakeControls() {
    controlsShell.classList.remove('is-hidden');
    clearTimeout(hideTimer);
    if (!dockHovered && document.activeElement !== gravitySlider) {
      hideTimer = setTimeout(() => {
        controlsShell.classList.add('is-hidden');
      }, 3600);
    }
  }

  controlsDock.addEventListener('pointerenter', () => {
    dockHovered = true;
    clearTimeout(hideTimer);
    controlsShell.classList.remove('is-hidden');
  });

  controlsDock.addEventListener('pointerleave', () => {
    dockHovered = false;
    wakeControls();
  });

  controlsDock.addEventListener('focusin', () => {
    dockHovered = true;
    clearTimeout(hideTimer);
    controlsShell.classList.remove('is-hidden');
  });

  controlsDock.addEventListener('focusout', () => {
    dockHovered = false;
    wakeControls();
  });

  window.addEventListener('pointermove', (e) => {
    wakeControls();
    const scenePt = screenToScene(e.clientX, e.clientY);
    const inFire = isInsideFirebox(scenePt);
    if (inFire !== state.pointerInFirebox) {
      state.pointerInFirebox = inFire;
      canvas.classList.toggle('is-firebox-hover', inFire);
    }
  }, { passive: true });

  window.addEventListener('keydown', (e) => {
    wakeControls();
    if (e.target === gravitySlider) return;
    const key = e.key.toLowerCase();
    if (key === '1') setTargetGravity(1.0);
    else if (key === '2') setTargetGravity(0.16);
    else if (key === '3') setTargetGravity(0.0);
    else if (key === '4') setTargetGravity(-0.3);
    else if (key === 'm') btnAudio.click();
    else if (key === 'f' && fsSupported) btnFullscreen.click();
    else if (key === ' ') {
      e.preventDefault();
      nudgeFirebox(0.5, 0.72);
    }
  });

  // Brief subtle hint on first load, auto-fades out
  setTimeout(() => {
    if (!hasNudged) nudgeHint.classList.add('is-visible');
  }, 1100);
  setTimeout(() => {
    nudgeHint.classList.remove('is-visible');
  }, 5600);
  wakeControls();

  // --- Firebox & Window Pointer Interaction ---
  function nudgeFirebox(nx, ny) {
    hasNudged = true;
    nudgeHint.classList.remove('is-visible');
    state.fireFlare = Math.min(1.35, state.fireFlare + 0.72);

    // Apply physical impulse to every log relative to click/tap position
    logs.forEach((log) => {
      const dx = log.x - nx;
      const dy = log.y - ny;
      const dist = Math.hypot(dx, dy) + 0.14;
      const impulse = Math.min(0.85, 0.24 / dist);
      const lift = state.gravity > 0.35 ? 0.42 : state.gravity >= -0.05 ? 0.28 : -0.18;

      log.vx += (dx / dist) * impulse + (Math.random() - 0.5) * 0.16;
      log.vy += (dy / dist) * impulse - lift;
      log.va += (dx >= 0 ? 1 : -1) * (1.2 + Math.random() * 1.6) * (0.45 / dist);
      log.glow = Math.min(1.3, log.glow + 0.35);
    });

    spawnNudgeSparks(nx, ny);

    // Gently start crackling audio on first firebox poke unless explicitly muted by the user
    const pan = (nx - 0.5) * 0.9;
    if (!audio.active && !audio.userMuted) {
      audio.setEnabled(true, false).then((ok) => {
        syncAudioButton(ok);
        if (ok) audio.triggerNudge(pan);
      });
    } else {
      audio.triggerNudge(pan);
    }
  }

  function swirlWindowSnow(nx, ny) {
    snow.forEach((flake) => {
      const dx = flake.x - nx;
      const dy = flake.y - ny;
      const dist = Math.hypot(dx, dy) + 0.08;
      if (dist < 0.42) {
        const push = (0.42 - dist) * 0.55;
        flake.vx += (dx / dist) * push;
        flake.vy += (dy / dist) * push - 0.08;
      }
    });
  }

  canvas.addEventListener('pointerdown', (e) => {
    wakeControls();
    const pt = screenToScene(e.clientX, e.clientY);
    if (isInsideFirebox(pt)) {
      const fb = SCENE.firebox;
      const nx = Math.max(0.08, Math.min(0.92, (pt.x - fb.x) / fb.w));
      const ny = Math.max(0.12, Math.min(0.92, (pt.y - fb.y) / fb.h));
      nudgeFirebox(nx, ny);
    } else if (isInsideWindow(pt)) {
      const win = SCENE.window;
      const nx = (pt.x - win.x) / win.w;
      const ny = (pt.y - win.y) / win.h;
      swirlWindowSnow(nx, ny);
    }
  });

  // --- Physics Step ---
  function stepPhysics(dt) {
    const motionScale = reducedMotion ? 0.35 : 1.0;
    const sdt = dt * motionScale;
    state.time += sdt;

    // Smooth gravity interpolation
    state.gravity += (state.targetGravity - state.gravity) * Math.min(1, dt * 5.2);
    state.fireFlare *= Math.exp(-dt * 2.1);

    const g = state.gravity;
    const zeroWeight = Math.max(0, 1 - Math.abs(g) / 0.14); // 1 near 0.0g
    const invWeight = Math.max(0, -g / 0.3);                 // 1 at -0.3g

    // Smooth organic fire intensity
    const t = state.time;
    const flicker =
      0.66 +
      Math.sin(t * 5.7) * 0.08 +
      Math.sin(t * 11.3 + 1.2) * 0.05 +
      Math.sin(t * 2.1 + 0.4) * 0.07;
    state.fireEnergy = Math.max(0.35, Math.min(1.4, flicker + state.fireFlare * 0.55));

    // Update Web Audio
    audio.update(g, state.fireEnergy, t);

    // 1. Update Log Rigid-Body / Orbital Physics
    logs.forEach((log, idx) => {
      log.glow += (0.72 - log.glow) * dt * 1.5;

      if (zeroWeight > 0.35) {
        // Zero-G graceful ember orbit around center of firebox
        const phase = log.orbitPhase + t * log.orbitSpeed;
        const targetX = 0.50 + Math.cos(phase) * log.orbitRadiusX;
        const targetY = 0.52 + Math.sin(phase) * log.orbitRadiusY;
        const spring = 3.2 * zeroWeight;

        log.vx += (targetX - log.x) * spring * sdt;
        log.vy += (targetY - log.y) * spring * sdt;
        log.vx *= Math.exp(-1.55 * sdt);
        log.vy *= Math.exp(-1.55 * sdt);
        log.va += (log.orbitSpeed * 0.42 - log.va) * Math.min(1, sdt * 1.8);
      } else {
        // Gravity-driven vertical acceleration
        const gravAccel = g * 2.35;
        log.vy += gravAccel * sdt;

        // Gentle centering spring so logs remain inside the hearth
        const restX = log.homeX;
        log.vx += (restX - log.x) * (g > 0 ? 1.8 : 0.75) * sdt;

        if (g > 0.05) {
          // Slight cradle settling toward home angle near floor
          const nearFloor = log.y > log.homeY - 0.06;
          if (nearFloor) {
            log.va += (log.homeAngle - log.angle) * (4.5 * g + 0.8) * sdt;
            log.vx *= Math.exp(-(2.5 * g + 1.1) * sdt);
          } else {
            log.vx *= Math.exp(-0.9 * sdt);
          }
          log.vy *= Math.exp(-0.75 * sdt);
          log.va *= Math.exp(-(2.2 * g + 0.8) * sdt);
        } else {
          // Negative gravity: logs gently lift and bob near upper stone arch
          const hoverY = 0.28 + (idx % 2) * 0.11 + Math.sin(t * 1.3 + idx * 1.7) * 0.03;
          log.vy += (hoverY - log.y) * (2.6 * invWeight) * sdt;
          log.vx *= Math.exp(-1.3 * sdt);
          log.vy *= Math.exp(-1.6 * sdt);
          log.va += (Math.sin(t * 0.8 + idx) * 0.35 - log.va) * sdt;
        }
      }

      log.x += log.vx * sdt;
      log.y += log.vy * sdt;
      log.angle += log.va * sdt;

      // Soft firebox walls & arch containment
      const minX = 0.24;
      const maxX = 0.76;
      if (log.x < minX) { log.x = minX; log.vx = Math.abs(log.vx) * 0.45; }
      if (log.x > maxX) { log.x = maxX; log.vx = -Math.abs(log.vx) * 0.45; }

      const floorY = log.homeY + 0.03;
      const ceilY = 0.22 + Math.abs(log.x - 0.5) * 0.32;
      if (log.y > floorY) {
        log.y = floorY;
        if (log.vy > 0.15) log.vy = -log.vy * 0.24;
        else log.vy = 0;
      }
      if (log.y < ceilY) {
        log.y = ceilY;
        if (log.vy < -0.1) log.vy = -log.vy * 0.32;
        else log.vy = 0;
      }
    });

    // 1b. Update Turbulent Volumetric Flame Parcels
    const energyBoost = 0.85 + state.fireEnergy * 0.38;
    for (let i = flameParcels.length - 1; i >= 0; i--) {
      const p = flameParcels[i];
      p.life -= p.decay * (zeroWeight > 0.35 ? 0.68 : 1.0) * sdt;

      if (zeroWeight > 0.35) {
        // Microgravity swirling flame tendrils around central diffusion core
        p.orbitAngle += p.orbitSpeed * sdt;
        const swirlR = p.orbitRadius * (0.65 + 0.55 * p.life);
        const tx = 0.50 + Math.cos(p.orbitAngle) * swirlR;
        const ty = 0.50 + Math.sin(p.orbitAngle) * swirlR * 0.86;
        p.vx += (tx - p.x) * 5.2 * sdt;
        p.vy += (ty - p.y) * 5.2 * sdt;
        p.vx *= Math.exp(-2.6 * sdt);
        p.vy *= Math.exp(-2.6 * sdt);
      } else {
        // Multi-octave curl-like thermal turbulence for natural licking flame tongues
        const flowSign = g >= 0 ? -1 : 1; // Upward in positive g, gracefully downward in -0.3g
        const speedScale = g >= 0 ? (0.82 + g * 0.72) : (0.52 + invWeight * 0.65);
        const buoyancy = flowSign * (1.15 * speedScale * energyBoost);

        const curlX =
          Math.sin(p.y * 12.0 + flowSign * t * 7.4 + p.seed) * 0.78 +
          Math.cos(p.y * 23.0 + flowSign * t * 12.6 + p.x * 11.0) * 0.38;
        const curlY =
          Math.cos(p.x * 15.0 - t * 6.0 + p.seed * 1.4) * 0.28;

        // Chimney draft pinches rising flames organically inward into dancing tips
        const progress = 1.0 - p.life;
        const pinch = (0.50 - p.x) * (0.85 + progress * 1.65);

        p.vx += (curlX + pinch) * sdt;
        p.vy += (buoyancy + curlY) * sdt;
        p.vx *= Math.exp(-2.1 * sdt);
        p.vy *= Math.exp(-1.55 * sdt);
      }

      p.x += p.vx * sdt;
      p.y += p.vy * sdt;

      if (p.life <= 0 || p.y < -0.08 || p.y > 1.08 || p.x < -0.05 || p.x > 1.05) {
        if (flameParcels.length > FLAME_COUNT) {
          flameParcels.splice(i, 1);
        } else {
          flameParcels[i] = createFlameParcel(false);
        }
      }
    }

    // 1c. Update Subtle Chimney Smoke Wisps
    for (let i = 0; i < smokeParcels.length; i++) {
      const sm = smokeParcels[i];
      sm.life -= sm.decay * sdt;
      const driftSign = g >= -0.05 ? -1 : 1;
      sm.vx += (Math.sin(t * 1.9 + sm.seed + sm.y * 6) * 0.14 + (0.5 - sm.x) * 0.35) * sdt;
      sm.vy += (driftSign * 0.22 - sm.vy) * sdt * 1.6;
      sm.vx *= Math.exp(-1.2 * sdt);
      sm.x += sm.vx * sdt;
      sm.y += sm.vy * sdt;

      if (sm.life <= 0 || sm.y < -0.15 || sm.y > 1.15) {
        smokeParcels[i] = createSmokeParcel(false);
        if (g < -0.05) {
          smokeParcels[i].y = 0.45 + Math.random() * 0.15;
          smokeParcels[i].vy = 0.08;
        }
      }
    }

    // 2. Update Firebox Embers
    for (let i = embers.length - 1; i >= 0; i--) {
      const e = embers[i];
      e.life -= e.decay * sdt;

      if (zeroWeight > 0.35) {
        // Swirling orbital ember ring around the floating core
        e.orbitAngle += e.orbitSpeed * sdt;
        const tx = 0.5 + Math.cos(e.orbitAngle) * e.orbitRadius * 1.15;
        const ty = 0.5 + Math.sin(e.orbitAngle) * e.orbitRadius * 0.82;
        e.vx += (tx - e.x) * 4.5 * sdt;
        e.vy += (ty - e.y) * 4.5 * sdt;
        e.vx *= Math.exp(-2.2 * sdt);
        e.vy *= Math.exp(-2.2 * sdt);
      } else {
        // Buoyancy reverses gently in negative gravity!
        const buoyancy = g >= 0 ? -(0.35 + g * 0.72) : 0.42 * invWeight;
        e.vy += buoyancy * sdt;
        e.vx += (Math.sin(t * 3.4 + e.orbitAngle * 3) * 0.32 + (0.5 - e.x) * 0.22) * sdt;
        e.vx *= Math.exp(-1.1 * sdt);
        e.vy *= Math.exp(-0.9 * sdt);
      }

      e.x += e.vx * sdt;
      e.y += e.vy * sdt;

      if (e.life <= 0 || e.y < -0.1 || e.y > 1.15 || e.x < -0.1 || e.x > 1.1) {
        if (embers.length > 95) {
          embers.splice(i, 1);
        } else {
          embers[i] = createEmber(false);
          if (g < -0.05) {
            embers[i].y = 0.16 + Math.random() * 0.22;
            embers[i].vy = 0.08 + Math.random() * 0.2;
          }
        }
      }
    }

    // 3. Update Foreground Escaped Sparks
    for (let i = fgSparks.length - 1; i >= 0; i--) {
      const s = fgSparks[i];
      s.life -= s.decay * sdt;
      s.vy += (g * 0.14 - 0.04) * sdt;
      s.x += s.vx * sdt;
      s.y += s.vy * sdt;
      if (s.life <= 0) fgSparks.splice(i, 1);
    }

    // 4. Update Window Snowflakes (falls at >0g, suspends at 0g, RISES at -0.3g!)
    for (let i = 0; i < snow.length; i++) {
      const f = snow[i];
      const targetVy = g * 0.22 * f.depth;
      const windX = Math.sin(t * f.swaySpeed + f.swayPhase) * 0.045 * f.depth - 0.012;

      if (Math.abs(g) < 0.04) {
        // Weightless drifting snow swirl
        f.vx += (Math.cos(t * 0.65 + f.swayPhase) * 0.028 - f.vx) * sdt * 2.4;
        f.vy += (Math.sin(t * 0.55 + f.swayPhase * 1.4) * 0.022 - f.vy) * sdt * 2.4;
      } else {
        f.vx += (windX - f.vx) * sdt * 2.2;
        f.vy += (targetVy - f.vy) * sdt * 2.8;
      }

      f.x += f.vx * sdt;
      f.y += f.vy * sdt;

      if (f.y > 1.04) { f.y = -0.04; f.x = Math.random(); }
      if (f.y < -0.04) { f.y = 1.04; f.x = Math.random(); }
      if (f.x > 1.05) f.x = -0.05;
      if (f.x < -0.05) f.x = 1.05;
    }

    // 5. Update Cocoa Mug Steam
    for (let i = 0; i < steam.length; i++) {
      const s = steam[i];
      s.y += (0.14 + Math.max(0.05, Math.abs(g) * 0.08)) * sdt;
      if (s.y > 1) {
        s.y = 0;
        s.phase = Math.random() * Math.PI * 2;
      }
    }
  }

  // --- Rendering Layers ---
  function drawWindowWorld() {
    const win = SCENE.window;
    const pad = 0.012;
    const tl = sceneToScreen(win.x - pad, win.y - pad);
    const br = sceneToScreen(win.x + win.w + pad, win.y + win.h + pad);
    const rx = tl.x;
    const ry = tl.y;
    const rw = br.x - tl.x;
    const rh = br.y - tl.y;

    ctx.save();
    ctx.beginPath();
    ctx.rect(rx, ry, rw, rh);
    ctx.clip();

    // Base winter backdrop
    if (assets.windowSky) {
      const img = assets.windowSky;
      const sc = Math.max(rw / img.width, rh / img.height);
      const dw = img.width * sc;
      const dh = img.height * sc;
      ctx.drawImage(img, rx + (rw - dw) * 0.5, ry + (rh - dh) * 0.45, dw, dh);
    } else {
      const sky = ctx.createLinearGradient(rx, ry, rx, ry + rh);
      sky.addColorStop(0, '#091529');
      sky.addColorStop(0.6, '#173152');
      sky.addColorStop(1, '#264463');
      ctx.fillStyle = sky;
      ctx.fillRect(rx, ry, rw, rh);
    }

    // Subtle twinkling stars in upper sky
    const t = state.time;
    ctx.fillStyle = '#e8f4ff';
    for (let i = 0; i < stars.length; i++) {
      const st = stars[i];
      const twinkle = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(t * st.speed + st.phase));
      ctx.globalAlpha = twinkle * 0.7;
      ctx.beginPath();
      ctx.arc(rx + st.x * rw, ry + st.y * rh, st.r * state.view.scale * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Faint aurora/moonlight breath when gravity is negative
    const inv = Math.max(0, -state.gravity / 0.3);
    if (inv > 0.05) {
      const aurora = ctx.createLinearGradient(rx, ry, rx + rw, ry + rh * 0.75);
      aurora.addColorStop(0, `rgba(120, 210, 255, ${(0.16 * inv).toFixed(3)})`);
      aurora.addColorStop(0.5, `rgba(162, 232, 224, ${(0.11 * inv).toFixed(3)})`);
      aurora.addColorStop(1, 'rgba(120, 210, 255, 0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = aurora;
      ctx.fillRect(rx, ry, rw, rh);
    }

    // Layered Snowflakes
    const flakeScale = Math.max(0.6, state.view.scale);
    for (let i = 0; i < snow.length; i++) {
      const f = snow[i];
      const px = rx + f.x * rw;
      const py = ry + f.y * rh;
      const rad = f.size * f.depth * flakeScale * 0.72;
      const alpha = Math.min(0.95, 0.32 + f.depth * 0.45);

      ctx.globalAlpha = alpha;
      const grad = ctx.createRadialGradient(px, py, 0, px, py, rad * 1.45);
      grad.addColorStop(0, inv > 0.2 ? '#f4fbff' : '#ffffff');
      grad.addColorStop(0.55, 'rgba(220, 240, 255, 0.65)');
      grad.addColorStop(1, 'rgba(210, 235, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, rad * 1.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle warm firelight glass reflection on inner left panes
    ctx.globalAlpha = 1;
    const glassReflect = ctx.createLinearGradient(rx, ry + rh, rx + rw * 0.65, ry + rh * 0.2);
    glassReflect.addColorStop(0, `rgba(255, 160, 74, ${(0.14 * state.fireEnergy).toFixed(3)})`);
    glassReflect.addColorStop(1, 'rgba(255, 160, 74, 0)');
    ctx.fillStyle = glassReflect;
    ctx.fillRect(rx, ry, rw, rh);

    ctx.restore();
  }

  function drawFireboxInterior() {
    const fb = SCENE.firebox;
    const pad = 0.018;
    const tl = sceneToScreen(fb.x - pad, fb.y - pad);
    const br = sceneToScreen(fb.x + fb.w + pad, fb.y + fb.h + pad);
    const rx = tl.x;
    const ry = tl.y;
    const rw = br.x - tl.x;
    const rh = br.y - tl.y;

    const g = state.gravity;
    const zeroWeight = Math.max(0, 1 - Math.abs(g) / 0.14);
    const invWeight = Math.max(0, -g / 0.3);
    const energy = state.fireEnergy;
    const t = state.time;

    ctx.save();
    ctx.beginPath();
    ctx.rect(rx, ry, rw, rh);
    ctx.clip();

    // 1. Dark Soot-Stained Firebrick Backwall
    const backGrad = ctx.createRadialGradient(
      rx + rw * 0.5,
      ry + rh * (zeroWeight > 0.3 ? 0.52 : invWeight > 0.3 ? 0.35 : 0.74),
      rw * 0.05,
      rx + rw * 0.5,
      ry + rh * 0.55,
      rw * 0.75
    );
    backGrad.addColorStop(0, `rgba(92, 34, 12, ${(0.95 * Math.min(1.15, energy)).toFixed(3)})`);
    backGrad.addColorStop(0.55, '#24110b');
    backGrad.addColorStop(1, '#0d0705');
    ctx.fillStyle = backGrad;
    ctx.fillRect(rx, ry, rw, rh);

    // Subtle firebrick masonry lines
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.lineWidth = Math.max(1, 1.4 * state.view.scale);
    const rows = 9;
    const brickH = rh / rows;
    const brickW = rw / 6;
    for (let r = 0; r <= rows; r++) {
      const y = ry + r * brickH;
      ctx.beginPath();
      ctx.moveTo(rx, y);
      ctx.lineTo(rx + rw, y);
      ctx.stroke();
      const stagger = (r % 2) * (brickW * 0.5);
      for (let c = 0; c <= 7; c++) {
        const x = rx + c * brickW - stagger;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + brickH);
        ctx.stroke();
      }
    }

    // 2. Glowing Coal & Ash Hearth Bed with individually pulsing charcoal embers
    const bedAlpha = (1 - zeroWeight * 0.55) * (1 - invWeight * 0.45) * Math.min(1.15, energy);
    if (bedAlpha > 0.03) {
      const bedGrad = ctx.createRadialGradient(
        rx + rw * 0.5, ry + rh * 0.94, rw * 0.04,
        rx + rw * 0.5, ry + rh * 0.94, rw * 0.54
      );
      bedGrad.addColorStop(0, `rgba(255, 168, 52, ${(0.88 * bedAlpha).toFixed(3)})`);
      bedGrad.addColorStop(0.45, `rgba(204, 54, 12, ${(0.72 * bedAlpha).toFixed(3)})`);
      bedGrad.addColorStop(1, 'rgba(28, 8, 3, 0)');
      ctx.fillStyle = bedGrad;
      ctx.fillRect(rx, ry + rh * 0.68, rw, rh * 0.34);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < coals.length; i++) {
        const c = coals[i];
        const pulse = 0.55 + 0.45 * Math.sin(t * c.speed + c.phase);
        const ca = c.bright * pulse * bedAlpha;
        const cx = rx + c.x * rw;
        const cy = ry + c.y * rh;
        const cr = Math.max(c.rx * rw, c.ry * rh) * 1.45;
        const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, cr);
        cg.addColorStop(0, `rgba(255, 224, 128, ${(0.72 * ca).toFixed(3)})`);
        cg.addColorStop(0.42, `rgba(242, 86, 16, ${(0.52 * ca).toFixed(3)})`);
        cg.addColorStop(1, 'rgba(140, 20, 4, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(cx, cy, c.rx * rw * 1.5, c.ry * rh * 1.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2b. Subtle Chimney Smoke Wisps rising into the dark shadowed stone arch
    ctx.save();
    for (let i = 0; i < smokeParcels.length; i++) {
      const sm = smokeParcels[i];
      const a = Math.sin(Math.max(0, Math.min(1, sm.life)) * Math.PI) * 0.42;
      if (a <= 0.01) continue;
      const sw = sm.size * rw * (1.35 - sm.life * 0.45);
      const sx = rx + sm.x * rw;
      const sy = ry + sm.y * rh;
      ctx.globalAlpha = a;
      ctx.drawImage(fireSprites.smoke, sx - sw * 0.5, sy - sw * 0.5, sw, sw);
    }
    ctx.restore();

    // 3. Back Flame Layer (volumetric roaring body behind the logs)
    drawFlames(rx, ry, rw, rh, t, g, energy, 'back');

    // 4. Separate WebP Firewood Log Sprites with real physics
    drawLogs(rx, ry, rw, rh, energy);

    // 5. Front Flame Layer (nimble licking tongues wrapping in front of logs)
    drawFlames(rx, ry, rw, rh, t, g, energy, 'front');

    // 6. Glowing Embers & Sparks inside firebox
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      const ex = rx + e.x * rw;
      const ey = ry + e.y * rh;
      const alpha = Math.max(0, Math.min(1, e.life));
      const rad = e.size * state.view.scale * (0.65 + alpha * 0.55);

      // Motion streak
      ctx.strokeStyle = `hsla(${e.hue}, 100%, 68%, ${(alpha * 0.55).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, rad * 0.72);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - e.vx * rw * 0.045, ey - e.vy * rh * 0.045);
      ctx.stroke();

      // Bright ember core
      const eg = ctx.createRadialGradient(ex, ey, 0, ex, ey, rad * 2.1);
      eg.addColorStop(0, `hsla(${e.hue + 14}, 100%, 88%, ${alpha.toFixed(3)})`);
      eg.addColorStop(0.5, `hsla(${e.hue}, 100%, 58%, ${(alpha * 0.65).toFixed(3)})`);
      eg.addColorStop(1, 'rgba(255, 110, 20, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(ex, ey, rad * 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();
  }

  function drawLogs(rx, ry, rw, rh, energy) {
    if (!assets.logs.length) return;
    // Draw back-most log first, then foreground logs
    const order = [3, 0, 1, 2];
    for (let k = 0; k < order.length; k++) {
      const log = logs[order[k]];
      const sprite = assets.logs[log.spriteIndex % assets.logs.length];
      if (!sprite) continue;

      const lx = rx + log.x * rw;
      const ly = ry + log.y * rh;
      const lw = rw * log.widthRatio;
      const lh = lw * (sprite.height / sprite.width);

      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(log.angle);

      // Soft dark contact shadow behind log
      ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
      ctx.shadowBlur = 14 * state.view.scale;
      ctx.drawImage(sprite, -lw * 0.5, -lh * 0.5, lw, lh);
      ctx.shadowBlur = 0;

      // Dynamic warm firelight rim/underglow pulse hugging the charred underside
      ctx.globalCompositeOperation = 'screen';
      const glowGrad = ctx.createRadialGradient(0, lh * 0.14, lw * 0.04, 0, lh * 0.1, lw * 0.5);
      const glowA = Math.min(0.48, 0.22 * log.glow * energy);
      glowGrad.addColorStop(0, `rgba(255, 152, 46, ${glowA.toFixed(3)})`);
      glowGrad.addColorStop(0.6, `rgba(220, 74, 14, ${(glowA * 0.45).toFixed(3)})`);
      glowGrad.addColorStop(1, 'rgba(255, 96, 18, 0)');
      ctx.fillStyle = glowGrad;
      ctx.fillRect(-lw * 0.5, -lh * 0.5, lw, lh);

      ctx.restore();
    }
  }

  function drawFlames(rx, ry, rw, rh, t, g, energy, layer) {
    const zeroWeight = Math.max(0, 1 - Math.abs(g) / 0.14);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1. Soft ambient combustion glow nestled around the log stack (depth & warmth)
    if (layer === 'back' && zeroWeight < 0.85) {
      const cx = rx + rw * 0.5;
      const cy = ry + rh * (g < -0.05 ? 0.36 : 0.72);
      const auraR = rw * (0.34 + energy * 0.06);
      const aura = ctx.createRadialGradient(cx, cy, auraR * 0.05, cx, cy, auraR);
      const a = (1 - zeroWeight) * Math.min(0.55, 0.34 * energy);
      aura.addColorStop(0, `rgba(255, 140, 32, ${a.toFixed(3)})`);
      aura.addColorStop(0.5, `rgba(218, 56, 10, ${(a * 0.52).toFixed(3)})`);
      aura.addColorStop(1, 'rgba(160, 20, 4, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Microgravity spherical diffusion flame core (0.0g Ember Orbit)
    if (zeroWeight > 0.05) {
      const cx = rx + rw * 0.5;
      const cy = ry + rh * 0.5;
      const baseR = rw * (0.145 + energy * 0.04) * (0.55 + zeroWeight * 0.45);
      const orbAlpha = zeroWeight * (layer === 'back' ? 0.68 : 0.82);

      const outerR = baseR * (layer === 'back' ? 2.45 : 1.55);
      const halo = ctx.createRadialGradient(cx, cy, baseR * 0.05, cx, cy, outerR);
      if (layer === 'back') {
        halo.addColorStop(0, `rgba(255, 144, 38, ${(0.80 * orbAlpha).toFixed(3)})`);
        halo.addColorStop(0.38, `rgba(226, 68, 16, ${(0.42 * orbAlpha).toFixed(3)})`);
        // Subtle authentic microgravity diffusion flame sapphire-blue outer whisper
        halo.addColorStop(0.68, `rgba(92, 148, 224, ${(0.14 * orbAlpha).toFixed(3)})`);
        halo.addColorStop(1, 'rgba(40, 60, 110, 0)');
      } else {
        halo.addColorStop(0, `rgba(255, 252, 224, ${(0.92 * orbAlpha).toFixed(3)})`);
        halo.addColorStop(0.32, `rgba(255, 204, 96, ${(0.64 * orbAlpha).toFixed(3)})`);
        halo.addColorStop(0.66, `rgba(255, 118, 28, ${(0.22 * orbAlpha).toFixed(3)})`);
        halo.addColorStop(1, 'rgba(255, 80, 10, 0)');
      }
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.fill();

      // Swirling feathered combustion lobes
      const lobes = layer === 'back' ? 4 : 3;
      for (let i = 0; i < lobes; i++) {
        const a = t * (layer === 'back' ? 1.15 : -1.55) + (i * Math.PI * 2) / lobes;
        const dist = baseR * (0.38 + 0.12 * Math.sin(t * 2.8 + i * 1.9));
        const lx = cx + Math.cos(a) * dist;
        const ly = cy + Math.sin(a) * dist * 0.85;
        const lr = baseR * (layer === 'back' ? 1.1 : 0.68);
        const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
        if (layer === 'back') {
          lg.addColorStop(0, `rgba(255, 132, 30, ${(0.42 * orbAlpha).toFixed(3)})`);
          lg.addColorStop(0.6, `rgba(232, 64, 14, ${(0.15 * orbAlpha).toFixed(3)})`);
          lg.addColorStop(1, 'rgba(200, 40, 0, 0)');
        } else {
          lg.addColorStop(0, `rgba(255, 236, 158, ${(0.46 * orbAlpha).toFixed(3)})`);
          lg.addColorStop(0.55, `rgba(255, 154, 42, ${(0.16 * orbAlpha).toFixed(3)})`);
          lg.addColorStop(1, 'rgba(255, 96, 18, 0)');
        }
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ly, lr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Velocity-Aligned Turbulent Volumetric Flame Parcels (realistic blackbody wood fire)
    const energyScale = Math.min(1.28, 0.82 + energy * 0.34);
    for (let i = 0; i < flameParcels.length; i++) {
      const p = flameParcels[i];
      if (p.layer !== layer) continue;

      const life = Math.max(0, Math.min(1, p.life));
      if (life <= 0.01) continue;

      // Smooth fade-in at birth (no popping) and natural wispy fade-out at tip
      const birthFade = Math.min(1, (1.0 - life) * 7.5);
      const tipFade = Math.pow(life, 0.72);
      const temp = Math.min(1, Math.pow(life, 0.78) * p.hotness);

      // Select blackbody thermal sprite by live parcel temperature
      let sprite;
      if (temp > 0.76) sprite = fireSprites.core;
      else if (temp > 0.50) sprite = fireSprites.gold;
      else if (temp > 0.25) sprite = fireSprites.orange;
      else sprite = fireSprites.crimson;

      const px = rx + p.x * rw;
      const py = ry + p.y * rh;

      // Parcels expand slightly on ignition then taper into delicate dancing tips
      const sizeCurve = 0.42 + Math.sin(life * Math.PI * 0.85) * 0.72;
      const speed = Math.hypot(p.vx, p.vy);
      const stretch = zeroWeight > 0.45 ? 1.05 : Math.min(2.15, 1.12 + speed * 0.85);
      const w = p.size * rw * sizeCurve * energyScale;
      const h = w * (1.28 * stretch);

      // Align flame teardrop along live velocity vector so it curls naturally with drafts
      const angle = speed > 0.03 ? Math.atan2(p.vy, p.vx) + Math.PI * 0.5 : 0;

      const layerOpacity = layer === 'back' ? 0.58 : 0.46;
      ctx.globalAlpha = Math.min(0.92, birthFade * tipFade * layerOpacity * energyScale);

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.drawImage(sprite, -w * 0.5, -h * 0.56, w, h);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawHearthForeground() {
    if (!assets.hearth) return;
    const { scale, ox, oy } = state.view;
    ctx.drawImage(assets.hearth, ox, oy, SCENE.width * scale, SCENE.height * scale);
  }

  function drawAtmosphereAndAccents() {
    const { scale, ox, oy } = state.view;
    const energy = state.fireEnergy;
    const t = state.time;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // 1. Dynamic warm firelight cast onto stone arch, hearth floor, and cabin interior
    const fc = sceneToScreen(
      SCENE.firebox.x + SCENE.firebox.w * 0.5,
      SCENE.firebox.y + SCENE.firebox.h * 0.62
    );
    const lightR = SCENE.width * scale * (0.48 + energy * 0.08);
    const glow = ctx.createRadialGradient(fc.x, fc.y, lightR * 0.05, fc.x, fc.y, lightR);
    glow.addColorStop(0, `rgba(255, 166, 68, ${(0.22 * energy).toFixed(3)})`);
    glow.addColorStop(0.38, `rgba(240, 114, 34, ${(0.12 * energy).toFixed(3)})`);
    glow.addColorStop(0.75, `rgba(180, 72, 20, ${(0.045 * energy).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(120, 40, 10, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(ox, oy, SCENE.width * scale, SCENE.height * scale);

    // 2. Subtle flickering halos around the three painted mantel candles
    for (let i = 0; i < SCENE.candles.length; i++) {
      const c = SCENE.candles[i];
      const pt = sceneToScreen(c.x, c.y);
      const pulse = 0.85 + 0.15 * Math.sin(t * (7.2 + i * 2.1) + i * 1.9);
      const cr = SCENE.width * scale * c.r * pulse;
      const cg = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, cr);
      cg.addColorStop(0, `rgba(255, 226, 148, ${(0.34 * pulse).toFixed(3)})`);
      cg.addColorStop(0.45, `rgba(255, 168, 66, ${(0.13 * pulse).toFixed(3)})`);
      cg.addColorStop(1, 'rgba(255, 140, 40, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, cr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Gentle rising cocoa mug steam wisps on the mantel
    const mugPt = sceneToScreen(SCENE.mug.x, SCENE.mug.y);
    for (let i = 0; i < steam.length; i++) {
      const s = steam[i];
      const alpha = Math.sin(s.y * Math.PI) * 0.13;
      const sx = mugPt.x + Math.sin(t * 1.6 + s.phase + s.y * 4) * 7 * scale;
      const sy = mugPt.y - s.y * 58 * scale;
      const sr = (s.size + s.y * 11) * scale;
      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
      sg.addColorStop(0, `rgba(255, 240, 224, ${alpha.toFixed(3)})`);
      sg.addColorStop(1, 'rgba(255, 240, 224, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Stray escaped foreground sparks from poking the fire
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < fgSparks.length; i++) {
      const sp = fgSparks[i];
      const pt = sceneToScreen(sp.x, sp.y);
      const a = Math.max(0, Math.min(1, sp.life));
      const r = sp.size * scale * (0.7 + a * 0.5);
      const sg = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r * 2.2);
      sg.addColorStop(0, `rgba(255, 244, 200, ${a.toFixed(3)})`);
      sg.addColorStop(0.5, `rgba(255, 148, 42, ${(a * 0.65).toFixed(3)})`);
      sg.addColorStop(1, 'rgba(255, 96, 20, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // --- Main Render Loop ---
  let lastTs = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;

    stepPhysics(dt);

    const { w, h, dpr } = state.view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#110b08';
    ctx.fillRect(0, 0, w, h);

    drawWindowWorld();
    drawFireboxInterior();
    drawHearthForeground();
    drawAtmosphereAndAccents();

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
