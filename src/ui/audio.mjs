// Plays the game's music and sound effects from the imported ROM (m4a data, src/rom/m4a.mjs) with Web Audio.
// The sequencer runs as the GBA does: once a frame (59.73 Hz) the tempo (BPM) is added to a counter and every 150 of
// it is one tick (24 a quarter note), so a tempo of 150 is 60 ticks a second.
// Vibrato (MOD / LFOS / LFODL / MODT) runs as m4a's LFO does, once a tick (Track.lfo in src/rom/m4a.mjs): pitch by
// modM / 16 semitones (TrkVolPitSet: 16 × modM in 1/256 semitones), volume by (modM + 128) / 128, pan by modM.
// Reverb: a song whose header reverb byte has bit 7 set feeds its DirectSound channels back one mixing frame later at
// level / 128 (m4a mixes the buffer from the previous frame into the new one); PSG channels stay dry, as on the GBA.
// Approximations (labelled): envelopes are turned into Web Audio ramps from their per-frame rules; the reverb is a
// feedback delay of one frame (the GBA's averages the two stereo samples); the GBA's 8-bit mixing / channel limits are
// not reproduced; fixed-pitch samples play at 13379 Hz.
import { songHeader, resolveVoice, sample, wave, Track } from '../rom/m4a.mjs';

const FRAME = 1 / 59.7275, MIXER_RATE = 13379;

