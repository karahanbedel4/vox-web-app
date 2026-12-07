export type AlarmSoundType = 'chime' | 'bell' | 'digital' | 'soft' | 'piano';

const SAMPLE_RATE = 44100;

// Tiny 45ms silent PCM WAV (8kHz, 8-bit mono) for unlocking HTMLAudioElement inside user gestures
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

let sharedAudioCtx: AudioContext | null = null;
let persistentAlarmAudio: HTMLAudioElement | null = null;
let persistentChimeAudio: HTMLAudioElement | null = null;
let htmlAudioUnlocked = false;
let webAudioUnlocked = false;
let listenersInstalled = false;
let isAlarmCurrentlyPlaying = false;

interface PendingAlarm {
  type: AlarmSoundType;
  volumePercent: number;
  expiresAt: number;
}
let pendingAlarm: PendingAlarm | null = null;

const wavUrlCache = new Map<string, string>();

function getAudioContextClass(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
    null
  );
}

function getSharedAudioContext(): AudioContext | null {
  const Ctx = getAudioContextClass();
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    try {
      sharedAudioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  return sharedAudioCtx;
}

let playSequenceId = 0;

function getPersistentAlarmAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!persistentAlarmAudio) {
    const el = new Audio();
    el.preload = 'auto';
    el.setAttribute('playsinline', '');
    (el as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
    el.addEventListener('ended', () => {
      isAlarmCurrentlyPlaying = false;
    });
    persistentAlarmAudio = el;
  }
  return persistentAlarmAudio;
}

function getPersistentChimeAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!persistentChimeAudio) {
    const el = new Audio();
    el.preload = 'auto';
    el.setAttribute('playsinline', '');
    (el as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
    persistentChimeAudio = el;
  }
  return persistentChimeAudio;
}

/**
 * Encodes mono float samples [-1, 1] into a standard 16-bit PCM WAV Blob URL.
 * Works natively across macOS Opera, Safari, Chrome, Firefox, Edge, iOS, and Android.
 */
function encodeWavBlobUrl(samples: Float32Array, sampleRate = SAMPLE_RATE): string {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    // Soft saturation prevents digital clipping on laptop speakers
    const softClipped = Math.tanh(samples[i] * 1.15);
    const clamped = Math.max(-1, Math.min(1, softClipped));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}

function addTone(
  buf: Float32Array,
  startSec: number,
  durationSec: number,
  freq: number,
  amplitude: number,
  wave: 'sine' | 'triangle' | 'softSquare' = 'sine',
  attackSec = 0.015,
  decayPower = 3.2
) {
  const startIdx = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const len = Math.floor(durationSec * SAMPLE_RATE);
  const endIdx = Math.min(buf.length, startIdx + len);
  const attackSamples = Math.max(1, Math.floor(attackSec * SAMPLE_RATE));
  const twoPi = 2 * Math.PI;

  for (let i = startIdx; i < endIdx; i++) {
    const localIdx = i - startIdx;
    const t = localIdx / SAMPLE_RATE;
    const progress = localIdx / Math.max(1, len);

    let env: number;
    if (localIdx < attackSamples) {
      env = localIdx / attackSamples;
    } else {
      env = Math.exp(-decayPower * progress) * (1 - Math.pow(progress, 6));
    }

    const phase = twoPi * freq * t;
    let sample: number;
    if (wave === 'triangle') {
      sample = (2 / Math.PI) * Math.asin(Math.sin(phase));
    } else if (wave === 'softSquare') {
      // Smooth rounded square via odd harmonics (pleasant, non-harsh digital beep)
      sample =
        Math.sin(phase) * 0.72 +
        Math.sin(3 * phase) * 0.2 +
        Math.sin(5 * phase) * 0.08;
    } else {
      sample = Math.sin(phase);
    }

    buf[i] += sample * amplitude * env;
  }
}

