// =====================================================================
// BGM（Web Audio でその場で演奏するので、音声ファイルは不要）
//   xmas : ジングルベル（パブリックドメインの曲）をベルとそり鈴で
//   boss : オリジナルのバトル曲（速いテンポ・ロック調）
//   chase: ブラック・トナカイに追いかけられているときのオリジナル曲
//   holy : サンタの登場シーン用のおごそかな和音
// =====================================================================

const NOTE_I = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function freq(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  let n = NOTE_I[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12;
  return 440 * Math.pow(2, (n - 69) / 12);
}
// "E5:3 B4:1 -:2" → [{s:開始ステップ, f:周波数, l:長さ}]
function parse(str) {
  const out = []; let s = 0;
  for (const tok of str.trim().split(/\s+/)) {
    const [n, l = '1'] = tok.split(':'); const len = +l;
    if (n !== '-') out.push({ s, f: n.split('+').map(freq), l: len });
    s += len;
  }
  return { ev: out, len: s };
}
// コード名の列（1小節ずつ）→ ベース/和音
const CHORD = {
  G: ['G2', 'D3', ['G3', 'B3', 'D4']], C: ['C3', 'G2', ['C4', 'E4', 'G3']], D: ['D3', 'A2', ['D4', 'F#4', 'A3']],
  A: ['A2', 'E3', ['A3', 'C#4', 'E4']], Am: ['A2', 'E3', ['A3', 'C4', 'E4']], Em: ['E2', 'B2', ['E3', 'G3', 'B3']],
  B: ['B1', 'F#2', ['B2', 'D#3', 'F#3']], Bm: ['B1', 'F#2', ['B2', 'D3', 'F#3']], E: ['E2', 'B2', ['E3', 'G#3', 'B3']],
  F: ['F2', 'C3', ['F3', 'A3', 'C4']], Dm: ['D2', 'A2', ['D3', 'F3', 'A3']],
  'F#': ['F#2', 'C#3', ['F#3', 'A#3', 'C#4']],
  Gm: ['G2', 'D3', ['G3', 'Bb3', 'D4']], Cm: ['C3', 'G2', ['C4', 'Eb4', 'G3']], Eb: ['Eb2', 'Bb2', ['Eb3', 'G3', 'Bb3']],
  Ab: ['Ab2', 'Eb3', ['Ab3', 'C4', 'Eb4']],
};

// ---------- 曲データ（1ステップ＝8分音符） ----------
const SONGS = {
  xmas: {
    bpm: 150, vol: 0.9,
    lead: [
      // Dashing through the snow …
      'D4:2 B4:2 A4:2 G4:2 D4:6 D4:1 D4:1',
      'D4:2 B4:2 A4:2 G4:2 E4:8',
      'E4:2 C5:2 B4:2 A4:2 F#4:8',
      'D5:2 D5:2 C5:2 A4:2 B4:8',
      'D4:2 B4:2 A4:2 G4:2 D4:8',
      'D4:2 B4:2 A4:2 G4:2 E4:6 E4:2',
      'E4:2 C5:2 B4:2 A4:2 D5:2 D5:2 D5:2 D5:2',
      'E5:2 D5:2 C5:2 A4:2 G4:4 D5:4',
      // Jingle bells, jingle bells …
      'B4:2 B4:2 B4:4 B4:2 B4:2 B4:4',
      'B4:2 D5:2 G4:3 A4:1 B4:8',
      'C5:2 C5:2 C5:3 C5:1 C5:2 B4:2 B4:2 B4:1 B4:1',
      'B4:2 A4:2 A4:2 B4:2 A4:4 D5:4',
      'B4:2 B4:2 B4:4 B4:2 B4:2 B4:4',
      'B4:2 D5:2 G4:3 A4:1 B4:8',
      'C5:2 C5:2 C5:3 C5:1 C5:2 B4:2 B4:2 B4:1 B4:1',
      'D5:2 D5:2 C5:2 A4:2 G4:8',
    ].join(' '),
    chords: 'G G G C Am D D G G G G C Am D D G  G G G G C G A D G G G G C G D G',
    leadInst: 'bell', bassInst: 'pluck', style: 'xmas',
  },
  boss: {
    bpm: 178, vol: 1.0,
    lead: [
      // イントロ：ギターとユニゾンのリフ（オリジナル）
      'E4:1 E4:1 G4:1 E4:1 A4:1 E4:1 A#4:1 B4:1',
      'E4:1 E4:1 G4:1 E4:1 D5:1 C5:1 B4:1 A#4:1',
      'E5:3 B4:1 E5:2 G5:2 G5:3 F#5:1 E5:2 C5:2',
      'D5:3 A4:1 D5:2 F#5:2 F#5:6 D#5:2',
      'E5:3 B4:1 E5:2 G5:2 A5:3 G5:1 E5:2 C5:2',
      'D5:2 E5:2 F#5:2 A5:2 B5:6 -:2',
      'C6:3 B5:1 A5:2 E5:2 F#5:3 E5:1 D5:2 A4:2',
      'B5:3 A5:1 G5:2 D5:2 E5:4 G5:4',
      'A5:2 B5:2 C6:2 A5:2 B5:2 A5:2 G5:2 F#5:2',
      'G5:3 F#5:1 E5:2 B4:2 D#5:4 F#5:2 B5:2',
      // 盛り上がり（かけ上がり）
      'E5:1 F#5:1 G5:1 A5:1 B5:2 E6:2',
      'D6:2 C6:1 B5:1 A5:2 G5:2',
      'C6:2 B5:1 A5:1 G5:2 F#5:2',
      'G5:1 A5:1 B5:1 C6:1 D#6:4',
    ].join(' '),
    chords: 'Em Em  Em C D B Em C D B  Am D G C Am B Em B  Em D C B',
    leadInst: 'brass', bassInst: 'drive', style: 'rock',
  },
  // ブラック・トナカイに追いかけられているとき（オリジナル：ドキドキする追いかけっこ）
  chase: {
    bpm: 176, vol: 0.9,
    lead: [
      'A4:1 -:1 A4:1 C5:1 -:1 B4:1 -:1 G#4:1',
      'A4:1 -:1 A4:1 E5:1 -:1 D5:1 C5:1 B4:1',
      'C5:1 -:1 C5:1 F5:1 -:1 E5:1 -:1 C5:1',
      'B4:2 G#4:2 E4:2 G#4:2',
      'A5:1 -:1 E5:1 A5:1 -:1 G5:1 F5:1 E5:1',
      'F5:1 -:1 E5:1 D5:1 -:1 C5:1 B4:1 A4:1',
      'D5:1 -:1 F5:1 A5:1 -:1 G#5:1 F5:1 D5:1',
      'E5:2 -:2 G#4:1 B4:1 D5:1 E5:1',
    ].join(' '),
    chords: 'Am Am F E Am Am Dm E',
    leadInst: 'saw', bassInst: 'drive', style: 'chase',
  },
  // ディバイン・プレゼントを手に入れたときのファンファーレ（オリジナル）→ そのまま行進曲がループ
  victory: {
    bpm: 138, vol: 0.95, loopFrom: 4,
    lead: [
      'C5:1 C5:1 G4:1 C5:1 E5:1 G5:3  A5:3 G5:1 F5:2 A5:2',
      'G5:2 F5:1 E5:1 D5:2 B4:2  C5+E5+G5+C6:6 -:2',
      'E5:2 G5:2 C6:3 G5:1  A5:2 G5:2 E5:4',
      'F5:2 A5:2 C6:2 A5:2  G5:6 D5:2',
      'E5:2 G5:2 C6:2 E6:2  D6:3 C6:1 A5:4',
      'F5:2 A5:2 D6:2 C6:2  B5:4 G5:2 B5:2',
    ].join(' '),
    chords: 'C F G C  C Am F G C Am Dm G',
    leadInst: 'brass', bassInst: 'pluck', style: 'march',
  },
  // サンタ登場〜必殺技：速いテンポのエレクトロ・ロック（オリジナル）
  hero: {
    bpm: 162, vol: 0.95, loopFrom: 2,
    lead: [
      '-:8 -:8',
      'F#5:2 F#5:1 E5:1 F#5:2 B5:2  A5:3 G5:1 F#5:2 D5:2',
      'E5:2 E5:1 D5:1 E5:2 A5:2  C#6:4 A#5:4',
      'B5:2 B5:1 A5:1 B5:2 D6:2  C#6:3 B5:1 A5:2 G5:2',
      'A5:2 B5:1 C#6:1 E6:2 C#6:2  F#6:6 -:2',
      'F#5:3 A5:3 D6:2  C#6:3 B5:1 A5:2 E5:2',
      'F#5:2 B5:2 D6:2 F#6:2  E6:3 D6:1 B5:4',
      'A5:3 D6:3 F#6:2  E6:3 D6:1 C#6:2 A5:2',
      'B5:2 C#6:2 D6:2 E6:2  C#6:4 E6:4',
    ].join(' '),
    chords: 'Bm Bm  Bm G A F# Bm G A F#  D A Bm G D A Bm A',
    leadInst: 'saw', bassInst: 'drive', style: 'electro',
  },
  holy: {
    bpm: 66, vol: 0.7,
    lead: 'E5:4 G5:4 C6:8 D5:4 F5:4 A5:8 D5:4 G5:4 B5:8 G5:4 C6:4 E6:8',
    chords: 'C C F F G G C C',
    leadInst: 'choir', bassInst: 'pad', style: 'pad',
  },
};

// やられたあとの「壊れたクリスマスソング」：ジングルベル（パブリックドメイン）を短調にして、
// 調子のくるったオルゴールで、ゆっくり・ふらふら鳴らす
SONGS.broken = {
  bpm: 92, vol: 0.95,
  lead: SONGS.xmas.lead.replace(/\b([BE])(-?\d)/g, '$1b$2'),
  chords: SONGS.xmas.chords.trim().split(/\s+/).map(c => ({ G: 'Gm', C: 'Cm', Am: 'Eb', A: 'Ab', D: 'D' }[c] || c)).join(' '),
  leadInst: 'musicbox', bassInst: 'pad', style: 'broken',
};

export function createMusic(getCtx) {
  let ctx = null, out = null, noiseBuf = null, revIn = null;
  let cur = null, curName = null, timer = null;
  let muted = false;
  try { muted = localStorage.getItem('kei-xmas-bgm-off') === '1'; } catch (e) { /* noop */ }

  function setup() {
    ctx = getCtx(); if (!ctx || out) return !!ctx;
    out = ctx.createGain(); out.gain.value = muted ? 0 : 0.22;
    const comp = ctx.createDynamicsCompressor();
    out.connect(comp).connect(ctx.destination);
    // 残響（ホールっぽい響き）：減衰するノイズで作ったインパルス応答
    const len = Math.floor(ctx.sampleRate * 2.2), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8); }
    revIn = ctx.createGain(); revIn.gain.value = 0.32;
    const conv = ctx.createConvolver(); conv.buffer = ir;
    revIn.connect(conv).connect(out);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }

  // ---------- 楽器 ----------
  function osc(type, f, t, dur, vol, dest, { a = 0.01, rel = 0.08, detune = 0, vib = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = f; o.detune.value = detune;
    if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.5; lg.gain.value = vib; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + rel + 0.1); }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.setValueAtTime(vol, t + Math.max(a, dur - rel)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel);
    o.connect(g).connect(dest); o.start(t); o.stop(t + dur + rel + 0.05);
  }
  function newFilt(dest, type, f, q = 0.7) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(dest); return b; }
  // 同じ行き先・同じ設定のフィルターは使い回す（ノードを毎回作らないので軽い）
  const fcache = new WeakMap();
  function filt(dest, type, f, q = 0.7) {
    let m = fcache.get(dest); if (!m) { m = new Map(); fcache.set(dest, m); }
    const k = type + f + '_' + q; let n = m.get(k);
    if (!n) { n = newFilt(dest, type, f, q); m.set(k, n); }
    return n;
  }
  function noise(t, dur, vol, dest, type, f) {
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = noiseBuf;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(g).connect(filt(dest, type, f)); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  const INST = {
    bell(f, t, d, dest) {
      osc('triangle', f, t, Math.min(d, 0.5), 0.5, dest, { a: 0.005, rel: 0.35 });
      osc('sine', f * 2, t, 0.12, 0.18, dest, { a: 0.003, rel: 0.25 });
      osc('sine', f * 3.01, t, 0.05, 0.06, dest, { a: 0.002, rel: 0.15 });
    },
    brass(f, t, d, dest) {
      const lp = filt(dest, 'lowpass', 2600, 2);
      osc('sawtooth', f, t, d * 0.95, 0.24, lp, { a: 0.03, rel: 0.06, vib: d > 0.35 ? 5 : 0 });
      osc('square', f, t, d * 0.95, 0.12, lp, { a: 0.03, rel: 0.06, detune: 8 });
      osc('sawtooth', f / 2, t, d * 0.95, 0.08, lp, { a: 0.03, rel: 0.06, detune: -6 });
    },
    saw(f, t, d, dest) {
      const lp = filt(dest, 'lowpass', 3800, 1);
      for (const dt of [-14, 0, 14]) osc('sawtooth', f, t, d * 0.92, 0.1, lp, { a: 0.008, rel: 0.08, detune: dt, vib: d > 0.4 ? 6 : 0 });
      osc('square', f / 2, t, d * 0.92, 0.05, lp, { a: 0.008, rel: 0.08 });
    },
    choir(f, t, d, dest) {
      osc('sine', f, t, d, 0.25, dest, { a: 0.25, rel: 0.6, vib: 4 });
      osc('triangle', f * 1.003, t, d, 0.1, dest, { a: 0.3, rel: 0.6 });
    },
    pluck(f, t, d, dest) { osc('triangle', f, t, Math.min(d, 0.25), 0.55, dest, { a: 0.005, rel: 0.12 }); },
    drive(f, t, d, dest) { osc('sawtooth', f, t, d * 0.8, 0.3, filt(dest, 'lowpass', 900, 3), { a: 0.005, rel: 0.04 }); },
    musicbox(f, t, d, dest) {
      // 音程がゆれて、ときどき音がとぶ、こわれたオルゴール
      if (Math.random() < 0.07) return;
      const det = (Math.random() - 0.5) * 70 + Math.sin(t * 0.7) * 40;
      osc('sine', f, t, Math.min(d, 0.9), 0.32, dest, { a: 0.003, rel: 0.9, detune: det, vib: 3 });
      osc('triangle', f * 2.01, t, 0.08, 0.08, dest, { a: 0.002, rel: 0.5, detune: det });
      if (Math.random() < 0.25) osc('sine', f * 0.5, t + 0.03, 0.2, 0.1, dest, { a: 0.003, rel: 0.6, detune: -det * 2 }); // ずれた残響
    },
    pad(f, t, d, dest) { osc('sine', f, t, d, 0.22, dest, { a: 0.6, rel: 0.8 }); },
    kick(t, dest) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g).connect(dest); o.start(t); o.stop(t + 0.25);
    },
    snare(t, dest) { noise(t, 0.16, 0.5, dest, 'bandpass', 1800); osc('triangle', 190, t, 0.05, 0.25, dest, { a: 0.002, rel: 0.05 }); },
    hat(t, dest, v = 0.12) { noise(t, 0.04, v, dest, 'highpass', 7000); },
    sleigh(t, dest, v) { for (let i = 0; i < 3; i++) noise(t + i * 0.025, 0.05, v * (1 - i * 0.25), dest, 'highpass', 6500); },
    crash(t, dest) { noise(t, 1.2, 0.25, dest, 'highpass', 4000); },
    ohat(t, dest, v = 0.1) { noise(t, 0.22, v, dest, 'highpass', 6500); },
    organ(f, t, d, dest) {
      const lp = filt(dest, 'lowpass', 3600);
      osc('square', f, t, d * 0.9, 0.05, lp, { a: 0.005, rel: 0.06 });
      osc('sine', f * 2, t, d * 0.9, 0.07, lp, { a: 0.005, rel: 0.06 });
      osc('sine', f * 3, t, d * 0.9, 0.035, lp, { a: 0.005, rel: 0.06 });
    },
    // ひずんだギター（パワーコード）。dist は曲ごとに1つだけ作ったひずみ回路
    gtr(fs, t, d, dist, v = 0.1) { for (const f of fs) { osc('sawtooth', f, t, d, v, dist, { a: 0.004, rel: 0.05 }); osc('sawtooth', f * 1.006, t, d, v * 0.7, dist, { a: 0.004, rel: 0.05 }); } },
    timp(f, t, dest, v = 0.6) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(f * 1.15, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.08);
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      o.connect(g).connect(dest); o.start(t); o.stop(t + 1.2);
      noise(t, 0.08, v * 0.25, dest, 'lowpass', 400);
    },
    tom(f, t, dest) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.25);
      g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      o.connect(g).connect(dest); o.start(t); o.stop(t + 0.35);
    },
    riser(t, dur, dest) { // サビ前に「シューッ」と上がっていく音
      const s2 = ctx.createBufferSource(), g = ctx.createGain(), bp = ctx.createBiquadFilter();
      s2.buffer = noiseBuf; s2.loop = true; bp.type = 'bandpass'; bp.Q.value = 3;
      bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(7000, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.05);
      s2.connect(bp).connect(g).connect(dest); s2.start(t); s2.stop(t + dur + 0.1);
    },
  };

  // ---------- 演奏 ----------
  function prepare(name) {
    const S = SONGS[name];
    const lead = parse(S.lead);
    const chords = S.chords.trim().split(/\s+/);
    return { name, S, lead, chords, len: chords.length * 8, step: 0, next: 0, spb: 60 / S.bpm / 2 };
  }

  // ---------- 厚みを出すための追加パート（ハモリ・オクターブ・ストリングス・アルペジオ） ----------
  const RICH = {
    xmas:    { harm: 'tri',   hv: 0.16, oct: 0.05, pad: 0.026, padW: 'triangle', padLP: 2400, arp: 0.022, arpOct: 4, shaker: true },
    rock:    { harm: 'sq',    hv: 0.06, oct: 0.03, pad: 0.02,  padW: 'sawtooth', padLP: 1500, arp: 0.012, arpOct: 4 },
    electro: { harm: 'sq',    hv: 0.05, oct: 0.035, pad: 0.022, padW: 'sawtooth', padLP: 2200, arp: 0 },
    march:   { harm: 'brass', hv: 0.6,  oct: 0.04, pad: 0.024, padW: 'sawtooth', padLP: 1800, arp: 0.016, arpOct: 4, shaker: true },
    chase:   { harm: 'sq',    hv: 0.05, oct: 0,    pad: 0.02,  padW: 'sawtooth', padLP: 1200, arp: 0.014, arpOct: 4 },
    broken:  { harm: 'box',   hv: 0.12, oct: 0,    pad: 0.03,  padW: 'triangle', padLP: 900,  arp: 0.018, arpOct: 2, eerie: true },
    pad:     { harm: 'tri',   hv: 0.08, oct: 0,    pad: 0.02,  padW: 'triangle', padLP: 1600, arp: 0 },
  };
  function harmBelow(f, triad) {
    let best = 0;
    for (const m of [0.25, 0.5, 1, 2, 4]) for (const c of triad) { const h = c * m; if (h < f * 0.94 && h > f * 0.55 && h > best) best = h; }
    return best;
  }
  function richStep(p, i, t, bar, b, root, triad) {
    const R = RICH[p.S.style]; if (!R) return;
    const { spb } = p, L = p.L;
    // メロディのハモリ（和音の中から、メロディのすぐ下の音）とオクターブ上のきらきら
    for (const e of p.lead.ev) if (e.s === i) for (const f of e.f) {
      const d = e.l * spb, h = harmBelow(f, triad);
      if (h) {
        if (R.harm === 'brass') INST.brass(h, t, d, L.harm);
        else if (R.harm === 'box') { if (Math.random() > 0.15) osc('sine', h, t, Math.min(d, 0.8), R.hv, L.harm, { a: 0.003, rel: 0.8, detune: (Math.random() - 0.5) * 60 }); }
        else if (R.harm === 'sq') osc('square', h, t, d * 0.9, R.hv, filt(L.harm, 'lowpass', 2400), { a: 0.01, rel: 0.08, detune: 6 });
        else osc('triangle', h, t, Math.min(d, 0.6), R.hv, L.harm, { a: 0.005, rel: 0.25 });
      }
      if (R.oct) osc('sine', f * 2, t, Math.min(d, 0.4), R.oct, L.oct, { a: 0.004, rel: 0.3 });
    }
    // ストリングス（小節のあたまで和音をのばす。左右に少しずらして広がりを出す）
    if (b === 0 && R.pad) {
      const lp = filt(L.padL, 'lowpass', R.padLP), lp2 = filt(L.padR, 'lowpass', R.padLP);
      const notes = [root * 2, ...triad.map(f => f * 2), triad[0] * 4];
      for (const f of notes) {
        osc(R.padW, f, t, spb * 7.6, R.pad, lp, { a: spb * 1.5, rel: spb * 1.2, detune: -7 });
        osc(R.padW, f, t, spb * 7.6, R.pad, lp2, { a: spb * 1.5, rel: spb * 1.2, detune: 7 });
      }
      if (R.eerie) osc('sine', root * 4 * 1.06, t, spb * 7, R.pad * 0.6, L.padR, { a: spb * 3, rel: spb * 2 }); // 不安なずれた音
    }
    // 16分のアルペジオ
    if (R.arp) for (let h = 0; h < 2; h++) {
      const k = b * 2 + h, f = triad[k % 3] * (R.arpOct * (k % 6 < 3 ? 1 : 2) / 2) ;
      osc('triangle', f, t + h * spb / 2, spb * 0.4, R.arp, k % 2 ? L.arpL : L.arpR, { a: 0.003, rel: 0.12 });
    }
    // シェイカー
    if (R.shaker) { noise(t, 0.03, 0.035, L.arpR, 'highpass', 8000); noise(t + spb / 2, 0.03, 0.02, L.arpR, 'highpass', 8000); }
  }
  function playStep(p, i, t, dest) {
    const { S, spb } = p, bar = Math.floor(i / 8), b = i % 8, ch = CHORD[p.chords[bar]];
    for (const e of p.lead.ev) if (e.s === i) for (const f of e.f) INST[S.leadInst](f, t, e.l * spb, dest);
    const [root, fifth, triad] = ch.map(x => Array.isArray(x) ? x.map(freq) : freq(x));
    if (p.L) richStep(p, i, t, bar, b, root, triad);
    if (S.style === 'xmas') {
      if (b % 2 === 0) INST.pluck(b % 4 === 0 ? root : fifth, t, spb * 2, dest);
      if (b % 4 === 2) for (const f of triad) osc('triangle', f, t, spb * 0.8, 0.07, dest, { a: 0.005, rel: 0.1 });
      INST.sleigh(t, dest, b % 2 ? 0.16 : 0.08);
      if (b === 0 || b === 4) INST.kick(t, filt(dest, 'lowpass', 300));
    } else if (S.style === 'rock') {
      // 死闘っぽいバトルロック：ギャロップするベース・ひずみギター・オルガン・ツーバス
      const intro = bar < 2, phrase = (bar - 2) % 4;
      INST.drive(root, t, spb * 0.45, dest);
      INST.drive(b % 2 ? root * 2 : root, t + spb / 2, spb * 0.45, dest); // ダダッ・ダダッ
      const pc = [root * 2, fifth * 2, root * 4];
      if (intro) INST.gtr([root * 2, fifth * 2], t, spb * 0.4, p.dist, 0.09);
      else if (b === 0 || b === 3 || b === 6) INST.gtr(pc, t, spb * (b === 6 ? 2 : 1.4), p.dist, 0.08);
      else INST.gtr([root * 2, fifth * 2], t, spb * 0.25, p.dist, 0.05); // ブリッジミュート
      if (!intro && (b === 0 || b === 4)) INST.organ(triad[0] * 2, t, spb * 3.6, p.L.padR);
      if (!intro && (b === 0 || b === 4)) INST.organ(triad[2] * 2, t, spb * 3.6, p.L.padL);
      INST.kick(t, dest);
      if (b % 2 === 1 && !intro) INST.kick(t + spb / 2, dest); // ツーバス
      if (b === 2 || b === 6) INST.snare(t, dest);
      INST.hat(t, dest, b % 2 ? 0.07 : 0.13);
      if (phrase === 3 && b >= 4) { INST.tom(b < 6 ? 220 : 140, t, dest); INST.tom(b < 6 ? 180 : 110, t + spb / 2, dest); } // タムまわし
      if (b === 0 && (bar === 2 || phrase === 0)) INST.crash(t, dest);
    } else if (S.style === 'electro') {
      const intro = bar < S.loopFrom;
      // 16分のアルペジオ
      const arp = filt(dest, 'lowpass', 4200);
      for (let h = 0; h < 2; h++) osc('square', triad[(b * 2 + h) % 3] * 4, t + h * spb / 2, spb * 0.35, intro ? 0.025 + bar * 0.01 : 0.03, arp, { a: 0.003, rel: 0.04 });
      if (intro) {
        if (bar === 1) { INST.snare(t, dest); if (b >= 4) INST.snare(t + spb / 2, dest); INST.kick(t, dest); }
        if (bar === 0 && b === 0) INST.crash(t, dest);
      } else {
        // 疾走感のあるアニソン系ロック：4つ打ち・裏のオープンハット・オクターブベース・ギター
        const chorus = bar >= S.loopFrom + 4, pre = bar === S.loopFrom + 3;
        INST.drive(b % 2 ? root * 2 : root, t, spb * 0.8, dest);
        if (b % 2 === 0) INST.kick(t, dest);
        if (b === 2 || b === 6) INST.snare(t, dest);
        if (b % 2 === 1) INST.ohat(t, dest, 0.09); else INST.hat(t, dest, 0.08);
        INST.hat(t + spb / 2, dest, 0.04);
        // 裏で鳴るシンセのコード（キックの間でふくらむ）
        if (b % 2 === 1) for (const f of triad) osc('sawtooth', f * 2, t, spb * 0.7, chorus ? 0.03 : 0.022, filt(dest, 'lowpass', 2600), { a: 0.03, rel: 0.08, detune: (f % 2) * 10 - 5 });
        if (chorus) INST.gtr([root * 2, fifth * 2, root * 4], t, spb * (b % 4 === 0 ? 1.8 : 0.3), p.dist, b % 4 === 0 ? 0.07 : 0.045);
        if (pre && b === 0) INST.riser(t, spb * 8, dest);
        if (pre && b >= 4) { INST.snare(t, dest); INST.snare(t + spb / 2, dest); } // サビ前のスネア連打
        if (b === 0 && (bar === S.loopFrom || bar === S.loopFrom + 4)) INST.crash(t, dest);
      }
    } else if (S.style === 'chase') {
      // 16分で刻むベース・時計のようなチクタク・心臓の鼓動みたいなキック
      INST.drive(root, t, spb * 0.45, dest);
      INST.drive(b % 4 === 3 ? fifth : root, t + spb / 2, spb * 0.45, dest);
      if (b === 0 || b === 1 || b === 4 || b === 5) INST.kick(t, dest);
      if (b === 2 || b === 6) INST.snare(t, dest);
      if (bar % 4 === 3 && b >= 6) INST.snare(t + spb / 2, dest);
      INST.hat(t, dest, 0.1); INST.hat(t + spb / 2, dest, 0.05);
      osc('square', b % 2 ? root * 8 : root * 6, t, 0.03, 0.03, filt(dest, 'highpass', 1200), { a: 0.002, rel: 0.03 }); // チクタク
      if (b === 0) for (const f of triad) osc('sawtooth', f * 2, t, spb * 7.5, 0.02, filt(dest, 'lowpass', 1400), { a: 0.02, rel: 0.1 });
      if (b === 0 && bar === 0) INST.crash(t, dest);
      // 不安をあおる、半音でゆれるストリングスのトレモロ
      for (let h = 0; h < 2; h++) osc('sawtooth', (b % 4 < 2 ? root * 4 : root * 4 * 1.0595), t + h * spb / 2, spb * 0.4, 0.016, filt(p.L.padR, 'lowpass', 2200), { a: 0.01, rel: 0.04 });
      if (b === 6) INST.tom(120, t, dest);
    } else if (S.style === 'broken') {
      // 低いうなり・遠くでなる鐘・レコードのノイズ
      if (b === 0) {
        INST.pad(root / 2, t, spb * 8, dest);
        osc('sawtooth', root / 2, t, spb * 8, 0.035, filt(dest, 'lowpass', 220), { a: 0.8, rel: 1, detune: 12 });
        for (const f of triad) osc('sine', f, t, spb * 7, 0.05, dest, { a: 0.9, rel: 1, detune: (Math.random() - 0.5) * 30 });
      }
      if (b === 0 && bar % 2 === 0) { // ゴーン…
        osc('sine', root, t, 2.5, 0.22, dest, { a: 0.005, rel: 2.5, detune: -20 });
        osc('sine', root * 2.76, t, 1.2, 0.06, dest, { a: 0.005, rel: 1.5 });
      }
      if (b === 4) INST.kick(t, filt(dest, 'lowpass', 160));
      if (Math.random() < 0.5) noise(t + Math.random() * spb, 0.02, 0.05, dest, 'highpass', 3000); // パチパチ
      if (b === 0 && Math.random() < 0.3) noise(t, spb * 6, 0.04, dest, 'bandpass', 500); // 風
    } else if (S.style === 'march') {
      const intro = bar < (S.loopFrom || 0);
      if (intro) {
        // 勝利のファンファーレ風：金管の和音・ティンパニ・シンバル
        for (const e of p.lead.ev) if (e.s === i && e.f.length === 1) { // メロディの下に金管の和音を重ねる
          const f = e.f[0], d = e.l * spb;
          for (const c of triad) for (const m of [0.5, 1]) { const h = c * m; if (h < f * 0.8 && h > f * 0.4) INST.brass(h, t, d, p.L.padL); }
        }
        if (b === 0) INST.timp(root, t, dest, 0.7);
        if (b === 4) INST.timp(fifth, t, dest, 0.5);
        if (bar === 1 && b >= 2 && b < 4) { INST.timp(root, t, dest, 0.35); INST.timp(root, t + spb / 2, dest, 0.4); } // ロール
        if (b === 0 && (bar === 0 || bar === 2)) INST.crash(t, dest);
        if (bar === 1 && b === 4) { INST.crash(t, dest); INST.timp(root, t, dest, 0.9); }
        if (bar === 3 && b >= 4) { INST.snare(t, dest); INST.snare(t + spb / 2, dest); }
        if (b === 0) for (const f of triad) osc('square', f * 2, t, spb * 3, 0.03, filt(dest, 'lowpass', 2200), { a: 0.005, rel: 0.2 });
        if (b % 2 === 0) INST.drive(root, t, spb * 1.5, dest);
      } else {
        INST.pluck(b % 4 === 0 ? root : fifth, t, spb, dest);
        if (b % 2 === 1) for (const f of triad) osc('square', f * 2, t, spb * 0.6, 0.025, filt(dest, 'lowpass', 2000), { a: 0.005, rel: 0.05 });
        if (b === 0 || b === 4) INST.kick(t, dest);
        if (b === 2 || b === 6) INST.snare(t, dest);
        if (b === 7) INST.snare(t + spb / 2, dest);
        INST.hat(t, dest, 0.07);
        if (b === 0 && bar === S.loopFrom) INST.crash(t, dest);
        if (b === 0) INST.timp(root, t, dest, 0.35);
        if (b % 2 === 0) osc('sine', triad[(b / 2) % 3] * 8, t, 0.08, 0.04, p.L.arpL, { a: 0.002, rel: 0.4 }); // グロッケン
      }
    } else {
      if (b === 0) { INST.pad(root, t, spb * 8, dest); for (const f of triad) INST.pad(f * 2, t, spb * 8, dest); }
      if (b % 2 === 0) osc('sine', triad[(b / 2) % 3] * 4, t, 0.1, 0.05, dest, { a: 0.005, rel: 0.5 }); // きらきら
    }
  }
  function tick() {
    if (!cur || !ctx) return;
    if (cur.next < ctx.currentTime - 0.1) cur.next = ctx.currentTime + 0.05; // 裏にいた間の分はとばす
    while (cur.next < ctx.currentTime + 0.15) {
      playStep(cur, cur.step, cur.next, cur.bus);
      cur.step = cur.step + 1 >= cur.len ? (cur.S.loopFrom || 0) * 8 : cur.step + 1;
      cur.next += cur.spb;
    }
  }
  function stopCur(fadeSec = 0.6) {
    if (!cur) return;
    const bus = cur.bus, t = ctx.currentTime;
    bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(bus.gain.value, t);
    bus.gain.linearRampToValueAtTime(0, t + fadeSec);
    setTimeout(() => bus.disconnect(), fadeSec * 1000 + 600);
    cur = null; curName = null;
  }

  return {
    play(name, fadeSec = 0.6) {
      if (!setup()) return;
      if (curName === name) return;
      stopCur(fadeSec);
      if (!name) return;
      cur = prepare(name); curName = name;
      cur.bus = ctx.createGain(); cur.bus.gain.value = cur.S.vol; cur.bus.connect(out); cur.bus.connect(revIn);
      const lay = (pan, vol = 1) => {
        const g = ctx.createGain(); g.gain.value = vol;
        if (ctx.createStereoPanner) { const sp = ctx.createStereoPanner(); sp.pan.value = pan; g.connect(sp).connect(cur.bus); } else g.connect(cur.bus);
        return g;
      };
      cur.L = { harm: lay(0.35), oct: lay(-0.3), padL: lay(-0.6), padR: lay(0.6), arpL: lay(-0.45), arpR: lay(0.45) };
      // ひずみ（ギター用）：曲ごとに1つだけ
      const ws = ctx.createWaveShaper(), cv = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; cv[i] = (1 + 18) * x / (1 + 18 * Math.abs(x)); }
      ws.curve = cv; ws.oversample = '2x';
      const gl = ctx.createGain(); gl.gain.value = 0.32;
      ws.connect(newFilt(gl, 'lowpass', 3200)); gl.connect(lay(-0.2)); gl.connect(lay(0.2));
      cur.dist = ws;
      cur.next = ctx.currentTime + 0.08;
      if (!timer) timer = setInterval(tick, 30);
      tick();
    },
    stop(fadeSec = 0.6) { if (ctx) stopCur(fadeSec); },
    get name() { return curName; },
    get muted() { return muted; },
    setMuted(m) {
      muted = m;
      try { localStorage.setItem('kei-xmas-bgm-off', m ? '1' : '0'); } catch (e) { /* noop */ }
      if (out) { const t = ctx.currentTime; out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(m ? 0 : 0.22, t + 0.2); }
    },
  };
}
