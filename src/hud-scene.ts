import Phaser from 'phaser';
import { RENDER_SCALE, VIEW_H, VIEW_W } from './config';
import { ARMORS, WEAPONS } from './gear';
import { TOUCH_BUTTONS, type Action, type Controls } from './controls';
import { music } from './music';
import { settings, toggle } from './settings';
import { sound } from './sound';
import { SPELL_NAMES, VOICE_TOTAL, has, maxHp, maxMp, playTime, save, state, voices, xpToNext } from './state';
import { objective } from './story';
import { FONT, INK, label } from './ui';

export interface Option { label: string; note?: string; act: () => void }
interface Choice { title: string; body?: string; options: Option[]; cancel?: () => void }
interface Talk { lines: string[]; index: number; shown: number; done?: () => void }

/** 会話の窓の位置。人物は画面の下寄りにいるので、隠さないよう上に出す */
const TALK_Y = 92;

/** 体力などの表示と、会話・選択肢の窓。窓が開いている間はステージが止まる */
export class HudScene extends Phaser.Scene {
  private controls!: Controls;
  private bars!: Phaser.GameObjects.Graphics;
  private level!: Phaser.GameObjects.Text;
  private gold!: Phaser.GameObjects.Text;
  private goal!: Phaser.GameObjects.Text;
  private pads!: Phaser.GameObjects.Graphics;
  private padLabels: Phaser.GameObjects.Text[] = [];
  private menuButton!: Phaser.GameObjects.Text;
  private spell!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private bossName!: Phaser.GameObjects.Text;

  private talk?: Talk;
  private talkBox!: Phaser.GameObjects.Container;
  private talkName!: Phaser.GameObjects.Text;
  private talkText!: Phaser.GameObjects.Text;
  private talkMark!: Phaser.GameObjects.Text;

  private choice?: Choice;
  private choiceBox?: Phaser.GameObjects.Container;
  private rows: Phaser.GameObjects.Graphics[] = [];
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

