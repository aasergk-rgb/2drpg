import { VIEW_H, setViewWidth } from './config';
import { FONT } from './ui';

/** 全画面と画面の向き。スマホでは、横向きの全画面になってから始める */

type FullDoc = Document & { webkitFullscreenEnabled?: boolean; webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
type FullRoot = HTMLElement & { webkitRequestFullscreen?: () => void };

const doc = document as FullDoc, root = document.documentElement as FullRoot;
const mobile = window.matchMedia('(pointer: coarse)').matches;
const upright = window.matchMedia('(orientation: portrait)');
/** ホーム画面から開いたときは、もともとブラウザの枠がない */
const bare = window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || !!(navigator as { standalone?: boolean }).standalone;
/** 全画面にできるか。iPhone の Safari や、許可のない埋め込みではできない */
const able = !!(doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled);
/** 直前の切り替えを断られたか。待ち続けて始められなくなるのを防ぐ */
let refused = false;

export const canFull = () => able && !mobile;
export const isFull = () => !!(doc.fullscreenElement ?? doc.webkitFullscreenElement);

async function enter() {
  refused = false;
  try {
    if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' });
    else root.webkitRequestFullscreen?.();
  } catch { refused = true; return; }
  // 向きの固定も Esc の受け取りも、できない端末では今までどおり
  try { await (screen.orientation as unknown as { lock(o: string): Promise<void> }).lock('landscape'); } catch { /* 手で横向きにしてもらう */ }
  try { await (navigator as unknown as { keyboard: { lock(k: string[]): Promise<void> } }).keyboard.lock(['Escape']); } catch { /* Esc で全画面が終わる */ }
}

export function toggleFull() {
  if (!isFull()) void enter();
  else if (doc.exitFullscreen) void doc.exitFullscreen();
  else doc.webkitExitFullscreen?.();
}

/** スマホの画面いっぱいに映すための、見える範囲の横幅 */
export function fitView() {
  if (mobile) setViewWidth(Math.round((VIEW_H * window.innerWidth) / window.innerHeight / 2) * 2);
}

/** 遊べる状態になるまで待つ。始まったあとに縦向きへ戻したときは onTurn で知らせる */
export function ready(onTurn: (stopped: boolean) => void): Promise<void> {
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyF' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !able) return;
    e.preventDefault();
    toggleFull();
  });
  if (!mobile) return Promise.resolve();

  const gate = document.getElementById('gate')!, [title, note] = gate.querySelectorAll('p');
  gate.style.fontFamily = FONT;
  let started = false, timer = 0;
  return new Promise((begin) => {
    const update = () => {
      const turn = upright.matches, wait = turn || (!started && able && !refused && !bare && !isFull());
      gate.hidden = !wait;
      gate.classList.toggle('turn', turn);
      title.textContent = turn ? '横画面で遊ぶゲームです' : '残響の剣';
      note.textContent = !turn ? 'タップして全画面ではじめる' : able && !isFull() ? 'タップすると、横向きの全画面になります' : '端末を横向きにしてください';
      if (started) onTurn(wait);
      // 全画面や回転の動きが落ち着いてから、画面の広さを測る
      window.clearTimeout(timer);
      if (!started && !wait) timer = window.setTimeout(() => { started = true; begin(); }, 350);
    };
    // ブラウザが全画面を許すのは、指を離した瞬間だけ。途中で全画面が終わっても、次に触れたときに戻す
    window.addEventListener('touchend', () => { if (able && !bare && !isFull()) void enter().then(update); }, true);
    upright.addEventListener('change', update);
    window.addEventListener('resize', update);
    for (const type of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(type, update);
    update();
  });
}
