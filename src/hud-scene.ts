import Phaser from 'phaser';
import { RENDER_SCALE, VIEW_H, VIEW_W } from './config';
import { ARMORS, WEAPONS } from './gear';
import { TOUCH_BUTTONS, type Action, type Controls } from './controls';
import { music } from './music';
import { settings, toggle } from './settings';
import { sound } from './sound';
import { SPELL_NAMES, VOICE_TOTAL, has, maxHp, maxMp, playTime, save, state, voices, xpToNext } from './state';
import { objective } from './story';
import { FONT, band, faceKey, flourish, icons, label, panel, rowGlow } from './ui';
import { dim, lit } from './paint';

export interface Option { label: string; note?: string; act: () => void }
interface Choice { title: string; body?: string; options: Option[]; cancel?: () => void }
interface Talk { lines: string[]; index: number; shown: number; done?: () => void }

/** 会話の窓の位置。人物は画面の下寄りにいるので、隠さないよう上に出す */
const TALK_Y = 92, TALK_X = 70, TALK_W = VIEW_W - TALK_X * 2, TALK_H = 148;

/** 体力などの表示と、会話・選択肢の窓。窓が開いている間はステージが止まる */
export class HudScene extends Phaser.Scene {
  private controls!: Controls;
  private bars!: Phaser.GameObjects.Graphics;
  private hearts: Phaser.GameObjects.Image[] = [];
  private coin!: Phaser.GameObjects.Image;
  private goalBand!: Phaser.GameObjects.Image;
  private padFaces: Phaser.GameObjects.Image[] = [];
  private level!: Phaser.GameObjects.Text;
  private gold!: Phaser.GameObjects.Text;
  private goal!: Phaser.GameObjects.Text;
  private pads!: Phaser.GameObjects.Graphics;
  private padLabels: Phaser.GameObjects.Text[] = [];
  private menuButton!: Phaser.GameObjects.Image;
  private spell!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private bossName!: Phaser.GameObjects.Text;

  private talk?: Talk;
  private talkBox!: Phaser.GameObjects.Container;
  private talkName!: Phaser.GameObjects.Text;
  private talkText!: Phaser.GameObjects.Text;
  private talkMark!: Phaser.GameObjects.Text;
  private talkFace!: Phaser.GameObjects.Image;

  private choice?: Choice;
  private choiceBox?: Phaser.GameObjects.Container;
  private rows: { glow: Phaser.GameObjects.Image; text: Phaser.GameObjects.Text }[] = [];
  private cursor = 0;
  /** 窓が開いた直後の、うっかり入力を無視する残り時間 */
  private guard = 0;
  /** 結末の場面では、目的の表示を消す */
  quiet = false;
  private prompt_?: string;
  private boss?: { name: string; ratio: number };

  constructor() { super('hud'); }

  get busy() { return !!this.talk || !!this.choice; }

  create() {
    this.controls = this.registry.get('controls');
    this.talk = this.choice = this.boss = this.prompt_ = undefined;
    this.choiceBox = undefined;
    this.cameras.main.setOrigin(0, 0).setZoom(RENDER_SCALE);

    icons(this);
    this.hearts = [];
    this.goalBand = band(this, VIEW_W / 2, 24, 460, 42, false);
    this.add.image(42, 44, 'ui-medal').setScale(1 / 3);
    this.bars = this.add.graphics();
    this.coin = this.add.image(90, 76, 'ui-coin').setScale(1 / 3);
    this.level = label(this, 42, 43, '', 20, '#fff0c8');
    this.spell = label(this, 0, 53, '', 13, '#ffe3a0').setOrigin(0, 0.5);
    this.gold = label(this, 102, 76, '', 15, '#ffe9b8').setOrigin(0, 0.5);
    this.goal = label(this, VIEW_W / 2, 23, '', 14, '#f6e4b8');
    this.bossName = label(this, VIEW_W / 2, VIEW_H - 50, '', 18, '#ffe9c0').setVisible(false);
    this.padFaces = TOUCH_BUTTONS.map((b) => this.add.image(b.x, b.y, 'ui-pad').setScale(b.r / 51 / 3));
    this.pads = this.add.graphics();
    this.padLabels = TOUCH_BUTTONS.map((b) => label(this, b.x, b.y, ICONS[b.action] ? '' : b.label, b.r > 40 ? 25 : 20, '#fdeec4').setAlpha(0.95));
    this.hint = label(this, VIEW_W / 2, VIEW_H - 40, '', 17, '#ffe9b8');
    this.menuButton = this.add.image(VIEW_W - 40, 36, 'ui-menu').setScale(1 / 3);
    this.add.zone(VIEW_W - 44, 34, 88, 68).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.openMenu());

