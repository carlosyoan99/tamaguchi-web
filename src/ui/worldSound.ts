let audioContext: AudioContext | null = null;
let masterVolume = 0.6;
let muted = false;

function context(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioContext) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioContext = new Ctor();
  }
  if (audioContext.state === 'suspended') void audioContext.resume().catch(() => {});
  return audioContext;
}

export function setAudioMuted(v: boolean): void { muted = v; }
export function setAudioVolume(v: number): void { masterVolume = Math.max(0, Math.min(1, v)); }
export function getAudioMuted(): boolean { return muted; }
export function getAudioVolume(): number { return masterVolume; }

const FREQUENCIES: Record<string, number> = {
  conejo: 660, ciervo: 420, lobo: 220, zorro: 520, castor: 360, buho: 300, mapache: 480, oso: 180,
};

const SOUND_FILES: Partial<Record<string, string>> = {
  conejo: '/sounds/conejo.flac',
  lobo: '/sounds/lobo.ogg',
  buho: '/sounds/buho.ogg',
  zorro: '/sounds/zorro.ogg',
  ciervo: '/sounds/ciervo.ogg',
  oso: '/sounds/oso.mp3',
};

const audioCache = new Map<string, HTMLAudioElement>();

function playSynth(species: string, intensity = 1): void {
  const ctx = context();
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const base = FREQUENCIES[species] ?? 400;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.08 * intensity * masterVolume, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
  gain.connect(ctx.destination);
  const osc = ctx.createOscillator();
  osc.type = species === 'buho' ? 'sine' : species === 'lobo' || species === 'oso' ? 'sawtooth' : 'triangle';
  osc.frequency.setValueAtTime(base, now);
  osc.frequency.exponentialRampToValueAtTime(base * (species === 'zorro' ? 1.35 : 1.08), now + 0.12);
  osc.connect(gain);
  osc.start(now);
  osc.stop(now + 0.24);
}

export function playSpeciesSound(species: string, intensity = 1): void {
  if (muted) return;
  const url = SOUND_FILES[species];
  if (url) {
    let audio = audioCache.get(url);
    if (!audio) { audio = new Audio(url); audio.preload = 'auto'; audioCache.set(url, audio); }
    try {
      audio.currentTime = 0;
      audio.volume = Math.max(0.02, Math.min(1, 0.5 * intensity * masterVolume));
      void audio.play().catch(() => playSynth(species, intensity));
      return;
    } catch { /* fallback */ }
  }
  playSynth(species, intensity);
}

function beep(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.05): void {
  const ctx = context();
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(vol * masterVolume, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  gain.connect(ctx.destination);
  const osc = ctx.createOscillator();
  osc.type = type; osc.frequency.setValueAtTime(freq, now);
  osc.connect(gain); osc.start(now); osc.stop(now + dur);
}

export function playEventSound(kind: string): void {
  if (muted) return;
  switch (kind) {
    case 'nacimiento': beep(740, 0.12, 'sine', 0.06); setTimeout(() => beep(990, 0.14, 'sine', 0.05), 70); break;
    case 'muerte': beep(180, 0.25, 'sawtooth', 0.04); break;
    case 'conflicto': beep(140, 0.08, 'square', 0.05); setTimeout(() => beep(120, 0.1, 'square', 0.04), 60); break;
    case 'social': beep(520, 0.1, 'triangle', 0.04); break;
    case 'mundo': beep(320, 0.18, 'triangle', 0.03); break;
    case 'hambriento': beep(260, 0.12, 'sawtooth', 0.03); break;
    case 'caza_fallida': beep(200, 0.12, 'square', 0.03); break;
    case 'herido': beep(160, 0.16, 'sawtooth', 0.04); break;
    default: beep(400, 0.08, 'sine', 0.02);
  }
}

export function playUiSound(kind: 'click' | 'toggle' | 'alert'): void {
  if (muted) return;
  if (kind === 'click') beep(520, 0.04, 'sine', 0.03);
  else if (kind === 'toggle') beep(420, 0.06, 'triangle', 0.03);
  else beep(280, 0.12, 'square', 0.04);
}
