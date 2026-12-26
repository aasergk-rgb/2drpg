import Phaser from 'phaser';
import { ARENA_BELLS, AREAS, type AreaDef, CRACKED, EMPTY, type EnemyKind, Grid, SOLID, THEMES, THORN, bellPlace, toPx } from './areas';
import { Bat } from './bat';
import { Bell } from './bell';
import { Boar } from './boar';
import { ECHO, PLAYER, RENDER_SCALE, TILE, VIEW_H, VIEW_W } from './config';
import type { Controls } from './controls';
import type { Enemy } from './enemy';
import type { HudScene } from './hud-scene';
import { buildCollision, clearBaked, drawBackground, drawTerrain } from './level';
import { Player } from './player';
import { Chime, Gate, Item, Mushroom, drawPerson } from './props';
import { settings } from './settings';
import { Slime } from './slime';
import { sound } from './sound';
import { Stag } from './stag';
import {
  type Place, freePoints, gainXp, has, magicPower, maxHp, maxMp, playTime, refill, save, setFlag, state, swordPower, voices,
} from './state';
import * as story from './story';
import { FONT } from './ui';

interface Echo { x: number; y: number; vx: number; vy: number; left: number }
interface Wave { x: number; dir: number; left: number }
interface Drop { x: number; y: number; vy: number; life: number }
interface Person { npc: story.Npc; x: number; y: number; g: Phaser.GameObjects.Graphics }

export class StageScene extends Phaser.Scene {
  area!: AreaDef;
  grid!: Grid;
  player!: Player;
  enemies: Enemy[] = [];
  bells: Bell[] = [];
  chimes: Chime[] = [];
  gates: Gate[] = [];
  items: Item[] = [];
  boss?: Stag;

  private spawn!: Place;
  private controls!: Controls;
  private hud!: HudScene;
  private mushrooms: Mushroom[] = [];
  private people: Person[] = [];
  private echoes: Echo[] = [];
  private waves: Wave[] = [];
  private drops: Drop[] = [];
  private fx!: Phaser.GameObjects.Graphics;
  private nono!: Phaser.GameObjects.Graphics;
  private nonoAt = { x: 0, y: 0 };
  private hitStop = 0;
  private clock = 0;
  private started = false;
  private leaving = false;
  private safe = { x: 0, y: 0 };
  private cam = { x: 0, y: 0, look: 0 };
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private dust!: Phaser.GameObjects.Particles.ParticleEmitter;
  private mist!: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor() { super('stage'); }

  init(place: Place) {
    this.spawn = place;
    this.area = AREAS[place.area] ?? AREAS.village;
    this.hitStop = 0;
    this.started = this.leaving = false;
    this.boss = undefined;
    this.people = [];
    this.echoes = [];
    this.waves = [];
    this.drops = [];
  }

  private get worldW() { return this.grid.cols * TILE; }
  private get worldH() { return this.grid.rows * TILE; }

  create() {
    const { area } = this;
    this.controls = this.registry.get('controls');
    this.hud = this.scene.get('hud') as HudScene;
    this.hud.showBoss();
    this.physics.world.resume();
    this.grid = new Grid(area.cols, area.rows);
    area.build(this.grid);
    const theme = THEMES[area.theme()];

    clearBaked(this);
    drawBackground(this, this.grid, theme);
    drawTerrain(this, area, this.grid, theme);
    const tiles = buildCollision(this, this.grid);
    this.physics.world.setBounds(0, -400, this.worldW, this.worldH + 1000);

    this.makeSigns();
    this.bells = area.bells.map((b) => {
      const p = toPx(b);
      const bell = new Bell(this, p.x, p.y, false, b.id);
      bell.rung = has(`bell:${b.id}`);
      return bell;
    });
    this.gates = area.gates.map((d) => new Gate(this, d.id, d.x, d.top, d.bottom, !!d.fog, has(d.fog ? d.id.slice(4) : d.id)));
    this.chimes = area.chimes.map((c) => { const p = toPx(c); return new Chime(this, p.x, p.y, c.gate, has(c.gate)); });
    this.items = area.items.map((it) => { const p = toPx(it); return new Item(this, it.id, p.x, p.y, has(it.id)); });
    this.mushrooms = area.mushrooms.map((m) => { const p = toPx(m); return new Mushroom(this, p.x, p.y); });
    if (area.id === 'arena' && !has('boss')) {
      this.gates.push(new Gate(this, 'arena', 0, 12, 15, false, true));
      this.chimes = ARENA_BELLS.map((c) => { const p = toPx(c); return new Chime(this, p.x, p.y, 'arena', true); });
    }

    this.makeParticles();
    const peaceful = area.id === 'village' && has('olga');
    this.enemies = peaceful || (area.id === 'arena' && has('boss')) ? [] : area.enemies.map((e) => this.makeEnemy(e.kind, toPx(e)));
    this.player = new Player(this, this.spawn.x, this.spawn.y);
    this.safe = { x: this.spawn.x, y: this.spawn.y };
    const walkers = this.enemies.filter((e) => !(e instanceof Bat)).map((e) => e.box);
    const walls = this.gates.map((g) => g.box);
    this.physics.add.collider([this.player.box, ...walkers], tiles);
    this.physics.add.collider([this.player.box, ...walkers], walls);
    this.player.onLand = (v) => {
      sound.land();
      this.dust.explode(v > 500 ? 9 : 5, this.player.x, this.player.feet - 2);
    };
    this.player.onJump = () => this.dust.explode(4, this.player.x, this.player.feet - 2);
    this.player.onCast = () => this.fireEcho();
    if (this.spawn.x > this.worldW / 2) this.player.facing = -1;

    this.fx = this.add.graphics().setDepth(42);
    this.nono = this.add.graphics().setDepth(43);
    this.nonoAt = { x: this.spawn.x - 30, y: this.spawn.y - 60 };
    this.refreshPeople();

    this.cameras.main.setOrigin(0, 0).setZoom(RENDER_SCALE).fadeIn(400, 16, 32, 43);
    this.cam.look = this.player.facing * 60;
    this.cam.x = this.cameraX();
    this.cam.y = this.cameraY();
    this.cameras.main.setScroll(this.cam.x, this.cam.y);
  }

