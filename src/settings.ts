const KEY = 'zankyo-settings';

export const settings = { sound: true, music: true, shake: true };

try {
  const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
  if (typeof saved.sound === 'boolean') settings.sound = saved.sound;
  if (typeof saved.music === 'boolean') settings.music = saved.music;
  if (typeof saved.shake === 'boolean') settings.shake = saved.shake;
} catch { /* 保存領域が使えない環境では初期値のまま遊ぶ */ }

export function toggle(name: keyof typeof settings) {
  settings[name] = !settings[name];
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* 同上 */ }
}
