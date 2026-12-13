let audioContext: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioContext) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioContext = new Ctor();
  }
  return audioContext;
}

const FREQUENCIES: Record<string, number> = {
  conejo: 660,
  ciervo: 420,
  lobo: 220,
  zorro: 520,
  castor: 360,
  buho: 300,
  mapache: 480,
  oso: 180,
};

// Archivos de sonido real (dominio público) cuando existen.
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
  if (!ctx) return;
  const now = ctx.currentTime;
  const base = FREQUENCIES[species] ?? 400;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.08 * intensity, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
  gain.connect(ctx.destination);

  const osc = ctx.createOscillator();
  osc.type = species === 'buho' ? 'sine' : species === 'lobo' || species === 'oso' ? 'sawtooth' : 'triangle';
  osc.frequency.setValueAtTime(base, now);
  osc.frequency.exponentialRampToValueAtTime(base * (species === 'zorro' ? 1.35 : 1.08), now + 0.12);
  osc.connect(gain);
  osc.start(now);
  osc.stop(now + 0.24);

  if (species === 'mapache' || species === 'zorro') {
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    gain2.gain.setValueAtTime(0.0001, now + 0.08);
    gain2.gain.exponentialRampToValueAtTime(0.05 * intensity, now + 0.1);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    gain2.connect(ctx.destination);
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(base * 1.6, now + 0.08);
    osc2.connect(gain2);
    osc2.start(now + 0.08);
    osc2.stop(now + 0.3);
  }
}

export function playSpeciesSound(species: string, intensity = 1): void {
  const url = SOUND_FILES[species];
  if (url) {
    let audio = audioCache.get(url);
    if (!audio) {
      audio = new Audio(url);
      audio.preload = 'auto';
      audioCache.set(url, audio);
    }
    try {
      audio.currentTime = 0;
      audio.volume = Math.max(0.05, Math.min(1, 0.5 * intensity));
      void audio.play().catch(() => playSynth(species, intensity));
      return;
    } catch {
      // fallback
    }
  }
  playSynth(species, intensity);
}