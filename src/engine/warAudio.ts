import { createRng, TOTAL_DURATION_SEC, WAR_EVENTS, WarEvent } from './warTimeline';

function createNoiseBuffer(ctx: BaseAudioContext, seconds = 3.0): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  const rng = createRng(88421);
  let lastOut = 0;
  for (let i = 0; i < length; i++) {
    const white = rng() * 2 - 1;
    lastOut = (lastOut + 0.08 * white) / 1.08;
    data[i] = white * 0.72 + lastOut * 1.3;
  }
  return buffer;
}

function createStereoPanner(ctx: BaseAudioContext, xNorm: number): StereoPannerNode | GainNode {
  if (typeof ctx.createStereoPanner === 'function') {
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.85, Math.min(0.85, (xNorm - 0.5) * 1.5));
    return pan;
  }
  return ctx.createGain();
}

export function scheduleWarEventAudio(
  ctx: BaseAudioContext,
  dest: AudioNode,
  noiseBuffer: AudioBuffer,
  ev: WarEvent,
  when: number
): void {
  if (when < -0.5) return;
  const t = Math.max(0, when);
  const pan = createStereoPanner(ctx, ev.x);
  pan.connect(dest);
  const vol = Math.min(1.15, Math.max(0.2, ev.intensity * 0.72));

  switch (ev.type) {
    case 'intro_boom': {
      // Deep cinematic trailer impact boom (non-vocal)
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(115, t);
      sub.frequency.exponentialRampToValueAtTime(26, t + 1.1);
      sg.gain.setValueAtTime(0.001, t);
      sg.gain.linearRampToValueAtTime(vol * 0.9, t + 0.02);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 1.35);
      sub.connect(sg);
      sg.connect(pan);
      sub.start(t);
      sub.stop(t + 1.4);

      const whoosh = ctx.createBufferSource();
      whoosh.buffer = noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, t);
      lp.frequency.exponentialRampToValueAtTime(90, t + 1.0);
      const wg = ctx.createGain();
      wg.gain.setValueAtTime(vol * 0.55, t);
      wg.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
      whoosh.connect(lp);
      lp.connect(wg);
      wg.connect(pan);
      whoosh.start(t, 0.1, 1.15);
      break;
    }

    case 'punch_impact': {
      // Heavy kinetic strike impact (sub punch + crisp shockwave slap)
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(175, t);
      sub.frequency.exponentialRampToValueAtTime(36, t + 0.19);
      sg.gain.setValueAtTime(vol * 0.85, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      sub.connect(sg);
      sg.connect(pan);
      sub.start(t);
      sub.stop(t + 0.24);

      const snap = ctx.createBufferSource();
      snap.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1050, t);
      bp.Q.value = 0.8;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(vol * 0.65, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      snap.connect(bp);
      bp.connect(ng);
      ng.connect(pan);
      snap.start(t, (ev.id * 0.17) % 1.4, 0.13);
      break;
    }

    case 'dash_whoosh': {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(320, t);
      bp.frequency.exponentialRampToValueAtTime(1500, t + 0.22);
      bp.frequency.exponentialRampToValueAtTime(400, t + 0.48);
      bp.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol * 0.42, t + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      src.connect(bp);
      bp.connect(g);
      g.connect(pan);
      src.start(t, 0.25, 0.52);
      break;
    }

    case 'big_bomb':
    case 'explosion': {
      const isBig = ev.type === 'big_bomb';
      const dur = isBig ? 2.4 : 1.55;

      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(isBig ? 105 : 130, t);
      sub.frequency.exponentialRampToValueAtTime(22, t + (isBig ? 0.65 : 0.38));
      subGain.gain.setValueAtTime(0.001, t);
      subGain.gain.linearRampToValueAtTime(vol * (isBig ? 0.95 : 0.7), t + 0.015);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + (isBig ? 0.85 : 0.5));
      sub.connect(subGain);
      subGain.connect(pan);
      sub.start(t);
      sub.stop(t + 0.9);

      const crack = ctx.createBufferSource();
      crack.buffer = noiseBuffer;
      const crackFilter = ctx.createBiquadFilter();
      crackFilter.type = 'bandpass';
      crackFilter.frequency.setValueAtTime(isBig ? 750 : 1100, t);
      crackFilter.Q.value = 0.7;
      const crackGain = ctx.createGain();
      crackGain.gain.setValueAtTime(vol * 0.85, t);
      crackGain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      crack.connect(crackFilter);
      crackFilter.connect(crackGain);
      crackGain.connect(pan);
      crack.start(t, (ev.id * 0.13) % 1.5, 0.28);

      const tail = ctx.createBufferSource();
      tail.buffer = noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(isBig ? 950 : 750, t);
      lp.frequency.exponentialRampToValueAtTime(75, t + dur);
      const tailGain = ctx.createGain();
      tailGain.gain.setValueAtTime(0.001, t);
      tailGain.gain.linearRampToValueAtTime(vol * (isBig ? 0.95 : 0.65), t + 0.03);
      tailGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      tail.connect(lp);
      lp.connect(tailGain);
      tailGain.connect(pan);
      tail.start(t, (ev.id * 0.27) % 1.2, dur + 0.05);
      break;
    }

    case 'artillery_whistle': {
      const dur = Math.max(0.5, ev.duration);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1650, t);
      osc.frequency.exponentialRampToValueAtTime(360, t + dur);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol * 0.16, t + dur * 0.65);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(pan);
      osc.start(t);
      osc.stop(t + dur + 0.02);

      const air = ctx.createBufferSource();
      air.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400, t);
      bp.frequency.exponentialRampToValueAtTime(480, t + dur);
      bp.Q.value = 3.0;
      const airGain = ctx.createGain();
      airGain.gain.setValueAtTime(0.001, t);
      airGain.gain.linearRampToValueAtTime(vol * 0.18, t + dur * 0.75);
      airGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      air.connect(bp);
      bp.connect(airGain);
      airGain.connect(pan);
      air.start(t, 0.2, dur + 0.02);
      break;
    }

    case 'gun_burst': {
      const shots = 6;
      const spacing = 0.095;
      for (let i = 0; i < shots; i++) {
        const st = t + i * spacing;
        const shot = ctx.createBufferSource();
        shot.buffer = noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1350 + (i % 3) * 180, st);
        bp.Q.value = 0.85;
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol * 0.42, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.075);
        shot.connect(bp);
        bp.connect(g);
        g.connect(pan);
        shot.start(st, (i * 0.19) % 1.5, 0.085);

        const punch = ctx.createOscillator();
        const pg = ctx.createGain();
        punch.type = 'triangle';
        punch.frequency.setValueAtTime(190, st);
        punch.frequency.exponentialRampToValueAtTime(55, st + 0.055);
        pg.gain.setValueAtTime(vol * 0.24, st);
        pg.gain.exponentialRampToValueAtTime(0.001, st + 0.06);
        punch.connect(pg);
        pg.connect(pan);
        punch.start(st);
        punch.stop(st + 0.065);
      }
      break;
    }

    case 'tank_shot': {
      const thump = ctx.createOscillator();
      const tg = ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(155, t);
      thump.frequency.exponentialRampToValueAtTime(30, t + 0.45);
      tg.gain.setValueAtTime(vol * 0.9, t);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      thump.connect(tg);
      tg.connect(pan);
      thump.start(t);
      thump.stop(t + 0.58);

      const blast = ctx.createBufferSource();
      blast.buffer = noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1800, t);
      lp.frequency.exponentialRampToValueAtTime(140, t + 0.85);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(vol * 0.78, t);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      blast.connect(lp);
      lp.connect(bg);
      bg.connect(pan);
      blast.start(t, 0.1, 0.95);
      break;
    }

    case 'sniper_shot': {
      const crack = ctx.createBufferSource();
      crack.buffer = noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(900, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol * 0.65, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      crack.connect(hp);
      hp.connect(g);
      g.connect(pan);
      crack.start(t, 0.4, 0.38);

      const whip = ctx.createOscillator();
      const wg = ctx.createGain();
      whip.type = 'sawtooth';
      whip.frequency.setValueAtTime(1800, t);
      whip.frequency.exponentialRampToValueAtTime(220, t + 0.12);
      wg.gain.setValueAtTime(vol * 0.28, t);
      wg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      whip.connect(wg);
      wg.connect(pan);
      whip.start(t);
      whip.stop(t + 0.15);
      break;
    }

    case 'cream_mortar': {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(195, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.25);
      g.gain.setValueAtTime(vol * 0.7, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(pan);
      osc.start(t);
      osc.stop(t + 0.3);

      const hiss = ctx.createBufferSource();
      hiss.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200, t);
      bp.frequency.exponentialRampToValueAtTime(550, t + 0.45);
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(vol * 0.3, t);
      hg.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      hiss.connect(bp);
      bp.connect(hg);
      hg.connect(pan);
      hiss.start(t, 0.3, 0.5);
      break;
    }

    case 'siren': {
      const dur = ev.duration;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      lp.type = 'lowpass';
      lp.frequency.value = 820;

      osc.frequency.setValueAtTime(380, t);
      osc.frequency.linearRampToValueAtTime(710, t + dur * 0.38);
      osc.frequency.linearRampToValueAtTime(390, t + dur * 0.75);
      osc.frequency.linearRampToValueAtTime(640, t + dur * 0.95);

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol * 0.14, t + 0.8);
      g.gain.setValueAtTime(vol * 0.14, t + dur - 1.0);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);

      osc.connect(lp);
      lp.connect(g);
      g.connect(pan);
      osc.start(t);
      osc.stop(t + dur + 0.05);
      break;
    }

    case 'jet_flyby': {
      const dur = ev.duration;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.1;
      bp.frequency.setValueAtTime(1600, t);
      bp.frequency.exponentialRampToValueAtTime(260, t + dur);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol * 0.55, t + dur * 0.45);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);

      src.connect(bp);
      bp.connect(g);
      if (typeof ctx.createStereoPanner === 'function') {
        const dynPan = ctx.createStereoPanner();
        const startPan = ev.x < 0.5 ? -0.9 : 0.9;
        dynPan.pan.setValueAtTime(startPan, t);
        dynPan.pan.linearRampToValueAtTime(-startPan, t + dur);
        g.connect(dynPan);
        dynPan.connect(dest);
      } else {
        g.connect(dest);
      }
      src.start(t, 0, dur + 0.05);
      break;
    }

    case 'heli_pass': {
      const dur = ev.duration;
      const pulses = Math.floor(dur * 11);
      for (let i = 0; i < pulses; i++) {
        const pt = t + i * (1 / 11);
        const blade = ctx.createBufferSource();
        blade.buffer = noiseBuffer;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 210;
        const bg = ctx.createGain();
        const env = Math.sin((i / pulses) * Math.PI);
        bg.gain.setValueAtTime(vol * 0.25 * env, pt);
        bg.gain.exponentialRampToValueAtTime(0.001, pt + 0.07);
        blade.connect(lp);
        lp.connect(bg);
        bg.connect(pan);
        blade.start(pt, (i * 0.07) % 1.5, 0.075);
      }
      break;
    }

    case 'pole_clash': {
      for (const offset of [0, 0.45, 0.95]) {
        const ct = t + offset;
        const metal = ctx.createOscillator();
        const mg = ctx.createGain();
        metal.type = 'triangle';
        metal.frequency.setValueAtTime(1180, ct);
        metal.frequency.exponentialRampToValueAtTime(410, ct + 0.24);
        mg.gain.setValueAtTime(vol * 0.32, ct);
        mg.gain.exponentialRampToValueAtTime(0.001, ct + 0.28);
        metal.connect(mg);
        mg.connect(pan);
        metal.start(ct);
        metal.stop(ct + 0.3);
      }
      break;
    }

    case 'cheese_surge': {
      const dur = 4.2;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(55, t);
      osc.frequency.linearRampToValueAtTime(73.4, t + dur);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(180, t);
      lp.frequency.linearRampToValueAtTime(420, t + dur * 0.6);
      lp.frequency.linearRampToValueAtTime(140, t + dur);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol * 0.28, t + 1.1);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(lp);
      lp.connect(g);
      g.connect(pan);
      osc.start(t);
      osc.stop(t + dur + 0.05);
      break;
    }
  }
}