    this.bars = this.add.graphics();
    this.level = label(this, 20, 74, '', 14).setOrigin(0, 0.5);
    this.spell = label(this, 0, 52, '', 13, '#ffe3a0').setOrigin(0, 0.5);
    this.gold = label(this, 184, 74, '', 14, '#ffe3a0').setOrigin(0, 0.5);
    this.goal = label(this, VIEW_W / 2, 24, '', 14, '#ffe9b8');
    this.bossName = label(this, VIEW_W / 2, VIEW_H - 48, '', 16).setVisible(false);
    this.pads = this.add.graphics();
    this.padLabels = TOUCH_BUTTONS.map((b) => label(this, b.x, b.y, b.label, b.r > 45 ? 28 : 22).setAlpha(0.9));
    this.hint = label(this, VIEW_W / 2, VIEW_H - 40, '', 17, '#ffe3a0');
    this.menuButton = label(this, VIEW_W - 56, 28, 'メニュー', 15);
    this.add.zone(VIEW_W - 56, 28, 104, 50).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.openMenu());

    const box = this.add.graphics();
    box.fillStyle(INK, 0.93).fillRoundedRect(110, TALK_Y, VIEW_W - 220, 144, 12);
    box.lineStyle(2.5, 0xe5ab3d).strokeRoundedRect(110, TALK_Y, VIEW_W - 220, 144, 12);
    const plain = { fontFamily: FONT, resolution: RENDER_SCALE };
    this.talkName = this.add.text(138, TALK_Y + 14, '', { ...plain, fontSize: 16, fontStyle: 'bold', color: '#ffd872' });
    this.talkText = this.add.text(138, TALK_Y + 42, '', {
      ...plain, fontSize: 20, color: '#ffffff', lineSpacing: 8, wordWrap: { width: VIEW_W - 280, useAdvancedWrap: true },
    });
    this.talkMark = this.add.text(VIEW_W - 146, TALK_Y + 114, '▼', { ...plain, fontSize: 16, color: '#ffd872' });
    this.talkBox = this.add.container(0, 0, [box, this.talkName, this.talkText, this.talkMark]).setDepth(100).setVisible(false);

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
    this.goal.setText(this.boss || this.quiet ? '' : `目的:${objective()}`);
    this.level.setText(`Lv ${state.level}`);
    this.spell.setText(has('quake') ? SPELL_NAMES[state.spell][0] : '').setX(32 + maxMp() * 1.7);
    this.gold.setText(has('ch1') || state.gold ? `${state.gold}${state.charms ? `   お守り ${state.charms}` : ''}` : '');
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
    this.talkText.setText('').setY(name ? TALK_Y + 42 : TALK_Y + 30);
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
    const h = 62 + bodyH + n * rowH + 14, top = (VIEW_H - h) / 2;
    const cx = VIEW_W / 2;
    const shade = this.add.graphics();
    shade.fillStyle(0x0b151b, 0.5).fillRect(0, 0, VIEW_W, VIEW_H);
    shade.fillStyle(INK, 0.96).fillRoundedRect(cx - 250, top, 500, h, 14);
    shade.lineStyle(2.5, 0xe5ab3d).strokeRoundedRect(cx - 250, top, 500, h, 14);
    const parts: Phaser.GameObjects.GameObject[] = [shade, label(this, cx, top + 34, choice.title, 23, '#ffd872')];
    if (body) parts.push(body.setPosition(cx, top + 62 + body.height / 2));
    this.rows = choice.options.map((o, i) => {
      const y = top + 62 + bodyH + rowH * (i + 0.5);
      const bg = this.add.graphics({ x: cx, y });
      const zone = this.add.zone(cx, y, 440, rowH - 6).setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => { this.cursor = i; });
      zone.on('pointerdown', () => { this.cursor = i; this.confirm(); });
      parts.push(bg, label(this, cx, o.note ? y - 9 : y, o.label, 18), zone);
      if (o.note) parts.push(label(this, cx, y + 13, o.note, 13, '#cfd8d8'));
      bg.setData('h', rowH - 6);
      return bg;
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
    this.rows.forEach((g, i) => {
      const h = g.getData('h') as number;
      g.clear().fillStyle(i === this.cursor ? 0x9a6a35 : 0x2b3f49).fillRoundedRect(-220, -h / 2, 440, h, 8);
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
    const t = label(this, VIEW_W / 2, 128, text, 32, '#fff3cf').setAlpha(0).setDepth(60);
    this.tweens.add({ targets: t, alpha: 1, duration: 450, hold: 1500, yoyo: true, onComplete: () => t.destroy() });
  }
  private lastToast?: Phaser.GameObjects.Text;
  /** 短い知らせ。新しいものが来たら、前のものは消す */
  toast(text: string) {
    if (this.lastToast?.active) { this.tweens.killTweensOf(this.lastToast); this.lastToast.destroy(); }
    const t = this.lastToast = label(this, VIEW_W / 2, 176, text, 18, '#ffe3a0').setAlpha(0).setDepth(60);
    this.tweens.add({ targets: t, alpha: 1, y: 166, duration: 250, hold: 1500, yoyo: true, onComplete: () => t.destroy() });
  }
  prompt(text?: string) { this.prompt_ = text; }
  showBoss(boss?: { name: string; ratio: number }) { this.boss = boss; }

  private drawBars() {
    const g = this.bars.clear();
    const max = maxHp();
    for (let i = 0; i < max; i++) {
      const x = 32 + i * Math.min(29, 300 / max), y = 28;
      const heart = (r: number, color: number) => {
        g.fillStyle(color).fillCircle(x - r * 0.5, y - r * 0.25, r * 0.56).fillCircle(x + r * 0.5, y - r * 0.25, r * 0.56);
        g.fillTriangle(x - r, y, x + r, y, x, y + r);
      };
      heart(14, INK);
      heart(10.5, i < state.hp ? 0xe2574c : 0x43565f);
      if (i < state.hp) g.fillStyle(0xffffff, 0.6).fillCircle(x - 5, y - 4.5, 2);
    }
    const bar = (x: number, y: number, w: number, h: number, ratio: number, color: number) => {
      g.fillStyle(INK).fillRoundedRect(x - 2.5, y - 2.5, w + 5, h + 5, 4);
      g.fillStyle(0x43565f).fillRect(x, y, w, h);
      g.fillStyle(color).fillRect(x, y, w * Phaser.Math.Clamp(ratio, 0, 1), h);
    };
    if (has('resonance')) bar(20, 48, maxMp() * 1.7, 9, state.mp / maxMp(), 0xf3bd4c);
    bar(72, 71, 74, 5, state.xp / xpToNext(), 0x8fd0c8);
    if (this.gold.text) g.fillStyle(INK).fillCircle(170, 74, 8.5).fillStyle(0xf3bd4c).fillCircle(170, 74, 6.5).fillStyle(0xfff0c0).fillCircle(170, 74, 2.6);
    this.bossName.setVisible(!!this.boss).setText(this.boss?.name ?? '');
    if (this.boss) bar(VIEW_W / 2 - 220, VIEW_H - 32, 440, 11, this.boss.ratio, 0xd9503f);
  }

  private drawPads(on: boolean) {
    const g = this.pads.clear();
    TOUCH_BUTTONS.forEach((b, i) => {
      const show = on && this.controls.enabled(b.action);
      this.padLabels[i].setVisible(show);
      if (b.action === 'magic') this.padLabels[i].setText(SPELL_NAMES[state.spell][1]);
      if (!show) return;
      const down = this.controls.isDown(b.action);
      g.fillStyle(down ? 0xffd872 : INK, down ? 0.5 : 0.35).fillCircle(b.x, b.y, b.r);
      g.lineStyle(3, b.action === 'interact' ? 0xffd872 : 0xffffff, 0.5).strokeCircle(b.x, b.y, b.r);
    });
  }

}
