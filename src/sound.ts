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
  burst() { this.hiss(900, 200, 0.3, 0.7); }
}

export const sound = new Sound();