export class WarLiveAudioPlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambienceSrc: AudioBufferSourceNode | null = null;
  private triggeredEventIds = new Set<number>();
  private lastTime = -1;
  private muted = false;
  private volume = 0.85;

  private ensureContext(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.ratio.value = 6;
      comp.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = createNoiseBuffer(this.ctx, 3.0);
    }
  }

  public async resume(): Promise<void> {
    this.ensureContext();
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    this.startAmbience();
  }

  private startAmbience(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.ambienceSrc) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 140;

    const g = this.ctx.createGain();
    g.gain.value = 0.16;

    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start();
    this.ambienceSrc = src;
  }

  public stopAmbience(): void {
    if (this.ambienceSrc) {
      try {
        this.ambienceSrc.stop();
      } catch {
        // ignore
      }
      this.ambienceSrc.disconnect();
      this.ambienceSrc = null;
    }
  }

  public resetSeek(): void {
    this.triggeredEventIds.clear();
    this.lastTime = -1;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.03);
    }
  }

  public setVolume(v: number): void {
    this.volume = v;
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03);
    }
  }

  public update(playbackSec: number, isPlaying: boolean): void {
    if (!isPlaying) {
      this.stopAmbience();
      return;
    }
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.startAmbience();

    if (this.lastTime >= 0 && Math.abs(playbackSec - this.lastTime) > 1.2) {
      this.triggeredEventIds.clear();
    }
    this.lastTime = playbackSec;

    const lookahead = 0.25;
    const now = this.ctx.currentTime;

    for (let i = 0; i < WAR_EVENTS.length; i++) {
      const ev = WAR_EVENTS[i];
      if (ev.time < playbackSec - 0.15) continue;
      if (ev.time > playbackSec + lookahead) break;
      if (this.triggeredEventIds.has(ev.id)) continue;

      this.triggeredEventIds.add(ev.id);
      const offset = Math.max(0, ev.time - playbackSec);
      scheduleWarEventAudio(this.ctx, this.masterGain, this.noiseBuffer, ev, now + offset);
    }
  }

  public dispose(): void {
    this.stopAmbience();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export async function renderFullWarAudioBuffer(
  durationSec = TOTAL_DURATION_SEC,
  sampleRate = 44100
): Promise<AudioBuffer> {
  const totalSamples = Math.floor(durationSec * sampleRate);
  const offline = new OfflineAudioContext(2, totalSamples, sampleRate);

  const comp = offline.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.ratio.value = 6;

  const master = offline.createGain();
  master.gain.value = 0.88;
  comp.connect(master);
  master.connect(offline.destination);

  const noiseBuffer = createNoiseBuffer(offline, 3.0);

  const amb = offline.createBufferSource();
  amb.buffer = noiseBuffer;
  amb.loop = true;
  const ambLp = offline.createBiquadFilter();
  ambLp.type = 'lowpass';
  ambLp.frequency.value = 140;
  const ambGain = offline.createGain();
  ambGain.gain.setValueAtTime(0.16, 0);
  ambGain.gain.setValueAtTime(0.16, Math.max(0, durationSec - 2));
  ambGain.gain.linearRampToValueAtTime(0.01, durationSec);
  amb.connect(ambLp);
  ambLp.connect(ambGain);
  ambGain.connect(comp);
  amb.start(0);
  amb.stop(durationSec);

  for (const ev of WAR_EVENTS) {
    if (ev.time < durationSec) {
      scheduleWarEventAudio(offline, comp, noiseBuffer, ev, ev.time);
    }
  }

  return offline.startRendering();
}

export function audioBufferToWavBytes(buffer: AudioBuffer): Uint8Array {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const dataSize = length * numChannels * bytesPerSample;
  const wav = new ArrayBuffer(44 + dataSize);
  const view = new DataView(wav);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Uint8Array(wav);
}