function synthesizeAlarmSamples(type: AlarmSoundType): Float32Array {
  if (type === 'chime') {
    const buf = new Float32Array(Math.floor(2.85 * SAMPLE_RATE));
    const notes = [587.33, 880.0, 1174.66]; // D5, A5, D6
    [0, 1.15].forEach((cycleOffset, cycleIdx) => {
      const cycleGain = cycleIdx === 0 ? 1.0 : 0.85;
      notes.forEach((freq, idx) => {
        const start = cycleOffset + idx * 0.14;
        addTone(buf, start, 1.35, freq, 0.42 * cycleGain, 'triangle', 0.012, 3.6);
        addTone(buf, start, 1.1, freq * 2, 0.14 * cycleGain, 'sine', 0.01, 4.5);
      });
    });
    return buf;
  }

  if (type === 'bell') {
    const buf = new Float32Array(Math.floor(3.1 * SAMPLE_RATE));
    const partials: [number, number][] = [
      [528, 0.52],
      [1056, 0.24],
      [1584, 0.13],
      [2112, 0.07],
    ];
    [0, 1.25].forEach((cycleOffset, cycleIdx) => {
      const gain = cycleIdx === 0 ? 1.0 : 0.82;
      partials.forEach(([freq, amp], idx) => {
        addTone(buf, cycleOffset, 1.75, freq, amp * gain, 'sine', 0.014, 2.8 + idx * 0.65);
      });
    });
    return buf;
  }

  if (type === 'digital') {
    const buf = new Float32Array(Math.floor(2.1 * SAMPLE_RATE));
    const pulses = [0, 0.2, 0.4, 0.95, 1.15, 1.35];
    pulses.forEach((offset, idx) => {
      const freq = idx % 3 === 2 ? 1174.66 : 880.0;
      addTone(buf, offset, 0.15, freq, 0.46, 'softSquare', 0.006, 2.2);
    });
    return buf;
  }

  if (type === 'piano') {
    const buf = new Float32Array(Math.floor(2.85 * SAMPLE_RATE));
    const chord = [261.63, 329.63, 392.0, 523.25, 659.25]; // C4, E4, G4, C5, E5
    chord.forEach((freq, idx) => {
      const start = idx * 0.14;
      addTone(buf, start, 1.85, freq, 0.34, 'triangle', 0.008, 3.4);
      addTone(buf, start, 1.4, freq * 2, 0.14, 'sine', 0.006, 4.4);
    });
    // Gentle resolving octave chime
    addTone(buf, 1.15, 1.55, 523.25, 0.36, 'triangle', 0.01, 3.2);
    addTone(buf, 1.15, 1.35, 1046.5, 0.16, 'sine', 0.01, 4.0);
    return buf;
  }

  // 'soft' (default) — warm, crystal-clear marimba-harmonic double chime that is calm yet unmistakable
  const buf = new Float32Array(Math.floor(2.75 * SAMPLE_RATE));
  [0, 1.05].forEach((cycleOffset, cycleIdx) => {
    const g = cycleIdx === 0 ? 1.0 : 0.88;
    // Two-note uplifting harmonic interval (A4 -> E5 + A5 shimmer)
    addTone(buf, cycleOffset, 1.15, 440.0, 0.4 * g, 'sine', 0.018, 3.1);
    addTone(buf, cycleOffset, 0.95, 880.0, 0.16 * g, 'sine', 0.015, 4.0);
    addTone(buf, cycleOffset + 0.18, 1.3, 659.25, 0.44 * g, 'sine', 0.018, 3.0);
    addTone(buf, cycleOffset + 0.18, 1.05, 1318.51, 0.14 * g, 'sine', 0.015, 4.2);
  });
  return buf;
}

function synthesizeTaskChimeSamples(): Float32Array {
  const buf = new Float32Array(Math.floor(0.75 * SAMPLE_RATE));
  const notes = [1046.5, 1318.51, 1567.98];
  notes.forEach((freq, i) => {
    addTone(buf, i * 0.065, 0.42, freq, 0.34, 'sine', 0.008, 4.4);
  });
  return buf;
}

function getAlarmWavUrl(type: AlarmSoundType): string {
  const key = `alarm:${type}`;
  const existing = wavUrlCache.get(key);
  if (existing) return existing;
  const url = encodeWavBlobUrl(synthesizeAlarmSamples(type));
  wavUrlCache.set(key, url);
  return url;
}

function getTaskChimeWavUrl(): string {
  const key = 'chime:task';
  const existing = wavUrlCache.get(key);
  if (existing) return existing;
  const url = encodeWavBlobUrl(synthesizeTaskChimeSamples());
  wavUrlCache.set(key, url);
  return url;
}

/**
 * Unlocks Web Audio API & persistent HTMLAudioElement inside a user gesture.
 * Critical for macOS Opera, Safari, iOS Safari, Chrome, Edge, and Firefox autoplay policies.
 */
export function unlockFocusAudio(): void {
  if (typeof window === 'undefined') return;

  // iOS 17+ WebKit AudioSession hint so focus alarms play reliably
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
  } catch {}

  // 1. Unlock singleton Web Audio API context
  try {
    const ctx = getSharedAudioContext();
    if (ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      if (!webAudioUnlocked) {
        const silentBuf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silentBuf;
        src.connect(ctx.destination);
        src.start(0);
        webAudioUnlocked = true;
      }
    }
  } catch {}

  // 2. Unlock persistent HTMLAudioElement (survives background tab Web Audio suspension on macOS Opera & Safari)
  if (!htmlAudioUnlocked && !isAlarmCurrentlyPlaying) {
    try {
      const el = getPersistentAlarmAudio();
      if (el) {
        const unlockSeq = playSequenceId;
        el.muted = true;
        el.volume = 0;
        el.src = SILENT_WAV_DATA_URI;
        const p = el.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            htmlAudioUnlocked = true;
            if (playSequenceId === unlockSeq && !isAlarmCurrentlyPlaying) {
              el.pause();
              el.currentTime = 0;
              el.muted = false;
            }
          }).catch(() => {
            if (playSequenceId === unlockSeq) {
              el.muted = false;
            }
          });
        } else {
          htmlAudioUnlocked = true;
          el.muted = false;
        }
      }
    } catch {}
  }

  // 3. Flush any pending alarm that was blocked when no prior user gesture existed
  if (pendingAlarm) {
    const queued = pendingAlarm;
    pendingAlarm = null;
    if (Date.now() < queued.expiresAt) {
      void playAlarmSound(queued.type, queued.volumePercent);
    }
  }
}