  private makeEnemy(kind: EnemyKind, at: { x: number; y: number }): Enemy {
    if (kind === 'slime') return new Slime(this, this.grid, at);
    if (kind === 'bat') return new Bat(this, this.grid, at);
    if (kind === 'boar') {
      const boar = new Boar(this, this.grid, at);
      boar.onSlam = () => this.shake(140, 0.003);
      return boar;
    }
    const stag = new Stag(this, this.grid, at);
    stag.onSlam = (wall) => {
      sound.slam();
      this.shake(wall ? 320 : 200, wall ? 0.009 : 0.006);
      this.dust.explode(18, stag.x, stag.feet - 3);
    };
    stag.onWave = (x, dir) => this.waves.push({ x: x + dir * 40, dir, left: 620 });
    stag.onFog = (first) => {
      this.mist.explode(40, stag.x, stag.y);
      sound.roar();
      this.chimes.forEach((c) => c.reset());
      if (first) this.hud.say(story.BOSS_FOG);
    };
    this.boss = stag;
    return stag;
  }

  private refreshPeople() {
    this.people.forEach((p) => p.g.destroy());
    this.people = story.npcsIn(this.area.id).map((npc) => {
      const p = toPx(npc);
      return { npc, ...p, g: this.add.graphics(p).setDepth(17) };
    });
  }

  update(_: number, delta: number) {
    const dt = Math.min(delta, 34);
    this.clock += dt;
    this.drawScenery(dt);
    if (this.hitStop > 0) this.hitStop -= dt;
    const stopped = this.hitStop > 0 || this.hud.busy;
    if (stopped !== this.physics.world.isPaused) {
      if (stopped) this.physics.world.pause();
      else this.physics.world.resume();
    }
    // 止まっている間の入力は溜めておき、動き出したときに使う
    if (stopped) { this.player.draw(); return; }
    if (!this.started) { this.started = true; this.arrive(); if (this.hud.busy) return; }

    const p = this.player;
    if (!this.leaving) {
      state.time += dt;
      const pressed = this.controls.takePressed();
      if (pressed.has('menu')) { this.hud.openMenu(); return; }
      this.checkInteract(pressed.has('interact'));
      if (this.hud.busy || this.leaving) return;
      p.crowded = this.enemies.some((e) => {
        const gap = (e.x - p.x) * p.facing;
        return e.alive && gap > -10 && gap < e.body.width / 2 + 22 && Math.abs(e.feet - p.feet) < 60;
      });
      p.update(dt, this.controls, pressed);
    }
    this.enemies.forEach((e) => e.update(dt, { x: p.x, feet: p.feet, dead: p.dead || this.leaving }));
    this.strike();
    this.moveEchoes(dt);
    this.moveWaves(dt);
    this.moveDrops(dt);
    if (!this.leaving) {
      this.touchThings();
      this.touchEnemies();
      this.checkFall();
      this.rememberSafeSpot();
      this.checkTriggers();
      this.checkExits();
      this.offerLevelUp();
    }
    this.hud.showBoss(this.boss?.alive && this.boss.awake ? { name: '大鹿ヴォルン', ratio: this.boss.ratio } : undefined);

    p.draw();
    this.enemies.forEach((e) => e.draw());
    this.drawEffects();
    this.moveCamera(dt);
  }

