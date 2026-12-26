import { VIEW_H, VIEW_W } from './config';

export type Action = 'left' | 'right' | 'up' | 'down' | 'jump' | 'attack' | 'magic' | 'swap' | 'chain' | 'interact' | 'ok' | 'menu' | 'pack' | 'map';

/** 1つのキーが、場面によって複数の意味を持つ(Space は跳ぶ・決定) */
const KEYS: Record<string, Action[]> = {
  ArrowLeft: ['left'], KeyA: ['left'],
  ArrowRight: ['right'], KeyD: ['right'],
  ArrowUp: ['jump', 'up'], KeyW: ['jump', 'up'],
  ArrowDown: ['down'], KeyS: ['down'],
  Space: ['jump', 'ok'], Enter: ['ok'],
  KeyJ: ['attack', 'ok'], KeyZ: ['attack', 'ok'],
  KeyK: ['magic'], KeyX: ['magic'],
  KeyL: ['swap'], KeyC: ['swap'],
  KeyI: ['chain'], KeyV: ['chain'],
  KeyE: ['interact', 'ok'],
  Escape: ['menu'],
  Tab: ['pack'], KeyB: ['pack'],
  KeyM: ['map'],
};

export interface TouchButton { action: Action; label: string; x: number; y: number; r: number }

export const TOUCH_BUTTONS: TouchButton[] = [
  { action: 'left', label: '◀', x: 84, y: VIEW_H - 84, r: 52 },
  { action: 'right', label: '▶', x: 204, y: VIEW_H - 84, r: 52 },
  { action: 'attack', label: '剣', x: VIEW_W - 196, y: VIEW_H - 76, r: 52 },
  { action: 'magic', label: '響', x: VIEW_W - 212, y: VIEW_H - 190, r: 42 },
  { action: 'swap', label: '替', x: VIEW_W - 290, y: VIEW_H - 152, r: 30 },
  { action: 'chain', label: '鎖', x: VIEW_W - 170, y: VIEW_H - 280, r: 34 },
  { action: 'interact', label: '調', x: VIEW_W - 82, y: VIEW_H - 236, r: 42 },
  { action: 'jump', label: '跳', x: VIEW_W - 82, y: VIEW_H - 116, r: 56 },
];

/** キーボードとタッチを同じ操作にまとめる */
export class Controls {
  private keys = new Set<string>();
  /** 今使えるタッチボタン。使えないものは押しても反応しない */
  enabled: (action: Action) => boolean = () => true;
  private touches = new Map<number, Action>();
  private queue: Action[] = [];

  constructor() {
    window.addEventListener('keydown', (e) => {
      const action = KEYS[e.code];
      if (!action || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (!e.repeat) this.queue.push(...action);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    // 画面を離れている間に離したキーが押されたままになるのを防ぐ
    const clear = () => { this.keys.clear(); this.touches.clear(); this.queue = []; };
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  }

  /** 指の位置を更新する。離したときは pos を null にする */
  touch(id: number, pos: { x: number; y: number } | null) {
    const action = pos ? this.buttonAt(pos.x, pos.y) : undefined;
    if (action && this.touches.get(id) !== action) this.queue.push(action);
    if (action) this.touches.set(id, action);
    else this.touches.delete(id);
  }

  isDown(action: Action) {
    for (const code of this.keys) if (KEYS[code].includes(action)) return true;
    for (const a of this.touches.values()) if (a === action) return true;
    return false;
  }

  /** メニューを開いたときなどに、押されたままの指を忘れる */
  releaseTouches() { this.touches.clear(); }

  /** 前回から新しく押された操作を取り出す */
  takePressed(): Set<Action> {
    const pressed = new Set(this.queue);
    this.queue = [];
    return pressed;
  }

  private buttonAt(x: number, y: number): Action | undefined {
    let best: TouchButton | undefined;
    let bestDist = Infinity;
    for (const b of TOUCH_BUTTONS) {
      if (!this.enabled(b.action)) continue;
      const d = Math.hypot(x - b.x, y - b.y);
      if (d < b.r * 1.25 && d < bestDist) { best = b; bestDist = d; }
    }
    return best?.action;
  }
}
