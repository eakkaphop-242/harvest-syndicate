/**
 * Cozy Web Audio Engine (zero external asset dependencies):
 * - Crisp retro-cozy procedural SFX (till, water, plant, harvest, chop, mine, scythe, coin, fishBite, fishCatch, chat, click, error)
 * - Gentle pentatonic acoustic-style BGM loop that unlocks on first user gesture
 * - Persists volume & mute preferences in localStorage
 */

export type SfxKind =
  | "till"
  | "water"
  | "plant"
  | "harvest"
  | "chop"
  | "mine"
  | "scythe"
  | "coin"
  | "fishBite"
  | "fishCatch"
  | "chat"
  | "click"
  | "error";

export interface AudioSettings {
  muted: boolean;
  sfxVolume: number; // 0..1
  bgmVolume: number; // 0..1
}

const STORAGE_KEY = "hs_audio_settings_v1";

const DEFAULT_SETTINGS: AudioSettings = {
  muted: false,
  sfxVolume: 0.55,
  bgmVolume: 0.25,
};

function loadSettings(): AudioSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      muted: Boolean(parsed.muted),
      sfxVolume: typeof parsed.sfxVolume === "number" ? Math.max(0, Math.min(1, parsed.sfxVolume)) : DEFAULT_SETTINGS.sfxVolume,
      bgmVolume: typeof parsed.bgmVolume === "number" ? Math.max(0, Math.min(1, parsed.bgmVolume)) : DEFAULT_SETTINGS.bgmVolume,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(s: AudioSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // Ignore storage quota errors
  }
}

// Cozy C-major pentatonic melody notes (Hz)
const BGM_NOTES = [
  523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 440.0,
  392.0, 440.0, 523.25, 587.33, 659.25, 587.33, 523.25, 0,
];
const BGM_BASS = [261.63, 261.63, 220.0, 220.0, 196.0, 196.0, 261.63, 261.63];

class CozyAudioEngine {
  private ctx: AudioContext | null = null;
  private settings: AudioSettings = loadSettings();
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private unlocked = false;

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public updateSettings(patch: Partial<AudioSettings>): AudioSettings {
    this.settings = { ...this.settings, ...patch };
    saveSettings(this.settings);
    if (this.settings.muted || this.settings.bgmVolume <= 0.01) {
      this.stopBgm();
    } else if (this.unlocked) {
      this.startBgm();
    }
    return this.getSettings();
  }

  /** Call on any pointer/key gesture to unlock AudioContext and begin cozy BGM */
  public unlock(): void {
    this.unlocked = true;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    if (!this.settings.muted && this.settings.bgmVolume > 0.01) {
      this.startBgm();
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    return this.ctx;
  }

  private startBgm(): void {
    if (this.bgmTimer != null || typeof window === "undefined") return;
    this.bgmTimer = window.setInterval(() => {
      if (this.settings.muted || this.settings.bgmVolume <= 0.01) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== "running") return;
      const now = ctx.currentTime;
      const note = BGM_NOTES[this.bgmStep % BGM_NOTES.length]!;
      if (note > 0) {
        this.playTone(ctx, note, "triangle", 0.36, this.settings.bgmVolume * 0.14, now);
      }
      if (this.bgmStep % 2 === 0) {
        const bass = BGM_BASS[Math.floor(this.bgmStep / 2) % BGM_BASS.length]!;
        this.playTone(ctx, bass, "sine", 0.65, this.settings.bgmVolume * 0.1, now);
      }
      this.bgmStep = (this.bgmStep + 1) % BGM_NOTES.length;
    }, 520);
  }

  public stopBgm(): void {
    if (this.bgmTimer != null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private playTone(
    ctx: AudioContext,
    freq: number,
    type: OscillatorType,
    duration: number,
    gainLevel: number,
    startTime: number,
    endFreq?: number,
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq != null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
    }
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainLevel, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playNoise(ctx: AudioContext, duration: number, gainLevel: number, startTime: number, filterFreq: number) {
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(filterFreq, startTime);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainLevel, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  public playSfx(kind: SfxKind): void {
    if (this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;
    const v = this.settings.sfxVolume * 0.28;

    switch (kind) {
      case "till":
        this.playTone(ctx, 180, "triangle", 0.09, v, now, 85);
        this.playNoise(ctx, 0.08, v * 0.65, now, 700);
        break;
      case "water":
        this.playNoise(ctx, 0.18, v * 0.7, now, 1600);
        this.playTone(ctx, 420, "sine", 0.14, v * 0.45, now, 620);
        break;
      case "plant":
        this.playTone(ctx, 360, "sine", 0.08, v * 0.7, now, 520);
        break;
      case "harvest":
        this.playTone(ctx, 523.25, "triangle", 0.09, v, now);
        this.playTone(ctx, 659.25, "triangle", 0.11, v, now + 0.06);
        this.playTone(ctx, 783.99, "triangle", 0.14, v, now + 0.12);
        break;
      case "chop":
        this.playTone(ctx, 150, "square", 0.08, v * 0.8, now, 70);
        this.playNoise(ctx, 0.09, v * 0.75, now, 950);
        break;
      case "mine":
        this.playTone(ctx, 640, "triangle", 0.09, v * 0.9, now, 310);
        this.playNoise(ctx, 0.07, v * 0.55, now, 2200);
        break;
      case "scythe":
        this.playNoise(ctx, 0.11, v * 0.75, now, 2600);
        this.playTone(ctx, 480, "sine", 0.08, v * 0.35, now, 220);
        break;
      case "coin":
        this.playTone(ctx, 987.77, "sine", 0.08, v * 0.9, now);
        this.playTone(ctx, 1318.5, "sine", 0.16, v * 0.9, now + 0.065);
        break;
      case "fishBite":
        this.playTone(ctx, 740, "square", 0.07, v * 0.8, now);
        this.playTone(ctx, 988, "square", 0.09, v * 0.8, now + 0.08);
        break;
      case "fishCatch":
        this.playTone(ctx, 523.25, "triangle", 0.1, v, now);
        this.playTone(ctx, 659.25, "triangle", 0.1, v, now + 0.08);
        this.playTone(ctx, 783.99, "triangle", 0.1, v, now + 0.16);
        this.playTone(ctx, 1046.5, "triangle", 0.22, v, now + 0.24);
        break;
      case "chat":
        this.playTone(ctx, 620, "sine", 0.06, v * 0.5, now, 760);
        break;
      case "click":
        this.playTone(ctx, 500, "triangle", 0.04, v * 0.45, now, 380);
        break;
      case "error":
        this.playTone(ctx, 220, "sawtooth", 0.12, v * 0.5, now, 150);
        break;
    }
  }
}

export const audioEngine = new CozyAudioEngine();