  // --- 物語と移動 ---

  private arrive() {
    if (this.area.id === 'village' && !has('intro')) {
      this.hud.say(story.INTRO, () => { setFlag('intro'); this.hud.banner(this.area.name); });
      return;
    }
    this.hud.banner(this.area.name);
    if (this.area.id === 'village' && has('boss') && !has('return')) this.hud.say(story.RETURN, () => setFlag('return'));
  }

  private checkTriggers() {
    if (this.hud.busy) return;
    const p = this.player;
    const col = p.x / TILE;
    if (this.area.id === 'village' && has('sword') && !has('olga') && col > 73) {
      this.enemies.filter((e) => e.alive).forEach((e) => { this.mist.explode(10, e.x, e.y); e.kill(); });
      this.hud.say(story.OLGA, () => { this.progress('olga'); this.hud.toast('村の東の霧が晴れた'); });
      return;
    }
    if (this.boss?.alive && !this.boss.awake && col > 9) {
      this.gates.find((g) => g.id === 'arena')?.set(false);
      sound.gate();
      const begin = () => { setFlag('bossintro'); sound.roar(); this.shake(500, 0.004); this.boss?.wake(); };
      if (has('bossintro')) begin();
      else this.hud.say(story.BOSS_INTRO, begin);
      return;
    }
    if (!p.onGround) return;
    const hit = this.area.triggers.find((t) => col >= t.from && col <= t.to + 1 && p.feet >= (t.minRow ?? 0) * TILE && !has(t.flag) && (t.when?.() ?? true));
    if (hit) this.hud.say(hit.lines, () => setFlag(hit.flag));
  }

  /** 物語を進め、それに合わせて人と霧の壁を更新する */
  private progress(flag: string) {
    setFlag(flag);
    this.refreshPeople();
    this.gates.filter((g) => g.fog && !g.open && has(g.id.slice(4))).forEach((g) => { g.set(true); sound.burst(); });
  }

  private checkExits() {
    const p = this.player;
    const side = p.x < 12 ? 'left' : p.x > this.worldW - 12 ? 'right' : undefined;
    if (!side) return;
    const exit = this.area.exits.find((e) => e.side === side);
    if (exit) this.go({ area: exit.to, ...toPx(exit.at) });
    else p.body.reset(Phaser.Math.Clamp(p.x, 13, this.worldW - 13), p.box.y);
  }

