import { music } from './music';
import { settings } from './settings';

/** 音声ファイルを使わず、その場で効果音を合成する */
class Sound {
  private ctx?: AudioContext;
  private out?: GainNode;
  private noise?: AudioBuffer;

  /** ブラウザの制限により、最初の操作のときに呼ぶ必要がある */
  unlock() {
    if (!this.ctx) {
      try { this.ctx = new AudioContext(); } catch { return; }
      this.out = this.ctx.createGain();
      this.out.gain.value = 0.35;
      this.out.connect(this.ctx.destination);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate / 2, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      music.attach(this.ctx, this.ctx.destination, this.noise);
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  private tone(freq: number, to: number, dur: number, vol: number, type: OscillatorType = 'sine') {
    if (!settings.sound || !this.ctx || !this.out || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.out);
    osc.start(t);
    osc.stop(t + dur);
  }

  private hiss(freq: number, to: number, dur: number, vol: number) {
    if (!settings.sound || !this.ctx || !this.out || !this.noise || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(freq, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(this.out);
    src.start(t);
    src.stop(t + dur);
  }

  /** 鐘らしい、整数倍からずれた倍音を重ねる */
  bell(freq: number, dur: number, vol: number) {
    [[0.5, 0.5, 1], [1, 1, 0.8], [1.19, 0.5, 0.6], [2, 0.45, 0.45], [2.74, 0.25, 0.3], [4.1, 0.12, 0.2]]
      .forEach(([ratio, v, d]) => this.tone(freq * ratio, freq * ratio * 0.998, dur * d, vol * v));
  }

  swing(step: number) { this.hiss(step === 2 ? 700 : 1100 + step * 300, 3200, step === 2 ? 0.22 : 0.14, 0.5); }
  hit(step: number) {
    this.bell([784, 932, 1175][step] ?? 880, step === 2 ? 0.9 : 0.45, 0.35);
    this.tone(180, 50, 0.12, 0.7, 'triangle');
  }
  jump() { this.tone(260, 520, 0.13, 0.22, 'triangle'); }
  land() { this.hiss(320, 120, 0.09, 0.6); }
  hurt() { this.tone(320, 90, 0.28, 0.45, 'sawtooth'); }
  leap() { this.tone(160, 340, 0.16, 0.25, 'square'); }
  cast() { this.bell(1318, 0.5, 0.25); this.hiss(1800, 4200, 0.16, 0.25); }
  empty() { this.tone(150, 110, 0.12, 0.25, 'triangle'); }
  chime() { this.bell(1046, 1.6, 0.4); }
  clank() { this.bell(2093, 0.18, 0.3); this.hiss(3000, 1800, 0.07, 0.5); }
  boom() { this.tone(140, 28, 0.5, 1, 'triangle'); this.hiss(700, 60, 0.5, 1.3); }
  crumble() { this.hiss(420, 90, 0.5, 1.1); this.tone(120, 50, 0.3, 0.5, 'triangle'); }
  coin() { this.tone(1568, 1568, 0.06, 0.16, 'triangle'); this.tone(2093, 2093, 0.16, 0.12, 'triangle'); }
  fuse() { this.hiss(3800, 5200, 0.12, 0.3); }
  rail() { this.hiss(1500, 900, 0.05, 0.25); }
  screech() { this.tone(900, 1500, 0.16, 0.22, 'sawtooth'); this.tone(1500, 1050, 0.24, 0.16, 'triangle'); }
  gust() { this.hiss(500, 1500, 0.8, 0.55); }
  bow() { this.tone(420, 160, 0.1, 0.35, 'triangle'); this.hiss(2600, 1200, 0.12, 0.35); }
  splash() { this.hiss(700, 1800, 0.22, 0.5); this.tone(240, 120, 0.14, 0.25, 'sine'); }
  stroke() { this.hiss(420, 820, 0.14, 0.3); }
  hush() { this.bell(131, 2.4, 0.5); this.hiss(2600, 160, 0.7, 0.45); }
  choir() { [262, 330, 392, 523].forEach((f, i) => this.tone(f, f * 1.12, 2.6 - i * 0.2, 0.13, 'triangle')); }
  chain() { this.bell(1760, 0.4, 0.25); this.hiss(2400, 5200, 0.16, 0.3); }
  airJump() { this.hiss(900, 2600, 0.16, 0.45); this.bell(1568, 0.35, 0.16); }
  gate() { this.hiss(260, 90, 0.7, 0.9); this.tone(90, 55, 0.6, 0.5, 'triangle'); }
  spring() { this.tone(180, 720, 0.24, 0.35, 'triangle'); }
  pickup() { this.arp([784, 988, 1318], 0.07, 0.3); }
  treasure() { this.arp([523, 659, 784, 1046, 1318], 0.11, 0.35); }
  levelUp() { this.arp([523, 784, 1046, 1568], 0.09, 0.4); }
  talk() { this.tone(520, 480, 0.04, 0.12, 'triangle'); }
  select() { this.tone(700, 900, 0.05, 0.2, 'triangle'); }
  roar() { this.tone(210, 62, 0.9, 0.7, 'sawtooth'); this.hiss(500, 120, 0.8, 0.8); }
  slam() { this.tone(110, 32, 0.4, 0.9, 'triangle'); this.hiss(240, 70, 0.35, 1); }
  private arp(notes: number[], gap: number, vol: number) {
    notes.forEach((f, i) => window.setTimeout(() => this.bell(f, 0.6, vol), i * gap * 1000));
  }
  burst() { this.hiss(900, 200, 0.3, 0.7); }
}

export const sound = new Sound();