export function installFocusAudioUnlockListeners(): void {
  if (typeof window === 'undefined' || listenersInstalled) return;
  listenersInstalled = true;

  const onGesture = () => {
    unlockFocusAudio();
  };

  window.addEventListener('pointerdown', onGesture, { passive: true, capture: true });
  window.addEventListener('keydown', onGesture, { passive: true, capture: true });
  window.addEventListener('touchstart', onGesture, { passive: true, capture: true });
  window.addEventListener('click', onGesture, { passive: true, capture: true });
}

async function playViaWebAudio(type: AlarmSoundType, vol: number): Promise<boolean> {
  const ctx = getSharedAudioContext();
  if (!ctx) return false;

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (ctx.state !== 'running') return false;

    const samples = synthesizeAlarmSamples(type);
    const audioBuffer = ctx.createBuffer(1, samples.length, SAMPLE_RATE);
    audioBuffer.getChannelData(0).set(samples);

    const source = ctx.createBufferSource();
    const gainNode = ctx.createGain();
    source.buffer = audioBuffer;
    gainNode.gain.setValueAtTime(vol, ctx.currentTime);
    source.connect(gainNode);
    gainNode.connect(ctx.destination);
    source.start(ctx.currentTime);
    return true;
  } catch {
    return false;
  }
}

export function stopAlarmSound(): void {
  playSequenceId += 1;
  isAlarmCurrentlyPlaying = false;
  if (persistentAlarmAudio) {
    try {
      persistentAlarmAudio.pause();
      persistentAlarmAudio.currentTime = 0;
    } catch {}
  }
}

/**
 * Plays the selected alarm sound reliably across all OS & browsers (macOS Opera, Safari,
 * Chrome, Edge, Firefox, iOS, Android), including when the tab is in the background.
 */
export async function playAlarmSound(
  type: AlarmSoundType = 'soft',
  volumePercent = 85
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (volumePercent <= 0) return false;

  const vol = Math.max(0.05, Math.min(1, volumePercent / 100));
  const seq = ++playSequenceId;

  // Primary path: Pre-unlocked persistent HTMLAudioElement with synthesized WAV Blob
  const el = getPersistentAlarmAudio();
  if (el) {
    try {
      el.pause();
      isAlarmCurrentlyPlaying = true;
      el.muted = false;
      el.volume = vol;
      el.src = getAlarmWavUrl(type);
      el.currentTime = 0;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        await playPromise;
      }
      htmlAudioUnlocked = true;
      return true;
    } catch {
      if (playSequenceId === seq) {
        isAlarmCurrentlyPlaying = false;
      }
      // Fall through to Web Audio API
    }
  }

  // Fallback path: Singleton AudioContext (awaiting resume before playback)
  const playedWebAudio = await playViaWebAudio(type, vol);
  if (playedWebAudio) return true;

  // Last-resort: if blocked by strict autoplay policy without any prior user interaction,
  // queue playback for the next gesture within 15 seconds.
  pendingAlarm = {
    type,
    volumePercent,
    expiresAt: Date.now() + 15000,
  };
  return false;
}

export function playTaskCompleteChime(volume = 0.85): void {
  if (typeof window === 'undefined' || volume <= 0) return;
  const vol = Math.max(0.05, Math.min(1, volume));

  const el = getPersistentChimeAudio();
  if (el) {
    try {
      el.pause();
      el.muted = false;
      el.volume = vol;
      el.src = getTaskChimeWavUrl();
      el.currentTime = 0;
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          void playTaskChimeWebAudio(vol);
        });
      }
      return;
    } catch {}
  }

  void playTaskChimeWebAudio(vol);
}

async function playTaskChimeWebAudio(vol: number): Promise<void> {
  const ctx = getSharedAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') await ctx.resume();
    if (ctx.state !== 'running') return;

    const samples = synthesizeTaskChimeSamples();
    const audioBuffer = ctx.createBuffer(1, samples.length, SAMPLE_RATE);
    audioBuffer.getChannelData(0).set(samples);

    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = audioBuffer;
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    source.connect(gain);
    gain.connect(ctx.destination);
    source.start(ctx.currentTime);
  } catch {}
}

export function playMindfulnessBell(): void {
  void playAlarmSound('bell', 85);
}