  go(place: Place, ms = 280) {
    if (this.leaving) return;
    this.leaving = true;
    save();
    const cam = this.cameras.main;
    cam.fadeOut(ms, 16, 32, 43);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.controls.takePressed();
      this.scene.restart(place);
    });
  }

  private checkInteract(pressed: boolean) {
    const p = this.player;
    const near = (x: number, y: number, r = 48) => Math.abs(p.x - x) < r && Math.abs(p.feet - y) < 40;
    let act: (() => void) | undefined;
    let text: string | undefined;
    const person = this.people.find((k) => near(k.x, k.y));
    const bell = this.bells.find((b) => b.rung && near(b.x, b.y, 34));
    const forge = this.area.id === 'village' && near(12.5 * TILE, 15 * TILE, 62);
    if (person) {
      text = '話す';
      act = () => { p.facing = person.x > p.x ? 1 : -1; this.hud.say(person.npc.lines()); };
    } else if (forge) {
      text = has('sword') ? '炉で鍛えなおす' : '剣を調べる';
      act = () => (has('sword') ? this.openForge() : this.takeSword());
    } else if (bell) {
      text = 'ほかの鐘へ移動';
      act = () => this.openWarp();
    }
    this.hud.prompt(text);
    if (pressed && act) act();
  }

  private takeSword() {
    sound.treasure();
    this.hud.say(story.SWORD, () => {
      this.progress('sword');
      this.nonoAt = { x: this.player.x - 200, y: this.player.feet - 160 };
      this.hud.toast('剣を手に入れた');
    });
  }

  private openForge() {
    const spent = state.stats.life + state.stats.sword + state.stats.magic;
    if (!spent) { this.hud.say(['トワ:師匠の炉だ。レベルが上がったら、ここで強さを振り直せる。']); return; }
    this.hud.choose({
      title: '師匠の炉', body: `強化を${spent}回分、選び直しますか?`,
      options: [
        { label: 'やめておく', act: () => {} },
        { label: '振り直す', act: () => { state.stats = { life: 0, sword: 0, magic: 0 }; state.hp = Math.min(state.hp, maxHp()); state.mp = Math.min(state.mp, maxMp()); save(); } },
      ],
      cancel: () => {},
    });
  }

  private openWarp() {
    const here = this.area.id;
    const spots = state.flags.filter((f) => f.startsWith('bell:')).flatMap((f) => bellPlace(f.slice(5)) ?? []);
    const others = spots.filter((s) => !(s.area === here && Math.abs(s.x - this.player.x) < 60));
    if (!others.length) { this.hud.say(['ノノ:ほかの鐘を鳴らしたら、ここからひとっ飛びできるよ。']); return; }
    this.hud.choose({
      title: 'どの鐘へ移動する?',
      options: [
        ...others.map((s) => ({ label: s.name, act: () => { sound.chime(); this.go({ area: s.area, x: s.x, y: s.y }, 450); } })),
        { label: 'やめる', act: () => {} },
      ],
      cancel: () => {},
    });
  }

  private offerLevelUp() {
    const p = this.player;
    if (this.hud.busy || p.dead || !p.onGround || freePoints() <= 0 || this.boss) return;
    if (this.enemies.some((e) => e.alive && Math.abs(e.x - p.x) < 240 && Math.abs(e.y - p.feet) < 160)) return;
    const pick = (stat: 'life' | 'sword' | 'magic') => () => {
      state.stats[stat]++;
      refill();
      save();
      this.ripple(p.x, p.feet - 24, 120);
    };
    sound.levelUp();
    this.hud.choose({
      title: 'レベルアップ!',
      body: freePoints() > 1 ? `何を伸ばす?(あと${freePoints()}回)` : '何を伸ばす?',
      options: [
        { label: '体力', note: `ハートが1つ増える(今 ${maxHp()})`, act: pick('life') },
        { label: '剣', note: `剣の威力が上がる(今 +${state.stats.sword * 15}%)`, act: pick('sword') },
        { label: '魔力', note: `魔法の威力と魔力の量が上がる(今 +${state.stats.magic * 30}%)`, act: pick('magic') },
      ],
    });
  }

  // --- 攻撃 ---

  private strike() {
    const area = this.player.hitArea;
    const attack = this.player.currentAttack;
    if (!area || !attack) return;
    const { swing, step, hit } = attack;
    for (const e of this.enemies) {
      if (!e.alive || hit.has(e) || !this.overlaps(area, e.body)) continue;
      hit.add(e);
      state.mp = Math.min(maxMp(), state.mp + PLAYER.mpPerHit);
      this.hurtEnemy(e, { damage: swing.damage * swordPower(), knockX: swing.knockX, knockY: swing.knockY, dir: this.player.facing }, step);
      this.freeze(swing.hitStop);
      this.shake(90, swing.shake);
    }
    for (const b of this.bells) {
      if (hit.has(b) || !Phaser.Geom.Intersects.RectangleToRectangle(area, b.area)) continue;
      hit.add(b);
      this.ringBell(b);
    }
    for (const c of this.chimes) {
      if (!c.rung && Phaser.Geom.Intersects.RectangleToRectangle(area, c.area)) this.ringChime(c);
    }
  }

  private hurtEnemy(e: Enemy, blow: { damage: number; knockX: number; knockY: number; dir: number }, step: number) {
    const dealt = e.hit(blow);
    sound.hit(step);
    this.sparks.explode(step === 2 ? 18 : 9, e.isBoss ? (e.x + this.player.x) / 2 : e.x, e.y - 4);
    this.popText(e.x, e.body.y - 22, String(dealt), step === 2);
    if (e.alive) return;
    state.defeated++;
    this.mist.explode(e.isBoss ? 60 : 16, e.x, e.y);
    if (e.isBoss) { this.finishBoss(e); return; }
    sound.burst();
    this.popText(e.x, e.y - 52, `経験 +${e.xp}`, false, '#a8e6dd');
    gainXp(e.xp);
    if (state.hp < maxHp() && Math.random() < 0.35) this.drops.push({ x: e.x, y: e.y, vy: -240, life: 9000 });
  }

  private finishBoss(e: Enemy) {
    sound.slam();
    sound.bell(196, 5, 0.7);
    this.waves = [];
    this.echoes = [];
    this.freeze(420);
    this.shake(700, 0.008);
    this.leaving = true;
    this.player.body.setVelocityX(0);
    gainXp(e.xp);
    refill();
    state.respawn = { area: 'village', x: 38.5 * TILE, y: 15 * TILE };
    setFlag('boss');
    this.time.delayedCall(1500, () => {
      sound.treasure();
      this.hud.say(story.BOSS_END, () => { this.leaving = false; this.go(state.respawn, 900); });
    });
  }

  /** 前方の、鳴らせる鐘か敵をねらう。何もなければまっすぐ飛ぶ */
  private fireEcho() {
    const p = this.player;
    const from = { x: p.x + p.facing * 18, y: p.feet - 28 };
    let best: { x: number; y: number } | undefined;
    let score: number = ECHO.range;
    const consider = (x: number, y: number, weight: number, aim: number) => {
      const dx = (x - from.x) * p.facing, dy = y - from.y;
      const d = Math.hypot(dx, dy);
      if (d * weight >= score || d > ECHO.range || Math.abs(Phaser.Math.RadToDeg(Math.atan2(dy, dx))) > aim) return;
      for (let s = 12; s < d - 14; s += 8) if (this.wallAt(from.x + ((x - from.x) * s) / d, from.y + (dy * s) / d)) return;
      best = { x, y };
      score = d * weight;
    };
    this.chimes.filter((c) => !c.rung).forEach((c) => consider(c.x, c.y, 0.4, ECHO.aimBell));
    this.enemies.filter((e) => e.alive).forEach((e) => consider(e.x, e.y, 1, ECHO.aim));
    const a = best ? Math.atan2(best.y - from.y, best.x - from.x) : p.facing > 0 ? 0 : Math.PI;
    this.echoes.push({ ...from, vx: Math.cos(a) * ECHO.speed, vy: Math.sin(a) * ECHO.speed, left: ECHO.range });
    sound.cast();
  }

  private wallAt(x: number, y: number) {
    const t = this.grid.at(x, y);
    return t === SOLID || t === CRACKED || this.gates.some((g) => g.blocks(x, y));
  }

  private moveEchoes(dt: number) {
    this.echoes = this.echoes.filter((b) => {
      b.x += (b.vx * dt) / 1000;
      b.y += (b.vy * dt) / 1000;
      b.left -= (ECHO.speed * dt) / 1000;
      const area = new Phaser.Geom.Rectangle(b.x - 11, b.y - 11, 22, 22);
      const chime = this.chimes.find((c) => !c.rung && Phaser.Geom.Intersects.RectangleToRectangle(area, c.area));
      if (chime) { this.ringChime(chime); return false; }
      const e = this.enemies.find((k) => k.alive && this.overlaps(area, k.body));
      if (e) {
        this.hurtEnemy(e, { damage: ECHO.damage * magicPower(), knockX: 190, knockY: -110, dir: Math.sign(b.vx) || 1 }, 1);
        this.ripple(b.x, b.y, 46);
        this.freeze(40);
        return false;
      }
      if (b.left > 0 && !this.wallAt(b.x, b.y)) return true;
      this.ripple(b.x, b.y, 34);
      return false;
    });
  }

  private moveWaves(dt: number) {
    const p = this.player;
    this.waves = this.waves.filter((w) => {
      w.x += (w.dir * 330 * dt) / 1000;
      w.left -= (330 * dt) / 1000;
      if (Math.abs(w.x - p.x) < 24 && p.feet > 16 * TILE - 24 && !this.leaving && p.damage(w.x)) this.afterDamage();
      return w.left > 0 && w.x > TILE && w.x < this.worldW - TILE;
    });
  }

  private moveDrops(dt: number) {
    const p = this.player;
    this.drops = this.drops.filter((d) => {
      d.vy = Math.min(300, d.vy + (700 * dt) / 1000);
      const ny = d.y + (d.vy * dt) / 1000;
      const floor = this.grid.at(d.x, ny + 12);
      if (d.vy > 0 && floor !== EMPTY && floor !== THORN) d.vy = 0;
      else d.y = ny;
      d.life -= dt;
      if (Math.abs(d.x - p.x) < 28 && Math.abs(d.y - (p.feet - 22)) < 40) {
        state.hp = Math.min(maxHp(), state.hp + 1);
        sound.pickup();
        return false;
      }
      return d.life > 0;
    });
  }

  private ringChime(c: Chime) {
    c.ring();
    sound.chime();
    this.ripple(c.x, c.y, 130);
    this.sparks.explode(14, c.x, c.y);
    if (c.gate === 'arena') {
      if (this.boss?.clearFog()) {
        this.mist.explode(46, this.boss.x, this.boss.y);
        this.shake(300, 0.006);
        this.hud.toast('霧がはがれた!');
      }
      this.chimes.forEach((k) => { k.rung = true; });
      return;
    }
    setFlag(c.gate);
    this.gates.find((g) => g.id === c.gate)?.set(true);
    sound.gate();
  }

  private ringBell(b: Bell) {
    if (b.id === 'village' && !has('boss')) {
      b.nudge();
      sound.slam();
      this.hud.say(['にぶい音がした。鐘に大きなひびが入っている。', has('olga') ? 'トワ:欠片があれば、直せるかもしれない。' : 'ノノ:この子、声が出なくなっちゃったんだ……。']);
      return;
    }
    const first = !b.rung;
    b.ring();
    const finale = b.id === 'village' && !has('ch1');
    sound.bell(finale ? 196 : 392, finale ? 5 : 2.6, 0.7);
    this.freeze(70);
    this.sparks.explode(16, b.x, b.y - 56);
    this.ripple(b.x, b.y - 56, finale ? 520 : 180, finale ? 1700 : 950);
    refill();
    state.respawn = { area: this.area.id, x: b.x, y: b.y };
    setFlag(`bell:${b.id}`);
    if (finale) this.finale();
    else this.hud.toast(first ? '小鐘が鳴った(回復・記録)' : '回復・記録した');
  }

  private finale() {
    this.shake(600, 0.004);
    this.leaving = true;
    this.player.body.setVelocityX(0);
    this.time.delayedCall(1700, () => {
      this.leaving = false;
      this.hud.say(story.FINALE, () => {
        this.progress('ch1');
        this.hud.choose({
          title: '第1章 完',
          body: `時間 ${playTime()}  Lv ${state.level}\n倒した敵 ${state.defeated}  遺声 ${voices()} / 4`,
          options: [
            { label: '村を歩く', note: '鐘から、森の探索にも戻れます', act: () => {} },
            { label: 'タイトルへ', act: () => this.hud.toTitle() },
          ],
        });
      });
    });
  }

  // --- 触れたもの ---

  private touchThings() {
    const p = this.player;
    if (p.falling) {
      const m = this.mushrooms.find((k) => k.touches(p.x, p.feet));
      if (m) { m.spring(); p.bounce(); sound.spring(); this.dust.explode(7, m.x, m.y - 28); }
    }
    const it = this.items.find((k) => k.touches(p.x, p.feet));
    if (!it) return;
    it.taken = true;
    setFlag(it.id);
    this.ripple(it.x, it.y - 24, 90);
    if (it.id === 'resonance') {
      sound.treasure();
      state.mp = maxMp();
      this.hud.say(story.RESONANCE);
    } else if (it.id.startsWith('voice:')) {
      sound.bell(659, 3, 0.4);
      this.hud.say([...(story.VOICES[it.id] ?? []), `遺声を見つけた(${voices()}個目)`]);
    } else if (it.id.startsWith('heart:')) {
      sound.treasure();
      refill();
      this.hud.say(['「体力の器」を手に入れた!\n最大体力が1つ増えた。']);
    } else {
      sound.pickup();
      gainXp(30);
      this.popText(it.x, it.y - 48, '経験 +30', true, '#a8e6dd');
    }
  }

  private touchEnemies() {
    const p = this.player;
    if (p.invulnerable > 0 || p.dead) return;
    const me = new Phaser.Geom.Rectangle(p.body.x + 3, p.body.y + 4, p.body.width - 6, p.body.height - 6);
    const foe = this.enemies.find((e) => e.harmful && Phaser.Geom.Intersects.RectangleToRectangle(
      me, new Phaser.Geom.Rectangle(e.body.x + 4, e.body.y + 4, e.body.width - 8, e.body.height - 4)));
    if (foe && p.damage(foe.x)) this.afterDamage();
  }

  private afterDamage() {
    sound.hurt();
    this.shake(180, 0.006);
    this.freeze(90);
    if (this.player.dead) this.fallen();
  }

  private fallen() {
    refill();
    this.go(state.respawn, 700);
  }

  private checkFall() {
    const p = this.player;
    const thorn = [-7, 7].some((d) => this.grid.at(p.x + d, p.feet - 7) === THORN);
    if (!thorn && p.feet < this.worldH + 80) return;
    state.hp--;
    sound.hurt();
    if (p.dead) { this.fallen(); return; }
    this.leaving = true;
    const cam = this.cameras.main;
    cam.fadeOut(220, 16, 32, 43);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      p.warp(this.safe.x, this.safe.y);
      p.invulnerable = PLAYER.invulnerableMs;
      this.controls.takePressed();
      this.cam.x = this.cameraX();
      this.cam.y = this.cameraY();
      this.leaving = false;
      cam.fadeIn(300, 16, 32, 43);
    });
  }

  private rememberSafeSpot() {
    const p = this.player;
    if (!p.onGround || this.leaving) return;
    const firm = [-TILE, 0, TILE].every((d) => this.grid.at(p.x + d, p.feet + 6) === SOLID && this.grid.at(p.x + d, p.feet - 7) !== THORN);
    if (firm) this.safe = { x: p.x, y: p.feet };
  }

  private overlaps(r: Phaser.Geom.Rectangle, b: Phaser.Physics.Arcade.Body) {
    return r.x < b.right && r.right > b.x && r.y < b.bottom && r.bottom > b.y;
  }
  private freeze(ms: number) { this.hitStop = Math.max(this.hitStop, ms); }
  private shake(ms: number, power: number) {
    if (settings.shake) this.cameras.main.shake(ms, power, true);
  }

  // --- カメラ ---

  private cameraX() {
    return Phaser.Math.Clamp(this.player.x - VIEW_W / 2 + this.cam.look, 0, this.worldW - VIEW_W);
  }
  private cameraY() {
    return Phaser.Math.Clamp(this.player.feet - VIEW_H * 0.68, 0, this.worldH - VIEW_H);
  }
  private moveCamera(dt: number) {
    const ease = (ms: number) => 1 - Math.exp(-dt / ms);
    this.cam.look += (this.player.facing * 70 - this.cam.look) * ease(420);
    this.cam.x += (this.cameraX() - this.cam.x) * ease(90);
    const falling = this.player.body.velocity.y > 450;
    this.cam.y += (this.cameraY() - this.cam.y) * ease(this.player.onGround ? 160 : falling ? 110 : 300);
    this.cameras.main.setScroll(this.cam.x, this.cam.y);
  }

  // --- 見た目 ---

  private drawScenery(dt: number) {
    this.bells.forEach((b) => b.draw(dt));
    this.gates.forEach((g) => g.draw(dt));
    this.chimes.forEach((c) => c.draw(dt));
    this.items.forEach((i) => i.draw(dt));
    this.mushrooms.forEach((m) => m.draw(dt));
    this.people.forEach((k) => drawPerson(k.g, k.npc.look, this.clock + k.x, this.player.x > k.x ? 1 : -1));
    this.drawNono(dt);
  }

  private drawNono(dt: number) {
    const g = this.nono.clear();
    if (!has('sword')) {
      // 炉のそばに置かれた剣
      if (this.area.id !== 'village') return;
      const x = 12.5 * TILE, y = 15 * TILE;
      g.fillStyle(0xffd872, 0.14 + Math.sin(this.clock / 300) * 0.06).fillCircle(x, y - 34, 36);
      g.fillStyle(0x16242c).fillRect(x - 21, y - 14, 42, 14).fillTriangle(x - 6, y - 58, x + 6, y - 58, x, y - 6).fillRect(x - 10, y - 63, 20, 7).fillRect(x - 3, y - 74, 6, 12);
      g.fillStyle(0x77706c).fillRect(x - 18, y - 11, 36, 11);
      g.fillStyle(0xf2dd9e).fillTriangle(x - 3.5, y - 56, x + 3.5, y - 56, x, y - 12);
      g.fillStyle(0xe5ab3d).fillRect(x - 8, y - 61, 16, 3.5);
      return;
    }
    const p = this.player, k = 1 - Math.exp(-dt / 260);
    this.nonoAt.x += (p.x - p.facing * 34 - this.nonoAt.x) * k;
    this.nonoAt.y += (p.feet - 66 + Math.sin(this.clock / 420) * 7 - this.nonoAt.y) * k;
    const { x, y } = this.nonoAt, flap = Math.sin(this.clock / 45) * 3;
    g.fillStyle(0xffe9a8, 0.16).fillCircle(x, y, 19);
    g.fillStyle(0xfff6d8, 0.6).fillEllipse(x - 6, y - 4 - flap, 9, 5).fillEllipse(x + 6, y - 4 - flap, 9, 5);
    g.fillStyle(0xffd872).fillCircle(x, y, 6);
    g.fillStyle(0xffffff).fillCircle(x - 1, y - 1.5, 3);
  }

  private drawEffects() {
    const g = this.fx.clear();
    for (const b of this.echoes) {
      const a = Math.atan2(b.vy, b.vx), pulse = Math.sin(this.clock / 40) * 2;
      for (let i = 3; i >= 1; i--) {
        g.lineStyle(3, 0xffd872, 0.75 - i * 0.18);
        g.beginPath().arc(b.x - Math.cos(a) * i * 9, b.y - Math.sin(a) * i * 9, 12 + pulse, a - 1.1, a + 1.1).strokePath();
      }
      g.fillStyle(0xffd872, 0.35).fillCircle(b.x, b.y, 14 + pulse);
      g.fillStyle(0xfff3cf).fillCircle(b.x, b.y, 7);
    }
    for (const w of this.waves) {
      const y = 16 * TILE, h = 26 + Math.sin(this.clock / 40) * 4;
      g.fillStyle(0x16242c).fillTriangle(w.x - 26, y, w.x + 26, y, w.x + w.dir * 12, y - h - 5);
      g.fillStyle(0xd8b79a).fillTriangle(w.x - 21, y, w.x + 21, y, w.x + w.dir * 11, y - h);
      g.fillStyle(0xf6e4cc, 0.7).fillCircle(w.x - w.dir * 22, y - 6, 7).fillCircle(w.x - w.dir * 38, y - 4, 4);
    }
    for (const d of this.drops) {
      if (d.life < 2200 && this.clock % 200 < 90) continue;
      for (const [r, c] of [[12, 0x16242c], [9, 0xe2574c]]) {
        g.fillStyle(c).fillCircle(d.x - r * 0.5, d.y - r * 0.25, r * 0.56).fillCircle(d.x + r * 0.5, d.y - r * 0.25, r * 0.56);
        g.fillTriangle(d.x - r, d.y, d.x + r, d.y, d.x, d.y + r);
      }
    }
  }

  /** 音が広がる金色の輪 */
  private ripple(x: number, y: number, radius: number, ms = 700) {
    for (let i = 0; i < 3; i++) {
      const ring = this.add.circle(x, y, 8).setStrokeStyle(4, 0xffd872).setDepth(40).setFillStyle();
      this.tweens.add({ targets: ring, radius, alpha: 0, delay: i * ms * 0.13, duration: ms, ease: 'Cubic.out', onComplete: () => ring.destroy() });
    }
  }

  private popText(x: number, y: number, value: string, big: boolean, color = big ? '#ffd872' : '#ffffff') {
    const t = this.add.text(x, y, value, {
      fontFamily: FONT, fontSize: big ? 26 : 18, fontStyle: 'bold', color, stroke: '#16242c', strokeThickness: 5, resolution: RENDER_SCALE,
    }).setOrigin(0.5).setDepth(50);
    this.tweens.add({ targets: t, y: y - 32, duration: 620, ease: 'Cubic.out' });
    this.tweens.add({ targets: t, alpha: 0, delay: 480, duration: 240, onComplete: () => t.destroy() });
  }

  private makeSigns() {
    const touch = this.registry.get('touch') as boolean;
    for (const s of this.area.signs) {
      const p = toPx(s);
      const text = this.add.text(p.x, p.y - 78, touch ? s.touch : s.key, {
        fontFamily: FONT, fontSize: 15, fontStyle: 'bold', color: '#3b2b22', align: 'center', lineSpacing: 4, resolution: RENDER_SCALE,
      }).setOrigin(0.5).setDepth(13);
      const w = text.width + 26, h = text.height + 16, y = p.y - 78;
      const g = this.add.graphics().setDepth(12);
      g.fillStyle(0x16242c).fillRect(p.x - 5, y, 10, 78);
      g.fillStyle(0x7d5b41).fillRect(p.x - 3, y, 6, 78);
      g.fillStyle(0x16242c).fillRoundedRect(p.x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4, 7);
      g.fillStyle(0xdcbd88).fillRoundedRect(p.x - w / 2, y - h / 2, w, h, 5);
    }
  }

  private makeParticles() {
    if (!this.textures.exists('dot')) {
      const g = this.make.graphics({}, false);
      g.fillStyle(0xffffff).fillCircle(16, 16, 16).generateTexture('dot', 32, 32);
      g.clear().fillStyle(0xffffff).fillTriangle(0, 5, 32, 0, 32, 10).generateTexture('shard', 32, 10);
      g.destroy();
    }
    this.sparks = this.add.particles(0, 0, 'shard', {
      speed: { min: 140, max: 460 }, angle: { min: 0, max: 360 }, rotate: { onEmit: (p) => Phaser.Math.RadToDeg(Math.atan2(p!.velocityY, p!.velocityX)) + 180 },
      scale: { start: 0.75, end: 0 }, lifespan: { min: 160, max: 380 }, tint: [0xffd872, 0xfff3cf, 0xffb03a], emitting: false,
    }).setDepth(45);
    this.dust = this.add.particles(0, 0, 'dot', {
      speedX: { min: -90, max: 90 }, speedY: { min: -50, max: -5 }, scale: { start: 0.24, end: 0 },
      alpha: { start: 0.7, end: 0 }, lifespan: 340, tint: 0xd8d2b4, emitting: false,
    }).setDepth(28);
    this.mist = this.add.particles(0, 0, 'dot', {
      speed: { min: 30, max: 170 }, gravityY: -130, scale: { start: 0.55, end: 0 }, alpha: { start: 0.7, end: 0 },
      lifespan: { min: 380, max: 820 }, tint: [0x9fb8c4, 0xc4d5da], emitting: false,
    }).setDepth(44);
  }
}