    const box = panel(this, TALK_X, TALK_Y, TALK_W, TALK_H);
    const plain = { fontFamily: FONT, resolution: RENDER_SCALE, padding: { x: 2, y: 3 } };
    this.talkFace = this.add.image(TALK_X + 76, TALK_Y + TALK_H / 2, 'ui-coin').setScale(1 / 3);
    this.talkName = this.add.text(0, TALK_Y + 14, '', { ...plain, fontSize: 17, color: '#f5cd7a' });
    this.talkText = this.add.text(0, TALK_Y + 44, '', { ...plain, fontSize: 19, color: '#f8f3e6', lineSpacing: 7 });
    this.talkMark = this.add.text(TALK_X + TALK_W - 40, TALK_Y + TALK_H - 32, '▼', { ...plain, fontSize: 14, color: '#f5cd7a' });
    this.talkBox = this.add.container(0, 0, [box, this.talkFace, this.talkName, this.talkText, this.talkMark]).setDepth(100).setVisible(false);

    this.controls.enabled = (a: Action) => (a === 'attack' ? has('sword') : a === 'magic' ? has('resonance') : a === 'chain' ? has('chain') : a === 'swap' ? has('quake') : a === 'interact' ? !!this.prompt_ : true);
    const move = (p: Phaser.Input.Pointer) => {
      if (!p.wasTouch) return;
      this.registry.set('touch', true);
      if (this.busy) return;
      this.controls.touch(p.id, p.isDown ? { x: p.x / RENDER_SCALE, y: p.y / RENDER_SCALE } : null);
    };
    const up = (p: Phaser.Input.Pointer) => this.controls.touch(p.id, null);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (this.talk) this.advance(); else move(p); });
    this.input.on('pointermove', move).on('pointerup', up).on('pointerupoutside', up);
  }

  update(_: number, delta: number) {
    this.guard -= delta;
    if (this.busy) {
      const pressed = this.controls.takePressed();
      if (this.talk) this.updateTalk(delta, pressed);
      else this.updateChoice(pressed);
    }
    const touch = this.registry.get('touch') as boolean;
    this.drawBars();
    this.goal.setText(this.boss || this.quiet ? '' : objective());
    this.goalBand.setVisible(!!this.goal.text);
    this.level.setText(`${state.level}`);
    this.spell.setText(has('quake') ? SPELL_NAMES[state.spell][0] : '').setX(98 + maxMp() * 1.5);
    this.gold.setText(has('ch1') || state.gold ? `${state.gold}${state.charms ? `   お守り ${state.charms}` : ''}` : '');
    this.coin.setVisible(!!this.gold.text);
    const row = has('resonance') ? 76 : 58;
    this.coin.setY(row);
    this.gold.setY(row);
    this.menuButton.setVisible(!this.busy);
    this.hint.setText(!touch && this.prompt_ && !this.busy ? `E ${this.prompt_}` : '');
    this.drawPads(touch && !this.busy);
  }

  // --- 会話 ---

  say(lines: string[], done?: () => void) {
    if (!lines.length) { done?.(); return; }
    this.controls.releaseTouches();
    this.talk = { lines, index: 0, shown: 0, done };
    this.guard = 220;
    this.showLine();
    this.talkBox.setVisible(true);
  }

  private showLine() {
    const { name } = this.line();
    this.talkName.setText(name);
    const face = faceKey(this, name), x = TALK_X + (face ? 148 : 34);
    this.talkFace.setVisible(!!face);
    if (face) {
      this.talkFace.setTexture(face).setAlpha(0.4);
      this.tweens.add({ targets: this.talkFace, alpha: 1, duration: 140 });
    }
    this.talkName.setX(x);
    this.talkText.setText('').setPosition(x, name ? TALK_Y + 44 : TALK_Y + 30).setWordWrapWidth(TALK_X + TALK_W - x - 30, true);
  }
  private line() {
    const raw = this.talk!.lines[this.talk!.index];
    const cut = raw.indexOf(':');
    // 話者名は短い。本文中の「:」と区別する
    return cut > 0 && cut <= 4 ? { name: raw.slice(0, cut), text: raw.slice(cut + 1) } : { name: '', text: raw };
  }

  private updateTalk(delta: number, pressed: Set<Action>) {
    const t = this.talk!;
    const { text } = this.line();
    const before = Math.floor(t.shown);
    t.shown = Math.min(text.length, t.shown + delta / 24);
    if (Math.floor(t.shown) !== before) {
      this.talkText.setText(text.slice(0, Math.floor(t.shown)));
      if (before % 3 === 0) sound.talk();
    }
    this.talkMark.setVisible(t.shown >= text.length && this.time.now % 800 < 520);
    if (pressed.has('ok')) this.advance();
  }

  private advance() {
    const t = this.talk;
    if (!t || this.guard > 0) return;
    const { text } = this.line();
    if (t.shown < text.length) {
      t.shown = text.length;
      this.talkText.setText(text);
      return;
    }
    if (++t.index < t.lines.length) {
      t.shown = 0;
      this.showLine();
      return;
    }
    this.talk = undefined;
    this.talkBox.setVisible(false);
    t.done?.();
  }

  // --- 選択肢 ---

  choose(choice: Choice, cursor = 0) {
    this.closeChoice();
    this.controls.releaseTouches();
    this.choice = choice;
    this.cursor = cursor;
    this.guard = 350;
    const n = choice.options.length;
    const body = choice.body ? label(this, 0, 0, choice.body, 16, '#e8e2d2', 440) : undefined;
    const rowH = choice.options.some((o) => o.note) ? 52 : 42;
    const bodyH = body ? body.height + 14 : 0;
    const h = 68 + bodyH + n * rowH + 14, top = (VIEW_H - h) / 2;
    const cx = VIEW_W / 2;
    const shade = this.add.graphics();
    shade.fillStyle(0x070b18, 0.6).fillRect(0, 0, VIEW_W, VIEW_H);
    const parts: Phaser.GameObjects.GameObject[] = [shade, panel(this, cx - 250, top, 500, h), label(this, cx, top + 31, choice.title, 24, '#f8d68a'), flourish(this, cx, top + 53, 300)];
    if (body) parts.push(body.setPosition(cx, top + 68 + body.height / 2));
    this.rows = choice.options.map((o, i) => {
      const y = top + 68 + bodyH + rowH * (i + 0.5);
      const glow = rowGlow(this, 440, rowH - 6).setPosition(cx, y), text = label(this, cx, o.note ? y - 9 : y, o.label, 18);
      const zone = this.add.zone(cx, y, 440, rowH - 6).setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => { this.cursor = i; });
      zone.on('pointerdown', () => { this.cursor = i; this.confirm(); });
      parts.push(glow, text, zone);
      if (o.note) parts.push(label(this, cx, y + 13, o.note, 12.5, '#aeb9cc'));
      return { glow, text };
    });
    this.choiceBox = this.add.container(0, 0, parts).setDepth(90);
    this.paintRows();
  }

  private closeChoice() {
    this.choice = undefined;
    this.choiceBox?.destroy();
    this.choiceBox = undefined;
    this.rows = [];
  }

  private updateChoice(pressed: Set<Action>) {
    const n = this.choice!.options.length;
    const step = Number(pressed.has('down') || pressed.has('right')) - Number(pressed.has('up') || pressed.has('left'));
    if (step) { this.cursor = (this.cursor + step + n) % n; sound.select(); }
    this.paintRows();
    if (pressed.has('menu') && this.choice!.cancel && this.guard <= 0) {
      const { cancel } = this.choice!;
      this.closeChoice();
      cancel!();
    } else if (pressed.has('ok')) this.confirm();
  }

  private paintRows() {
    this.rows.forEach(({ glow, text }, i) => {
      const on = i === this.cursor;
      glow.setVisible(on).setAlpha(0.88 + Math.sin(this.time.now / 260) * 0.12);
      text.setColor(on ? '#fff3cf' : '#c3cbda');
    });
  }

  private confirm() {
    if (!this.choice || this.guard > 0) return;
    const { act } = this.choice.options[this.cursor];
    sound.select();
    this.closeChoice();
    act();
  }

  openMenu(cursor = 0) {
    if (this.busy) return;
    const flip = (name: 'sound' | 'music' | 'shake', i: number) => () => { toggle(name); music.fade(); this.openMenu(i); };
    this.choose({
      title: 'メニュー',
      body: `Lv ${state.level}  次のレベルまで ${Math.max(0, xpToNext() - state.xp)}\n`
        + `体力 +${state.stats.life}  剣 +${state.stats.sword}  魔力 +${state.stats.magic}\n`
        + `遺声 ${voices()} / ${VOICE_TOTAL}  時間 ${playTime()}`,
      options: [
        { label: 'つづける', act: () => {} },
        { label: '装備', note: `${WEAPONS.find((w) => w.id === state.weapon)?.name} / ${ARMORS.find((a) => a.id === state.armor)?.name}`, act: () => this.openGear() },
        { label: `効果音:${settings.sound ? 'オン' : 'オフ'}`, act: flip('sound', 2) },
        { label: `音楽:${settings.music ? 'オン' : 'オフ'}`, act: flip('music', 3) },
        { label: `画面の揺れ:${settings.shake ? 'オン' : 'オフ'}`, act: flip('shake', 4) },
        { label: 'タイトルへ戻る', note: '最後に鳴らした鐘から再開します', act: () => this.toTitle() },
      ],
      cancel: () => {},
    }, cursor);
  }

  /** 剣と服を分けて並べ、数が増えても画面に収める */
  private openGear(kind: 'weapon' | 'armor' = 'weapon') {
    const owned = <T extends { id: string }>(list: T[]) => list.filter((g, i) => i === 0 || has(`own:${g.id}`));
    const wear = (id: string) => () => {
      state[kind] = id;
      state.hp = Math.min(state.hp, maxHp());
      save();
      this.openGear(kind);
    };
    const mark = (on: boolean) => (on ? '● ' : '');
    this.choose({
      title: kind === 'weapon' ? '装備:剣' : '装備:服', body: '選ぶと身につけます(● が今の装備)',
      options: [
        ...(kind === 'weapon' ? owned(WEAPONS) : owned(ARMORS)).map((w) => ({ label: mark(state[kind] === w.id) + w.name, note: w.note, act: wear(w.id) })),
        { label: kind === 'weapon' ? '服を選ぶ' : '剣を選ぶ', act: () => this.openGear(kind === 'weapon' ? 'armor' : 'weapon') },
        { label: 'もどる', act: () => this.openMenu(1) },
      ],
      cancel: () => this.openMenu(1),
    });
  }

  toTitle() {
    save();
    this.scene.stop('stage');
    this.scene.start('title');
  }

  // --- 知らせ ---

  banner(text: string) {
    const t = label(this, 0, -8, text, 34, '#fff0c4').setLetterSpacing(4);
    const all = this.add.container(VIEW_W / 2, 136, [band(this, 0, 0, 620, 84, false), t, flourish(this, 0, 26, 360)]).setAlpha(0).setDepth(60);
    this.tweens.add({ targets: all, alpha: 1, duration: 500, hold: 1500, yoyo: true, onComplete: () => all.destroy() });
  }
  private lastToast?: Phaser.GameObjects.Container;
  /** 短い知らせ。新しいものが来たら、前のものは消す */
  toast(text: string) {
    if (this.lastToast?.active) { this.tweens.killTweensOf(this.lastToast); this.lastToast.destroy(); }
    const t = this.lastToast = this.add.container(VIEW_W / 2, 176, [band(this, 0, 0, 480, 36), label(this, 0, -1, text, 17, '#ffe9b8')]).setAlpha(0).setDepth(60);
    this.tweens.add({ targets: t, alpha: 1, y: 166, duration: 250, hold: 1500, yoyo: true, onComplete: () => t.destroy() });
  }
  prompt(text?: string) { this.prompt_ = text; }
  showBoss(boss?: { name: string; ratio: number }) { this.boss = boss; }

  private drawBars() {
    const g = this.bars.clear(), max = maxHp();
    while (this.hearts.length < max) this.hearts.push(this.add.image(0, 0, 'ui-heart').setDepth(1));
    this.hearts.forEach((h, i) => {
      const low = state.hp === 1 && i === 0 ? 1 + Math.max(0, Math.sin(this.time.now / 150)) * 0.16 : 1;
      h.setVisible(i < max).setPosition(90 + i * Math.min(26, 270 / max), 31).setTexture(i < state.hp ? 'ui-heart' : 'ui-heart-off').setScale(low / 3);
    });
    const bar = (x: number, y: number, w: number, h: number, ratio: number, color: number) => {
      const k = Phaser.Math.Clamp(ratio, 0, 1) * w;
      g.fillStyle(0x070a16, 0.6).fillRoundedRect(x - 5, y - 3, w + 10, h + 7, 5);
      g.fillStyle(0xc9984a).fillRoundedRect(x - 3, y - 3, w + 6, h + 6, 4).fillStyle(0x151b30).fillRoundedRect(x - 1.4, y - 1.4, w + 2.8, h + 2.8, 2.6);
      if (k > 0) {
        g.fillGradientStyle(lit(color, 0.45), lit(color, 0.45), color, color).fillRect(x, y, k, h * 0.5);
        g.fillGradientStyle(color, color, dim(color, 0.42), dim(color, 0.42)).fillRect(x, y + h * 0.5, k, h * 0.5);
        g.fillStyle(0xffffff, 0.5).fillRect(x + 1, y + 1, Math.max(0, k - 2), Math.max(1, h * 0.13));
        if (ratio < 1) g.fillStyle(0xffffff, 0.75).fillRect(x + k - 1.4, y, 1.4, h);
      }
      for (const [ex, d] of [[x - 3, -1], [x + w + 3, 1]]) g.fillStyle(0x3a2814).fillTriangle(ex, y - 5, ex, y + h + 5, ex + d * (h * 0.6 + 6), y + h / 2).fillStyle(0xf0c874).fillTriangle(ex, y - 3, ex, y + h + 3, ex + d * (h * 0.6 + 3.4), y + h / 2);
    };
    if (has('resonance')) bar(86, 49, maxMp() * 1.5, 7, state.mp / maxMp(), 0x39b7c9);
    // 経験は、レベルの円のまわりに
    const grow = Phaser.Math.Clamp(state.xp / xpToNext(), 0, 1);
    if (grow > 0) g.lineStyle(4, 0x7fe0c8).beginPath().arc(42, 44, 21.6, -Math.PI / 2, -Math.PI / 2 + grow * Math.PI * 2).strokePath();
    this.bossName.setVisible(!!this.boss).setText(this.boss?.name ?? '');
    if (this.boss) bar(VIEW_W / 2 - 220, VIEW_H - 32, 440, 11, this.boss.ratio, 0xd2323a);
  }

  private drawPads(on: boolean) {
    const g = this.pads.clear();
    TOUCH_BUTTONS.forEach((b, i) => {
      const show = on && this.controls.enabled(b.action), face = this.padFaces[i];
      this.padLabels[i].setVisible(show);
      face.setVisible(show);
      if (b.action === 'magic') this.padLabels[i].setText(SPELL_NAMES[state.spell][1]);
      if (!show) return;
      const down = this.controls.isDown(b.action);
      face.setTexture(down ? 'ui-pad-on' : 'ui-pad').setScale((b.r / 51 / 3) * (down ? 0.95 : 1));
      if (b.action === 'interact') g.lineStyle(2.5, 0xffe08a, 0.5 + Math.sin(this.time.now / 200) * 0.3).strokeCircle(b.x, b.y, b.r + 5);
      const icon = ICONS[b.action];
      if (!icon) return;
      for (const [dy, c, a] of [[2, 0x0a0e1c, 0.55], [0, down ? 0xffffff : 0xfbe6b4, 0.95]]) for (const p of icon) g.fillStyle(c, a).fillPoints(p.map(([x, y]) => ({ x: b.x + x, y: b.y + y + dy })), true);
    });
  }
}

/** タッチボタンの絵。移動・剣・跳躍 */
const ICONS: Partial<Record<Action, [number, number][][]>> = {
  left: [[[-17, 0], [9, -17], [4, 0], [9, 17]]],
  right: [[[17, 0], [-9, -17], [-4, 0], [-9, 17]]],
  jump: [[[0, -21], [18, 0], [0, -7], [-18, 0]], [[0, -3], [18, 18], [0, 11], [-18, 18]]],
  attack: [[[21, -21], [18, -10], [-4, 12], [-11, 5], [11, -17]], [[-15, 2], [-2, 15], [-6, 18], [-18, 6]], [[-11, 9], [-8, 12], [-17, 21], [-21, 17]]],
};