export function createAudio({ getRom, getTable, getSource = null, prefs, context = null }) { // getSource(game): { rom, table } of BN5 / BN4 for their own sounds
  let ctx = null, music = null, musicId = null, gainM = null, gainS = null, asleep = false, fading = null, last = null;
  const sfx = new Set(), buffers = new WeakMap();

  function ensure() {
    if (ctx) { if (ctx.state !== 'running' && ctx.resume && !asleep) ctx.resume()?.catch?.(() => {}); return ctx; }
    if (context) { ctx = context; gainM = ctx.createGain(); gainS = ctx.createGain(); gainM.connect(ctx.destination); gainS.connect(ctx.destination); setVolumes(); return ctx; }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return null;
    ctx = new AC();
    gainM = ctx.createGain(); gainS = ctx.createGain();
    gainM.connect(ctx.destination); gainS.connect(ctx.destination);
    setVolumes();
    setInterval(pump, 25);
    return ctx;
  }
  function setVolumes() {
    if (!ctx) return;
    gainM.gain.value = (prefs.music ?? 70) / 100 * 0.35;
    gainS.gain.value = (prefs.sfx ?? 80) / 100 * 0.45;
  }

  function bufferFor(rom, ptr, kind) {
    let m = buffers.get(rom); if (!m) buffers.set(rom, m = new Map());
    const k = kind + ':' + ptr; if (m.has(k)) return m.get(k);
    let b = null;
    if (kind === 'ds') {
      const s = sample(rom, ptr);
      if (s) { b = ctx.createBuffer(1, s.data.length, Math.min(96000, Math.max(3000, s.freq || MIXER_RATE))); b.copyToChannel(s.data, 0); b.meta = s; }
    } else if (kind === 'wave') {
      const w = wave(rom, ptr); b = ctx.createBuffer(1, 32, 32 * 440); b.copyToChannel(w, 0);
    }
    m.set(k, b); return b;
  }
  let noise = null; const duty = {};
  function noiseBuffer() {
    if (noise) return noise;
    noise = ctx.createBuffer(1, 32768, 32768); const d = noise.getChannelData(0); let r = 0x4000;
    for (let i = 0; i < d.length; i++) { const bit = (r ^ (r >> 1)) & 1; r = (r >> 1) | (bit << 14); d[i] = bit ? 0.6 : -0.6; } // 15-bit LFSR
    return noise;
  }
  function dutyBuffer(n) { // 8 steps a period at 440 Hz: 1, 2, 4 or 6 high (12.5 / 25 / 50 / 75 %)
    const k = 'pulse' + n; if (duty[k]) return duty[k];
    const b = ctx.createBuffer(1, 8, 8 * 440), d = b.getChannelData(0), high = [1, 2, 4, 6][n];
    for (let i = 0; i < 8; i++) d[i] = i < high ? 1 : -1;
    return (duty[k] = b);
  }
  const hz = key => 440 * Math.pow(2, (key - 69) / 12);

  // One playing song (music or a sound effect).
  class Song {
    constructor(rom, id, out, { loop, table = getTable() }) {
      const h = songHeader(rom, table, id);
      this.ok = !!h; if (!h) return;
      Object.assign(this, { rom, h, out, loop, tempo: 150, acc: 0, t: ctx.currentTime + 0.05, stopped: false, live: new Set() });
      this.ds = out; // DirectSound bus: through the reverb when the song asks for one
      if (h.reverb & 0x80 && (h.reverb & 0x7F)) {
        const bus = ctx.createGain(), delay = ctx.createDelay(0.1), fb = ctx.createGain();
        delay.delayTime.value = FRAME; fb.gain.value = (h.reverb & 0x7F) / 128;
        bus.connect(out); bus.connect(delay); delay.connect(fb); fb.connect(delay); fb.connect(out);
        this.ds = bus; this.fx = [bus, delay, fb];
      }
      const chain = to => { const panner = ctx.createStereoPanner(), gain = ctx.createGain(); gain.connect(panner); panner.connect(to); return { gain, panner }; };
      this.tracks = h.tracks.map(p => { const T = new Track(rom, p); T.notes = []; T.ch = [chain(this.ds), chain(out)]; T.gain = T.ch[0].gain; T.gainP = T.ch[1].gain; return T; }); // [DirectSound, PSG]
      this.tracks.forEach(T => this.control(T));
    }
    stop() { this.stopped = true; for (const n of this.live) this.release(n, ctx.currentTime, true); for (const T of this.tracks || []) for (const c of T.ch) { try { c.panner.disconnect(); } catch {} } for (const n of this.fx || []) { try { n.disconnect(); } catch {} } }
    get finished() { return this.tracks.every(T => T.done) && this.live.size === 0; }
    advance(until) {
      const on = {
        tempo: bpm => { this.tempo = bpm; },
        loop: () => { if (!this.loop) this.tracks.forEach(T => { T.done = true; }); },
        note: (T, key, vel, len) => this.note(T, key, vel, len),
        off: (T, key) => { for (const n of [...T.notes]) if (n.tie && (key == null || n.key === key)) this.release(n, this.t); },
        control: T => this.control(T),
      };
      while (!this.stopped && this.t < until && !this.tracks.every(T => T.done)) {
        this.acc += this.tempo;
        while (this.acc >= 150) {
          this.acc -= 150;
          for (const T of this.tracks) { for (const n of [...T.notes]) if (n.ticks != null && --n.ticks <= 0) this.release(n, this.t); T.step(on); if (T.lfo()) this.control(T); }
        }
        this.t += FRAME;
      }
    }
    control(T) {
      const m = T.mod ? T.modM : 0, at = Math.max(this.t, ctx.currentTime);
      const v = T.vol / 127 * (T.modT === 1 ? Math.max(0, m + 128) / 128 : 1);
      const pan = Math.max(-1, Math.min(1, (T.pan - 64 + (T.modT === 2 ? m : 0)) / 64));
      for (const c of T.ch) { c.gain.gain.setValueAtTime(v, at); c.panner.pan.setValueAtTime(pan, at); }
      const cents = this.cents(T);
      for (const n of T.notes) if (n.src && !n.fixed) n.src.detune.setValueAtTime(cents, at);
    }
    cents(T) { return ((T.bend - 64) / 64) * T.bendRange * 100 + (T.tune - 64) * 100 / 64 + (T.modT === 0 && T.mod ? T.modM * 100 / 16 : 0); }
    note(T, key, vel, len) {
      const { v, key: k, fixedKey } = resolveVoice(this.rom, this.h.voices, T.voice, key);
      const kind = v.type & 7, fixed = (v.type & 8) !== 0 && kind === 0;
      const playKey = (fixedKey ? k : key) + T.keyShift, at = Math.max(this.t, ctx.currentTime);
      let src;
      if (kind === 0) {
        const b = bufferFor(this.rom, v.ptr, 'ds'); if (!b) return;
        src = ctx.createBufferSource(); src.buffer = b;
        if (b.meta.loop) { src.loop = true; src.loopStart = b.meta.loopStart / b.sampleRate; src.loopEnd = b.meta.data.length / b.sampleRate; }
        src.playbackRate.value = fixed ? MIXER_RATE / b.sampleRate : Math.pow(2, (playKey - 60) / 12);
      } else if (kind === 1 || kind === 2) {
        src = ctx.createBufferSource(); src.buffer = dutyBuffer(v.ptr & 3); src.loop = true; src.playbackRate.value = hz(playKey) / 440; // the GBA's 8-step pulse, not band-limited
      } else if (kind === 3) {
        const b = bufferFor(this.rom, v.ptr, 'wave'); src = ctx.createBufferSource(); src.buffer = b; src.loop = true;
        src.playbackRate.value = hz(playKey) / 440;
      } else if (kind === 4) {
        src = ctx.createBufferSource(); src.buffer = noiseBuffer(); src.loop = true; src.playbackRate.value = Math.pow(2, (playKey - 60) / 24);
      } else return;
      if (!fixed && src.detune) src.detune.value = this.cents(T);
      const env = ctx.createGain(), peak = (vel / 127) * (kind === 0 ? 1 : 0.5);
      env.gain.setValueAtTime(0, at);
      const psg = kind !== 0;
      // attack / decay / sustain (per-frame rules → ramps)
      const aT = psg ? v.attack * 15 * FRAME : (v.attack >= 255 ? 0 : Math.ceil(255 / Math.max(1, v.attack)) * FRAME);
      const sus = psg ? (v.sustain & 15) / 15 : v.sustain / 255;
      env.gain.linearRampToValueAtTime(peak, at + Math.max(0.002, aT));
      if (psg) { if (v.decay) env.gain.linearRampToValueAtTime(peak * sus, at + aT + v.decay * (15 - (v.sustain & 15)) * FRAME); else env.gain.setValueAtTime(peak * (v.decay ? sus : 1), at + aT); }
      else if (v.decay && v.decay < 255) env.gain.setTargetAtTime(peak * sus, at + aT, -FRAME / Math.log(v.decay / 256));
      src.connect(env); env.connect(psg ? T.gainP : T.gain); // PSG channels skip the reverb
      src.start(at);
      const n = { src, env, key, tie: len == null, ticks: len, psg, v, peak, fixed, T };
      T.notes.push(n); this.live.add(n);
      src.onended = () => { this.live.delete(n); try { env.disconnect(); } catch {} };
    }
    release(n, when, hard) {
      const T = n.T; T.notes.splice(T.notes.indexOf(n) >>> 0, 1);
      const at = Math.max(when, ctx.currentTime), g = n.env.gain;
      g.cancelScheduledValues(at);
      const r = n.v.release, tail = hard ? 0.01 : n.psg ? Math.max(0.01, r * 15 * FRAME) : (r === 0 ? 0.01 : Math.min(3, -4 * FRAME / Math.log(Math.max(1, r) / 256)));
      g.setTargetAtTime(0, at, Math.max(0.003, tail / 4));
      try { n.src.stop(at + tail + 0.05); } catch {}
    }
  }

  function pump(to) {
    if (!ctx) return;
    const until = to ?? ctx.currentTime + 0.25;
    if (music) { music.advance(until); if (music.finished) music = null; }
    for (const s of sfx) { s.advance(until); if (s.finished || s.stopped) sfx.delete(s); }
  }

  return {
    unlock: ensure,
    pump,
    available: () => !!(getRom() && getTable()),
    setVolumes() { setVolumes(); if ((prefs.music ?? 70) && !music && last) this.playMusic(...last); }, // F115: raised from 0, the place's song starts
    // F115: the phone's screen off or another app in front: the clock stops where it is, and goes on from there on return
    // (left running, the throttled sequencer fell behind and played its missed notes in one burst).
    sleep(on) { asleep = !!on; if (!ctx) return; if (on) ctx.suspend?.()?.catch?.(() => {}); else ctx.resume?.()?.catch?.(() => {}); },
    playMusic(id, game = 'bn6') { // game: whose song table the number is from; another game's song needs that ROM
      const key = id == null ? null : game + ':' + id;
      last = id == null ? null : [id, game];
      if (musicId === key && music && !fading) return; // the same song running on is not restarted
      if (fading) { clearTimeout(fading); fading = null; if (gainM) { gainM.gain.cancelScheduledValues(ctx.currentTime); setVolumes(); } } // a new song never starts under the old one's fade
      musicId = key; music?.stop(); music = null;
      if (id == null || !(prefs.music ?? 70) || !ensure()) return;
      const src = game === 'bn6' ? { rom: getRom(), table: getTable() } : getSource?.(game);
      if (!src?.rom) return;
      const s = new Song(src.rom, id, gainM, { loop: true, ...(game === 'bn6' ? {} : { table: src.table }) }); if (s.ok) music = s;
    },
    stopMusic() { last = null; if (fading) { clearTimeout(fading); fading = null; gainM.gain.cancelScheduledValues(ctx.currentTime); setVolumes(); } musicId = null; music?.stop(); music = null; },
    fadeOutMusic(sec = 1) { // a story transition: the music fades out, then stops; the volume comes back for the next song
      if (!ctx || !music) { this.stopMusic(); return; }
      const g = gainM.gain, v = g.value, t = ctx.currentTime, M = music; g.cancelScheduledValues(t); g.setValueAtTime(v, t); g.linearRampToValueAtTime(0, t + sec);
      last = null; clearTimeout(fading); fading = setTimeout(() => { fading = null; if (music === M) { musicId = null; music.stop(); music = null; } g.cancelScheduledValues(ctx.currentTime); setVolumes(); }, sec * 1000 + 30);
    },
    node: () => ({ ctx, out: [gainM, gainS] }), // checks: record what is heard
    nowPlaying: () => music ? musicId : null, // 'game:song' of the music playing (checks)
    play(id, game = 'bn6') { // game: whose sound table the number is from ('bn6', 'bn5', 'bn4'); nothing plays without that ROM
      if (id == null) return;
      const src = game === 'bn6' ? { rom: getRom(), table: getTable() } : getSource?.(game);
      if (!(prefs.sfx ?? 80) || !ensure() || !src?.rom || !src.table) return;
      for (const s of sfx) if (s.h?.id === id && s.rom === src.rom && ctx.currentTime - s.started < 0.03) return; // the same effect twice in a frame
      const s = new Song(src.rom, id, gainS, { loop: false, table: src.table }); if (!s.ok) return;
      s.started = ctx.currentTime; sfx.add(s);
      if (sfx.size > 12) { const first = sfx.values().next().value; first.stop(); sfx.delete(first); }
    },
  };
}

// Renders a song to an AudioBuffer (checks and tests): OfflineAudioContext, the same sequencer.
export async function renderSong(rom, table, id, seconds = 8, rate = 32768) {
  const ctx = new OfflineAudioContext(2, Math.ceil(rate * seconds), rate);
  const a = createAudio({ getRom: () => rom, getTable: () => table, prefs: { music: 100, sfx: 100 }, context: ctx });
  if (id < 0x64) a.playMusic(id); else a.play(id);
  a.pump(seconds);
  return ctx.startRendering();
}
