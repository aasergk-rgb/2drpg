import { settings } from './settings';

/**
 * 音楽。素材を使わず、その場で合成する。
 * どの土地の曲にも同じ子守歌の節が隠れていて、小鐘を鳴らすたびに楽器が増える。
 */
export type Mood = 'title' | 'village' | 'forest' | 'mine' | 'cliff' | 'city' | 'tower' | 'boss' | 'last' | 'ending';

interface Song { bpm: number; root: number; scale: number[]; chords: number[]; lead: OscillatorType; drum: number; vol?: number }
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10], LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const SONGS: Record<Mood, Song> = {
  title: { bpm: 66, root: 50, scale: MAJOR, chords: [0, 5, 3, 4], lead: 'sine', drum: 0 },
  village: { bpm: 84, root: 48, scale: MAJOR, chords: [0, 3, 5, 4], lead: 'triangle', drum: 0 },
  forest: { bpm: 92, root: 50, scale: DORIAN, chords: [0, 3, 6, 0], lead: 'triangle', drum: 1 },
  mine: { bpm: 80, root: 45, scale: MINOR, chords: [0, 5, 3, 4], lead: 'sine', drum: 1 },
  cliff: { bpm: 104, root: 52, scale: LYDIAN, chords: [0, 1, 5, 4], lead: 'triangle', drum: 1 },
  city: { bpm: 70, root: 47, scale: MINOR, chords: [0, 2, 5, 6], lead: 'sine', drum: 0 },
  tower: { bpm: 96, root: 46, scale: MINOR, chords: [0, 5, 2, 6], lead: 'triangle', drum: 1 },
  boss: { bpm: 138, root: 45, scale: MINOR, chords: [0, 0, 5, 6], lead: 'square', drum: 2 },
  last: { bpm: 144, root: 43, scale: MINOR, chords: [0, 5, 3, 6], lead: 'square', drum: 2 },
  ending: { bpm: 72, root: 48, scale: MAJOR, chords: [0, 4, 5, 3], lead: 'sine', drum: 0, vol: 1.15 },
};
/** 子守歌の節。音階の何番目かで書く。null は休み(8分音符・4小節) */
const LULLABY: (number | null)[] = [
  4, null, 5, 4, 2, null, null, null, 4, null, 2, 1, 0, null, null, null,
  2, null, 4, 5, 7, null, 5, 4, 5, null, 4, 2, 1, null, null, null,
];
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

class Music {
  private ctx?: BaseAudioContext;
  private out?: GainNode;
  private noise?: AudioBuffer;
  private mood?: Mood;
  private layers = 1;
  private step = 0;
  private next = 0;
  private timer?: number;

  attach(ctx: BaseAudioContext, to: AudioNode, noise: AudioBuffer) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(to);
    this.noise = noise;
    this.next = ctx.currentTime + 0.1;
    this.fade();
    if (this.timer === undefined && ctx instanceof AudioContext) this.timer = window.setInterval(() => this.tick(), 120);
  }

  /** 曲と、鳴らす楽器の数(1〜5)を決める */
  play(mood: Mood, layers: number) {
    this.layers = Math.max(1, Math.min(5, layers));
    if (mood === this.mood) return;
    this.mood = mood;
    this.step = 0;
    if (this.ctx) this.next = Math.max(this.next, this.ctx.currentTime + 0.5);
    this.fade();
  }
  /** 設定が変わったとき、曲が替わったときに、なめらかに音量を合わせる */
  fade() {
    if (!this.ctx || !this.out) return;
    const t = this.ctx.currentTime, g = this.out.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(settings.music && this.mood ? 0.85 * (SONGS[this.mood].vol ?? 1) : 0, t, 0.35);
  }

  /** 少し先の分までを予約する */
  tick(ahead = 0.35) {
    const { ctx, mood } = this;
    if (!ctx || !mood || !settings.music || (ctx instanceof AudioContext && ctx.state !== 'running')) return;
    // 画面を離れていた間の分は飛ばす
    if (this.next < ctx.currentTime - 0.2) this.next = ctx.currentTime + 0.05;
    while (this.next < ctx.currentTime + ahead) {
      this.beat(SONGS[mood], this.step++, this.next);
      this.next += 30 / SONGS[mood].bpm;
    }
  }

  private beat(s: Song, step: number, t: number) {
    const eighth = 30 / s.bpm, inBar = step % 8, bar = Math.floor(step / 8);
    const chord = s.chords[bar % s.chords.length];
    const note = (deg: number, oct = 0) => s.root + s.scale[((deg % 7) + 7) % 7] + 12 * (Math.floor(deg / 7) + oct);
    if (inBar === 0) [0, 2, 4].forEach((d) => this.tone(note(chord + d, 1), t, eighth * 8.6, 0.05, 'triangle', 0.5));
    if (this.layers >= 2 && (s.drum === 2 ? inBar % 2 === 0 : inBar === 0 || inBar === 5)) this.tone(note(chord), t, eighth * 1.9, 0.17, 'triangle', 0.02);
    if (this.layers >= 3) {
      const up = [0, 2, 4, 7, 4, 2, 4, 2][inBar];
      if (s.drum || inBar % 2 === 0) this.tone(note(chord + up, 1), t, eighth * 1.6, 0.055, 'sine', 0.008);
    }
    if (this.layers >= 4) {
      // 4小節歌って、4小節休む
      const line = bar % 8 < 4 || s.drum === 2 ? LULLABY[step % 32] : null;
      if (line !== null) {
        const m = note(line, 2), v = s.lead === 'square' ? 0.028 : 0.085;
        this.tone(m, t, eighth * 3, v, s.lead, 0.012);
        this.tone(m + 12, t, eighth * 1.6, v * 0.35, 'sine', 0.005);
      }
    }
    if (this.layers >= 5 && s.drum) {
      if (inBar % 4 === 0) this.thump(t);
      if (s.drum === 2 ? inBar % 2 === 1 : inBar === 4) this.tick_(t, s.drum === 2 ? 0.06 : 0.045);
    }
  }
  private tone(midi: number, t: number, dur: number, vol: number, type: OscillatorType, attack: number) {
    const { ctx, out } = this;
    if (!ctx || !out) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.value = hz(midi);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(attack, dur * 0.4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur);
  }
  private thump(t: number) {
    const { ctx, out } = this, o = ctx!.createOscillator(), g = ctx!.createGain();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g).connect(out!);
    o.start(t);
    o.stop(t + 0.2);
  }
  private tick_(t: number, vol: number) {
    const src = this.ctx!.createBufferSource(), f = this.ctx!.createBiquadFilter(), g = this.ctx!.createGain();
    src.buffer = this.noise!;
    f.type = 'highpass';
    f.frequency.value = 5200;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    src.connect(f).connect(g).connect(this.out!);
    src.start(t);
    src.stop(t + 0.08);
  }
}
export { Music };
export const music = new Music();
