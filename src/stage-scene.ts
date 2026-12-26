import Phaser from 'phaser';
import { ARENA_BELLS, AREAS, type AreaDef, CRACKED, type Rect, type Theme, EMPTY, type EnemyKind, Grid, LEDGE, SOLID, THEMES, THORN, bellPlace, toPx } from './areas';
import { Archer } from './archer';
import { Bat } from './bat';
import { Ambience } from './backdrop';
import { Bell } from './bell';
import { Boar } from './boar';
import { Bug } from './bug';
import { BUG, CHAIN, ECHO, PLAYER, QUAKE, RESCUE, RENDER_SCALE, SILENCE, TILE, VIEW_H, VIEW_W } from './config';
import type { Controls } from './controls';
import type { Blow, Boss, Enemy, Shot } from './enemy';
import { Forge } from './forge';
import { ARMORS, WEAPONS, weaponOf } from './gear';
import { Golem } from './golem';
import { Harpy } from './harpy';
import type { HudScene } from './hud-scene';
import { Figure } from './people';
import { buildCollision, clearBaked, drawBackground, drawCrack, drawTerrain } from './level';
import { Player } from './player';
import { Chime, Gate, Item, Mushroom, Rock, drawCart } from './props';
import { settings } from './settings';
import { Skeleton } from './skeleton';
import { Slime } from './slime';
import { sound } from './sound';
import { Sprite } from './sprite';
import { Stag } from './stag';
import {
  type Place, freePoints, gainXp, has, magicPower, maxHp, maxMp, playTime, refill, save, setFlag, state, swordPower, voices, type Spell, VOICE_TOTAL, flipFlag,
} from './state';
import * as story from './story';
import { Sylphe } from './sylphe';
import { FONT, icons, spirit, wing } from './ui';
import { Rig, halo, lightImage, texture } from './paint';
import { altar, lectern, signboard } from './wares';
import { Choir } from './choir';
import { GreatBell } from './great-bell';
import { Knight } from './knight';
import { type Mood, music } from './music';
import { Olga } from './olga';
import { Mirror } from './mirror';
import { Phantom, Vent } from './phantom';
import { Serpent } from './serpent';
import { Soldier } from './soldier';
import { Pool } from './water';
import { Crumble, Wind, drawChain, drawRing } from './wind';

interface Echo { x: number; y: number; vx: number; vy: number; left: number; blade?: boolean }
interface Wave { x: number; y: number; dir: number; left: number; wind?: boolean; speed?: number }
type Catch = { x: number; y: number; ring?: boolean; foe?: Enemy };
interface Drop { x: number; y: number; vy: number; life: number; coin?: number; vx?: number }
interface Crack extends Rect { id: string; g: Phaser.GameObjects.Image }
interface Cart { x: number; y: number; dir: 1 | -1; end: number }
const REGIONS = [
  { prefix: 'village', name: 'カンパネ村' }, { prefix: 'forest', name: 'ざわめきの森' },
  { prefix: 'mine', name: '沈んだ鉱山' }, { prefix: 'cliff', name: '風哭きの断崖' },
  { prefix: 'city', name: '水底の旧都' }, { prefix: 'tower', name: '大鐘楼' },
];
const SPELL_ORDER: Spell[] = ['echo', 'quake', 'silence'];
interface Person { npc: story.Npc; x: number; y: number; g: Figure }

export class StageScene extends Phaser.Scene {
  area!: AreaDef;
  grid!: Grid;
  player!: Player;
  enemies: Enemy[] = [];
  bells: Bell[] = [];
  chimes: Chime[] = [];
  gates: Gate[] = [];
  items: Item[] = [];
  boss?: Boss;
  cracks: Crack[] = [];
  rocks: Rock[] = [];
  carts: Cart[] = [];

  winds: Wind[] = [];
  crumbles: Crumble[] = [];
  shots: Shot[] = [];
  rings: { x: number; y: number }[] = [];
  pools: Pool[] = [];
  phantoms: Phantom[] = [];
  vents: Vent[] = [];
  /** 静寂の残り時間 */
  silent = 0;
  private dullAt = -9999;

  private aimed?: Catch;
  private link?: { x: number; y: number; time: number };
  private spawn!: Place;
  private controls!: Controls;
  private hud!: HudScene;
  private theme!: Theme;
  private tiles!: Phaser.Tilemaps.TilemapLayer;
  private glows: { x: number; y: number; r: number }[] = [];
  private shade?: Phaser.GameObjects.RenderTexture;
  private lamp?: Phaser.GameObjects.Image;
  private front!: Phaser.GameObjects.Graphics;
  private mushrooms: Mushroom[] = [];
  private people: Person[] = [];
  private echoes: Echo[] = [];
  /** ノノの灯がともっているか */
  private light = false;
  private waves: Wave[] = [];
  private drops: Drop[] = [];
  private ambience!: Ambience;
  private fairy!: Rig;
  private fairyLight!: Phaser.GameObjects.Image;
  private altar?: Phaser.GameObjects.Image;
  private shadows!: Phaser.GameObjects.Graphics;
  private dropFaces: Phaser.GameObjects.Image[] = [];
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
  private debris!: Phaser.GameObjects.Particles.ParticleEmitter;
  private mist!: Phaser.GameObjects.Particles.ParticleEmitter;
  private bubbles!: Phaser.GameObjects.Particles.ParticleEmitter;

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
    this.cracks = [];
    this.rocks = [];
    this.carts = [];
    this.shots = [];
    this.silent = 0;
    this.aimed = this.link = undefined;
    this.shade = undefined;
  }

  private get worldW() { return this.grid.cols * TILE; }
  private get worldH() { return this.grid.rows * TILE; }

  create() {
    const { area } = this;
    this.controls = this.registry.get('controls');
    this.hud = this.scene.get('hud') as HudScene;
    this.hud.showBoss();
    this.light = false;
    this.hud.quiet = area.id === 'epilogue';
    this.physics.world.resume();
    this.grid = new Grid(area.cols, area.rows);
    area.build(this.grid);
    const theme = this.theme = THEMES[area.theme()];

    clearBaked(this);
    drawBackground(this, this.grid, theme);
    drawTerrain(this, area, this.grid, theme);
    // ひびの入った岩は、地形を描いたあとに重ねる。壊れたものは置かない
    this.cracks = area.cracks.filter((c) => !has(c.id)).map((c) => {
      this.grid.fill(c.x0, c.x1, c.y0, c.y1, CRACKED);
      return { ...c, g: drawCrack(this, c, theme) };
    });
    this.crumbles = area.crumbles.map((c) => {
      this.grid.ledge(c.x0, c.x1, c.row);
      return new Crumble(this, c.x0, c.x1, c.row);
    });
    this.winds = area.winds.map((w) => new Wind(w));
    this.rings = area.rings.map((r) => toPx(r));
    this.pools = area.pools.map((d) => new Pool(d, has(`tide:${d.id}`)));
    this.vents = area.vents.map((v) => new Vent(v));
    this.phantoms = area.phantoms.map((d) => new Phantom(d));
    this.phantoms.forEach((f) => this.grid.ledge(f.def.x0, f.def.x1, f.def.row));
    const tiles = this.tiles = buildCollision(this, this.grid);
    this.phantoms.filter((f) => !f.solid).forEach((f) => this.setLedge(f.def, false));
    this.rocks = area.rocks.map((r) => { const p = toPx(r); return new Rock(this, p.x, p.y, false); });
    this.carts = area.rails.flatMap((r) => {
      const a = toPx({ x: r.from, row: r.row }), b = toPx({ x: r.to, row: r.row });
      return [{ x: a.x, y: a.y, dir: 1 as const, end: b.x - 70 }, { x: b.x, y: b.y, dir: -1 as const, end: a.x + 70 }];
    });
    for (const n of area.notes) {
      const p = toPx(n);
      this.add.image(p.x, p.y, texture(this, 'lectern', 48, 52, 3, lectern)).setOrigin(0.5, 49 / 52).setScale(1 / 3).setDepth(12);
    }
    this.makeDarkness();
    // 画面が揺れたとき、エリアの外が見えないようにふちどる
    const rim = this.add.graphics().setDepth(5).fillStyle(THEMES[area.theme()].deep);
    rim.fillRect(-60, -60, 60, this.worldH + 120).fillRect(this.worldW, -60, 60, this.worldH + 120).fillRect(-60, this.worldH, this.worldW + 120, 60);
    this.physics.world.setBounds(0, -400, this.worldW, this.worldH + 1000);

    this.makeSigns();
    this.bells = area.bells.map((b) => {
      const p = toPx(b);
      const bell = new Bell(this, p.x, p.y, false, b.id);
      bell.rung = has(`bell:${b.id}`);
      return bell;
    });
    this.gates = area.gates.map((d) => new Gate(this, d.id, d.x, d.top, d.bottom, !!d.fog, has(d.fog ? d.id.slice(4) : d.id)));
    this.chimes = area.chimes.map((c) => { const p = toPx(c); return new Chime(this, p.x, p.y, c.gate, !c.gate.startsWith('tide:') && has(c.gate)); });
    this.items = area.items.map((it) => { const p = toPx(it); return new Item(this, it.id, p.x, p.y, has(it.id)); });
    this.mushrooms = area.mushrooms.map((m) => { const p = toPx(m); return new Mushroom(this, p.x, p.y); });
    if (area.boss && !has(area.boss.flag)) this.gates.push(new Gate(this, 'arena', 0, 12, 15, false, true));
    if (area.id === 'arena' && !has('boss')) {
      this.chimes = ARENA_BELLS.map((c) => { const p = toPx(c); return new Chime(this, p.x, p.y, 'arena', true); });
    }

    this.makeParticles();
    this.ambience = new Ambience(this, this.grid, theme);
    const peaceful = area.id === 'village' && has('olga');
    this.enemies = peaceful || (area.boss && has(area.boss.flag)) ? [] : area.enemies.map((e) => {
      const foe = this.makeEnemy(e.kind, toPx(e));
      if (e.elite) foe.strengthen();
      return foe;
    });
    if (this.boss instanceof Choir) this.enemies.push(...this.boss.singers);
    this.player = new Player(this, this.spawn.x, this.spawn.y);
    this.safe = { x: this.spawn.x, y: this.spawn.y };
    const walkers = this.enemies.filter((e) => !e.flies).map((e) => e.box);
    const walls = this.gates.map((g) => g.box);
    this.physics.add.collider([this.player.box, ...walkers], tiles);
    this.physics.add.collider([this.player.box, ...walkers], walls);
    this.player.onLand = (v) => {
      sound.land();
      this.dust.explode(v > 500 ? 9 : 5, this.player.x, this.player.feet - 2);
    };
    this.player.onJump = () => this.dust.explode(4, this.player.x, this.player.feet - 2);
    this.player.onCast = () => this.fireEcho();
    this.player.onQuake = () => this.shockwave();
    this.player.onSilence = () => this.silence();
    this.player.onStroke = () => this.bubbles.explode(5, this.player.x, this.player.feet - 6);
    this.player.onChain = () => this.throwChain();
    this.player.onAirJump = () => { this.dust.explode(6, this.player.x, this.player.feet); this.ripple(this.player.x, this.player.feet, 30, 260); };
    this.player.onGrab = () => { if (this.boss instanceof Sylphe) this.boss.grab(); };
    if (this.spawn.x > this.worldW / 2) this.player.facing = -1;

    this.fx = this.add.graphics().setDepth(42);
    this.front = this.add.graphics().setDepth(31);
    this.nono = this.add.graphics().setDepth(43);
    this.fairy = new Rig(this, 'nono', { body: { box: [-15, -15, 15, 15], draw: spirit }, near: { box: [-16, -12, 3, 4], draw: wing } }, [['far', 'near'], 'near', 'body'], 5);
    this.fairy.root.setDepth(43);
    this.fairyLight = lightImage(this, 0, 0, 46, 0xffcf66, 0.6, 42);
    this.altar = undefined;
    this.shadows = this.add.graphics().setDepth(13);
    this.dropFaces = [];
    icons(this);
    this.nonoAt = { x: this.spawn.x - 30, y: this.spawn.y - 60 };
    this.refreshPeople();
    this.playMusic();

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
    if (kind === 'skeleton') return new Skeleton(this, this.grid, at);
    if (kind === 'bug') {
      const bug = new Bug(this, this.grid, at);
      bug.onBlast = (x, y) => this.blast(x, y);
      return bug;
    }
    if (kind === 'golem') {
      const golem = new Golem(this, this.grid, at);
      golem.onWave = (x, dir) => {
        this.waves.push({ x: x + dir * 30, y: golem.feet, dir, left: 230 });
        this.shake(120, 0.004);
      };
      return golem;
    }
    if (kind === 'soldier') return new Soldier(this, this.grid, at);
    if (kind === 'knight') return new Knight(this, this.grid, at);
    if (kind === 'mirror') return new Mirror(this, this.grid, at);
    if (kind === 'serpent') return new Serpent(this, this.grid, at, this.pools.find((q) => q.spans(at.x))!);
    if (kind === 'sprite') return new Sprite(this, this.grid, at);
    if (kind === 'harpy' || kind === 'archer') {
      const foe = kind === 'harpy' ? new Harpy(this, this.grid, at) : new Archer(this, this.grid, at);
      foe.onShot = (s) => this.shots.push(s);
      return foe;
    }
    const boss: Boss = kind === 'stag' ? new Stag(this, this.grid, at) : kind === 'forge' ? new Forge(this, this.grid, at)
      : kind === 'choir' ? new Choir(this, this.grid, at) : kind === 'olga' ? new Olga(this, this.grid, at)
      : kind === 'greatbell' ? new GreatBell(this, this.grid, at) : new Sylphe(this, this.grid, at);
    boss.onShot = (s) => this.shots.push(s);
    boss.onSlam = (strong) => {
      sound.slam();
      this.shake(strong ? 320 : 200, strong ? 0.009 : 0.006);
      this.dust.explode(18, boss.x, at.y - 3);
    };
    boss.onWave = (x, dir) => this.waves.push(kind === 'sylphe' || kind === 'choir'
      ? { x: x + dir * 40, y: at.y, dir, left: this.worldW, wind: true }
      : { x: x + dir * 40, y: kind === 'stag' || kind === 'forge' ? boss.feet : at.y, dir, left: kind === 'stag' ? 460 : kind === 'forge' ? 300 : kind === 'olga' ? 400 : 440, speed: kind === 'stag' ? 240 : kind === 'forge' ? 270 : 310 });
    boss.onRain = (xs) => {
      this.shake(500, 0.004);
      xs.forEach((x) => this.rocks.push(new Rock(this, x, 2 * TILE, true)));
    };
    boss.onPhase = (phase) => {
      if (phase === 'open') {
        sound.gate();
        this.ripple(boss.x, boss.y, 200);
        this.shake(300, 0.006);
        this.hud.toast('胸の扉が開いた!');
        return;
      }
      if (phase === 'close') {
        // 蒸気で押し戻す。閉じた体に触れたまま傷つかないように
        this.mist.explode(16, boss.x, boss.y + 30);
        const dx = this.player.x - boss.x;
        if (Math.abs(dx) < 150) {
          this.player.shove(dx < 0 ? -1 : 1);
          this.player.invulnerable = Math.max(this.player.invulnerable, 500);
        }
        return;
      }
      if (phase === 'held') {
        sound.hit(2);
        this.shake(160, 0.004);
        this.hud.toast('しがみついた! 今のうちに斬れ!');
        return;
      }
      if (phase === 'shake') {
        const p = this.player;
        if (p.cling) { p.letGo(p.x < this.worldW / 2 ? 190 : -190, -260); p.invulnerable = Math.max(p.invulnerable, 900); }
        this.mist.explode(14, boss.x, boss.y);
        return;
      }
      if (phase === 'storm') {
        sound.gust();
        this.winds.push(new Wind({ x0: 1, x1: 34, y0: 0, y1: 15, x: 115, gust: true, sway: true }));
        this.hud.say(story.BOSS3_STORM);
        return;
      }
      if (phase === 'charge') {
        const hint = kind === 'choir' ? 'hint:hush' : `hint:hush:${kind}`;
        if (!has(hint)) { setFlag(hint); this.hud.toast(kind === 'choir' ? '合唱が来る! 「静寂」で止めろ!' : '大技が来る! 「静寂」で止めろ!'); }
        return;
      }
      if (phase === 'sea') {
        if (!has('hint:sea')) { setFlag('hint:sea'); this.hud.toast('床に霧が広がる! 足場か輪へ!'); }
        return;
      }
      if (phase === 'yank') { this.shake(180, 0.005); this.hud.toast('引き下ろした! 今だ!'); return; }
      if (phase === 'olga') { this.hud.say(story.BOSS5_RAGE); return; }
      if (phase === 'bell') { sound.bell(98, 4, 0.7); this.shake(500, 0.006); this.mist.explode(40, boss.x, boss.y); this.hud.say(story.BOSS6_RAGE); return; }
      if (phase === 'fake') { this.hud.toast('まぼろしだ!'); return; }
      if (phase === 'found') { this.shake(180, 0.004); this.hud.toast('本物を見つけた!'); return; }
      if (phase === 'grief') { sound.choir(); this.hud.say(story.BOSS4_RAGE); return; }
      sound.roar();
      if (phase === 'rage') { this.hud.say(story.BOSS2_RAGE); return; }
      this.mist.explode(40, boss.x, boss.y);
      this.chimes.forEach((c) => c.reset());
      if (phase === 'fog-first') this.hud.say(story.BOSS_FOG);
    };
    this.boss = boss;
    return boss;
  }

  private refreshPeople() {
    this.setPeople(story.npcsIn(this.area.id));
  }
  private setPeople(list: story.Npc[]) {
    this.people.forEach((p) => p.g.destroy());
    this.people = list.map((npc) => {
      const p = toPx(npc);
      return { npc, ...p, g: new Figure(this, npc.look, p.x, p.y, 17) };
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
      if (pressed.has('swap') && has('quake')) {
        const known = SPELL_ORDER.filter((s) => s === 'echo' || has(s));
        state.spell = known[(known.indexOf(state.spell) + 1) % known.length];
        sound.select();
      }
      this.checkInteract(pressed.has('interact'));
      if (this.hud.busy || this.leaving) return;
      p.crowded = this.enemies.some((e) => {
        const gap = (e.x - p.x) * p.facing;
        return e.alive && gap > -10 && gap < e.body.width / 2 + 22 && Math.abs(e.feet - p.feet) < 60;
      });
      p.wind = this.windAt(p.x, p.feet - 20);
      const wet = this.pools.find((q) => q.holds(p.x, p.feet - 14));
      if (wet && p.water === undefined && p.body.velocity.y > 200) { sound.splash(); this.bubbles.explode(12, p.x, p.feet); }
      p.water = wet?.surface;
      const { boss } = this;
      if (boss instanceof Sylphe) {
        if (p.hook?.boss) { p.hook.x = boss.perch.x; p.hook.y = boss.perch.feet - 26; }
        if (p.cling && boss.alive) p.body.reset(boss.perch.x, boss.perch.feet - PLAYER.height / 2);
      }
      this.aimed = has('chain') && !p.cling && !p.ride ? this.findCatch() : undefined;
      p.update(dt, this.controls, pressed);
    }
    this.enemies.forEach((e) => {
      if (this.silent > 0 && !e.isBoss) e.still(dt);
      else e.update(dt, { x: p.x, feet: p.feet, dead: p.dead || this.leaving });
    });
    this.strike();
    if (p.ride) this.rideCart();
    this.pools.forEach((q) => q.update(dt));
    this.chimes.forEach((c) => { if (c.gate.startsWith('tide:') && c.rung && !this.pools.some((q) => q.moving)) c.reset(); });
    if (this.silent > 0) this.holdStill(dt);
    else {
      this.moveRocks(dt);
      this.moveCrumbles(dt);
      this.movePhantoms(dt);
      this.moveShots(dt);
      this.winds.forEach((w) => w.update(dt));
    }
    if (this.link && (this.link.time -= dt) <= 0) this.link = undefined;
    this.moveEchoes(dt);
    if (this.silent <= 0) this.moveWaves(dt);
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
    this.hud.showBoss(this.boss?.alive && this.boss.awake ? { name: this.area.boss!.title, ratio: this.boss.ratio } : undefined);

    p.draw();
    this.enemies.forEach((e) => e.draw());
    this.drawEffects();
    this.moveCamera(dt);
  }

  // --- 物語と移動 ---

  /** 同じボスに続けて負けた人を、ノノが一度だけ助ける */
  private kindle() {
    if ((state.losses[this.area.boss!.flag] ?? 0) < RESCUE.losses) return;
    this.light = true;
    this.hud.toast('ノノの灯がともった(倒れても、一度だけ立ち上がれる)');
  }

  private playMusic() {
    const { id, boss } = this.area;
    if (boss && this.boss?.alive) {
      if (this.boss.awake) music.play(id === 'arena6' ? 'last' : 'boss', 5);
      else music.play('tower', 1);
      return;
    }
    if (id === 'epilogue') { music.play('ending', 4); return; }
    if (id === 'village') { music.play('village', has('ch1') ? 4 : has('sword') ? 2 : 1); return; }
    const region = id.startsWith('arena') ? ['forest', 'forest', 'mine', 'cliff', 'city', 'tower', 'tower'][Number(id.slice(5)) || 1] : id.replace(/\d/, '');
    const bells = Object.values(AREAS).filter((a) => a.id.startsWith(region)).flatMap((a) => a.bells);
    const rung = bells.filter((b) => has(`bell:${b.id}`)).length;
    // 小鐘を鳴らすほど、楽器が増えていく
    music.play(region as Mood, 2 + Math.ceil((3 * rung) / bells.length));
  }

  private arrive() {
    if (this.area.id === 'epilogue') { this.epilogue(); return; }
    if (this.area.id === 'village' && !has('intro')) {
      this.hud.say(story.INTRO, () => { setFlag('intro'); this.hud.banner(this.area.name); });
      return;
    }
    this.hud.banner(this.area.name);
    if (this.area.id === 'village' && has('boss') && !has('return')) this.hud.say(story.RETURN, () => setFlag('return'));
    if (this.area.id === 'village' && has('boss2') && !has('ch2')) {
      this.hud.say(story.RETURN2, () => { this.progress('ch2'); this.chapterEnd('第2章 完', 8); });
    }
    if (this.area.id === 'village' && has('boss3') && !has('ch3')) {
      this.hud.say(story.RETURN3, () => { this.progress('ch3'); this.chapterEnd('第3章 完', 12); });
    }
    if (this.area.id === 'village' && has('boss4') && !has('ch4')) {
      this.hud.say(story.RETURN4, () => { this.progress('ch4'); this.chapterEnd('第4章 完', 16); });
    }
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
    if (this.boss?.alive && !this.boss.awake && col > this.area.boss!.wakeAt) {
      this.gates.find((g) => g.id === 'arena')?.set(false);
      sound.gate();
      const begin = () => { setFlag(`intro:${this.area.id}`); sound.roar(); this.shake(500, 0.004); this.boss?.wake(); this.playMusic(); this.kindle(); };
      if (has(`intro:${this.area.id}`)) begin();
      else this.hud.say(this.area.boss!.intro, begin);
      return;
    }
    if (!p.onGround) return;
    const hit = this.area.triggers.find((t) => col >= t.from && col <= t.to + 1 && p.feet >= (t.minRow ?? 0) * TILE && p.feet <= (t.maxRow ?? 999) * TILE + 1 && !has(t.flag) && (t.when?.() ?? true));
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
    if (p.ride) { this.hud.prompt(); return; }
    const bell = this.bells.find((b) => b.rung && near(b.x, b.y, 34));
    const door = this.area.doors.find((d) => d.when() && near(toPx(d).x, toPx(d).y, 36));
    const cart = this.carts.find((c) => near(c.x, c.y, 44));
    const note = this.area.notes.find((n) => near(toPx(n).x, toPx(n).y, 40));
    const forge = this.area.id === 'village' && near(12.5 * TILE, 15 * TILE, 62);
    if (person) {
      text = '話す';
      act = () => { p.facing = person.x > p.x ? 1 : -1; this.talkTo(person.npc); };
    } else if (forge) {
      text = has('sword') ? '炉で鍛えなおす' : '剣を調べる';
      act = () => (has('sword') ? this.openForge() : this.takeSword());
    } else if (door) {
      text = door.label;
      act = () => { sound.gate(); this.go({ area: door.to, ...toPx(door.at) }, 450); };
    } else if (cart) {
      text = 'トロッコに乗る';
      act = () => this.board(cart);
    } else if (note) {
      text = note.label;
      act = () => this.hud.say(note.lines);
    } else if (bell) {
      text = 'ほかの鐘へ移動';
      act = () => this.openWarp();
    }
    this.hud.prompt(text);
    if (pressed && act) act();
  }

  private talkTo(npc: story.Npc) {
    const lines = npc.lines();
    this.hud.say(lines, () => {
      if (!npc.shop) return;
      if (has('voice:f2a')) setFlag('mire:voice');
      this.openShop();
    });
  }

  private openShop() {
    const charm = { id: 'charm', name: '鈴のお守り', note: `倒れたとき、一度だけその場で立ち上がれる(持てるのは${RESCUE.max}つまで)`, price: RESCUE.price };
    const goods = [
      ...WEAPONS.filter((w) => w.price).map((w) => ({ ...w, buy: () => { state.weapon = w.id; } })),
      ...ARMORS.filter((a) => a.price && (!a.need || has(a.need))).map((a) => ({ ...a, buy: () => { state.armor = a.id; } })),
    ].filter((g) => !has(`own:${g.id}`));
    this.hud.choose({
      title: 'ミレの店', body: goods.length || state.charms < RESCUE.max ? `持っているお金 ${state.gold}` : 'ミレ「ぜんぶ買ってくれたね。ありがとう!」',
      options: [
        ...goods.map((g) => ({
          label: `${g.name}  ${g.price}`, note: g.note,
          act: () => {
            if (state.gold < g.price!) { sound.empty(); this.hud.say(['ミレ:お金が足りないみたいだね。魔物を倒すと、よく落とすよ。'], () => this.openShop()); return; }
            state.gold -= g.price!;
            g.buy();
            setFlag(`own:${g.id}`);
            sound.treasure();
            this.hud.say([`「${g.name}」を買って、身につけた。\n装備はメニューで替えられる。`], () => this.openShop());
          },
        })),
        ...(state.charms < RESCUE.max ? [{
          label: `${charm.name}  ${charm.price}`, note: charm.note,
          act: () => {
            if (state.gold < charm.price) { sound.empty(); this.hud.say(['ミレ:お金が足りないみたいだね。魔物を倒すと、よく落とすよ。'], () => this.openShop()); return; }
            state.gold -= charm.price;
            state.charms++;
            save();
            sound.treasure();
            this.hud.say([`「${charm.name}」を買った。今は${state.charms}つ持っている。\n倒れそうなとき、ひとりでに鳴って助けてくれる。`], () => this.openShop());
          },
        }] : []),
        { label: 'やめる', act: () => {} },
      ],
      cancel: () => {},
    });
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
    const jump = (s: (typeof others)[number]) => ({ label: s.name, act: () => { sound.chime(); this.go({ area: s.area, x: s.x, y: s.y }, 450); } });
    const pick = (list: typeof others, back?: () => void) => this.hud.choose({
      title: 'どの鐘へ移動する?',
      options: [...list.map(jump), { label: back ? 'もどる' : 'やめる', act: back ?? (() => {}) }],
      cancel: back ?? (() => {}),
    });
    if (others.length <= 7) { pick(others); return; }
    // 一覧が画面に収まらないので、先に地域を選ぶ
    const regions = REGIONS.map((r) => ({ ...r, list: others.filter((s) => s.area.startsWith(r.prefix)) })).filter((r) => r.list.length);
    const choose = () => this.hud.choose({
      title: 'どこへ移動する?',
      options: [
        ...regions.map((r) => (r.list.length === 1 ? jump(r.list[0]) : { label: r.name, note: `小鐘 ${r.list.length}つ`, act: () => pick(r.list, choose) })),
        { label: 'やめる', act: () => {} },
      ],
      cancel: () => {},
    });
    choose();
  }

  private offerLevelUp() {
    const p = this.player;
    if (this.hud.busy || p.dead || !p.onGround || freePoints() <= 0 || (this.boss && this.boss.awake)) return;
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
    if (step === 2 && !attack.air && weaponOf(state.weapon).wave && !hit.has(this)) {
      hit.add(this);
      const dir = this.player.facing;
      this.echoes.push({ x: this.player.x + dir * 40, y: this.player.feet - 26, vx: dir * 620, vy: 0, left: 250, blade: true });
    }
    // 羽や矢は剣で払える
    this.shots = this.shots.filter((s) => {
      if (!area.contains(s.x, s.y)) return true;
      this.sparks.explode(5, s.x, s.y);
      sound.clank();
      state.mp = Math.min(maxMp(), state.mp + 2);
      return false;
    });
    const air = attack.air ? weaponOf(state.weapon).air ?? 1 : 1;
    for (const e of this.enemies) {
      if (!e.alive || hit.has(e) || !this.touching(area, e)) continue;
      hit.add(e);
      state.mp = Math.min(maxMp(), state.mp + PLAYER.mpPerHit);
      this.hurtEnemy(e, { kind: 'sword', damage: swing.damage * swordPower() * air, knockX: swing.knockX, knockY: swing.knockY, dir: this.player.facing }, step);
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

  private hurtEnemy(e: Enemy, blow: Blow, step: number) {
    const dealt = e.hit(blow);
    if (dealt <= 1) sound.clank();
    else sound.hit(step);
    this.sparks.explode(step === 2 ? 18 : 9, e.isBoss ? (e.x + this.player.x) / 2 : e.x, e.y - 4);
    this.popText(e.x, e.body.y - 22, dealt ? String(dealt) : e.guardText, step === 2 && dealt > 1);
    if (e.alive) return;
    state.defeated++;
    this.mist.explode(e.isBoss ? 60 : 16, e.x, e.y);
    if (e.isBoss) { this.finishBoss(e); return; }
    sound.burst();
    const xp = Math.round(e.xp * e.bonus);
    this.popText(e.x, e.y - 52, `経験 +${xp}`, false, '#a8e6dd');
    gainXp(xp);
    if (state.hp < maxHp() && Math.random() < (state.hp <= 2 ? 0.7 : 0.35)) this.drops.push({ x: e.x, y: e.y, vy: -240, life: 9000 });
    this.spill(e.x, e.y, e.gold);
  }

  private finishBoss(e: Enemy) {
    sound.slam();
    sound.bell(196, 5, 0.7);
    this.waves = [];
    this.echoes = [];
    this.shots = [];
    if (this.player.cling) this.player.letGo(0, -120);
    this.freeze(420);
    this.shake(700, 0.008);
    this.leaving = true;
    this.player.body.setVelocityX(0);
    gainXp(e.xp);
    refill();
    const { flag, end, next, gold } = this.area.boss!;
    state.respawn = next ? { area: next.area, ...toPx(next.at) } : { area: 'village', x: 38.5 * TILE, y: 15 * TILE };
    state.gold += gold;
    delete state.losses[flag];
    music.play(this.area.id === 'arena6' ? 'ending' : 'village', 1);
    this.rocks.forEach((r) => r.remove());
    if (flag === 'boss6') { save(); this.time.delayedCall(1800, () => this.farewell()); return; }
    setFlag(flag);
    this.time.delayedCall(1500, () => {
      sound.treasure();
      this.refreshPeople();
      // 駆けつけた人は、画面に入る場所に立たせる
      this.people.forEach((k, i) => {
        k.x = Phaser.Math.Clamp(this.player.x + (i ? -130 : 170), 2 * TILE, this.worldW - 2 * TILE);
        this.mist.explode(12, k.x, k.y - 24);
      });
      this.hud.say(end, () => {
        if (flag === 'boss5') setFlag('met:bell');
        this.leaving = false; this.go(state.respawn, 900); });
    });
  }

  // --- 結末 ---

  /** 大鐘を砕いたあと。集めた遺声の数で、結末が分かれる */
  private farewell() {
    const echo = voices() >= VOICE_TOTAL;
    this.setPeople(story.TOP_PEOPLE);
    this.people.forEach((k, i) => {
      k.x = Phaser.Math.Clamp(this.player.x + (i ? -130 : 170), 2 * TILE, this.worldW - 2 * TILE);
    });
    this.registry.set('ending', echo ? 'echo' : 'quiet');
    const leave = () => {
      setFlag(echo ? 'end:echo' : 'end:quiet');
      this.leaving = false;
      this.go({ area: 'epilogue', ...toPx({ x: 39, row: 15 }) }, 1600);
    };
    this.hud.say(story.BOSS6_END, () => {
      if (!echo) { this.hud.say(story.QUIET_END, leave); return; }
      this.hud.say(story.ECHO_END.slice(0, 5), () => {
        sound.bell(196, 6, 0.8);
        this.ripple(this.player.x, this.player.feet - 40, 900, 2200);
        this.release(this.player.x, this.player.feet - 40, 100);
        this.time.delayedCall(2600, () => this.hud.say(story.ECHO_END.slice(5), leave));
      });
    });
  }

  /** 解き放たれた声の光が、空へ昇っていく */
  private release(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      const dot = this.add.circle(x + (Math.random() - 0.5) * 60, y, 3 + Math.random() * 3, i % 3 ? 0xffd872 : 0xfff3cf).setDepth(44).setAlpha(0);
      this.tweens.add({ targets: dot, alpha: { from: 0.95, to: 0 }, delay: i * 26, duration: 3600, ease: 'Quad.in', onComplete: () => dot.destroy() });
      this.tweens.add({ targets: dot, x: x + (Math.random() - 0.5) * 1100, y: y - 260 - Math.random() * 320, delay: i * 26, duration: 3600, ease: 'Sine.out' });
    }
  }

  private epilogue() {
    const echo = this.registry.get('ending') === 'echo';
    this.leaving = true;
    this.setPeople(story.morningPeople(echo));
    const curtain = () => this.hud.choose({
      title: echo ? '結末「残響」' : '結末「静かな朝」',
      body: `時間 ${playTime()}  Lv ${state.level}  倒した敵 ${state.defeated}\n遺声 ${voices()} / ${VOICE_TOTAL}\n\n${echo ? '100人の声は、国じゅうに届いた。\n最後まで遊んでくれて、ありがとう。' : '遺声を16個すべて集めて大鐘に挑むと、\nもうひとつの結末に届きます。'}`,
      options: [
        { label: '決戦の前に戻る', note: '大鐘と戦う前の村から、旅を続けます', act: () => { this.leaving = false; this.go({ ...state.respawn }, 900); } },
        { label: 'タイトルへ', act: () => this.hud.toTitle() },
      ],
    });
    this.time.delayedCall(1600, () => this.hud.say(echo ? story.EPILOGUE_ECHO : story.EPILOGUE_QUIET, () => {
      const bell = this.bells[0];
      bell?.ring();
      sound.bell(196, 6, 0.7);
      if (bell) this.ripple(bell.x, bell.y - 56, 620, 2200);
      if (echo) {
        const nona = this.people.find((k) => k.npc.name === 'ノーナ');
        if (nona) {
          this.release(nona.x, nona.y - 30, 40);
          this.people = this.people.filter((k) => k !== nona);
          nona.g.destroy();
        }
      }
      this.time.delayedCall(3800, curtain);
    }));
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
      if (!this.clearLine(from, { x, y })) return;
      best = { x, y };
      score = d * weight;
    };
    this.chimes.filter((c) => !c.rung).forEach((c) => consider(c.x, c.y, 0.4, ECHO.aimBell));
    this.enemies.filter((e) => e.alive).forEach((e) => consider(e.x, e.y, 1, ECHO.aim));
    const a = best ? Math.atan2(best.y - from.y, best.x - from.x) : p.facing > 0 ? 0 : Math.PI;
    this.echoes.push({ ...from, vx: Math.cos(a) * ECHO.speed, vy: Math.sin(a) * ECHO.speed, left: ECHO.range });
    sound.cast();
  }

  private clearLine(a: { x: number; y: number }, b: { x: number; y: number }) {
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    for (let s = 12; s < d - 14; s += 8) if (this.wallAt(a.x + ((b.x - a.x) * s) / d, a.y + ((b.y - a.y) * s) / d)) return false;
    return true;
  }

  // --- 共鳴鎖と風 ---

  /** 鎖が届く相手を選ぶ。輪を優先し、向いている側を先に見る */
  private findCatch(): Catch | undefined {
    const p = this.player, from = { x: p.x, y: p.feet - 28 };
    let best: Catch | undefined;
    let score = Infinity;
    const consider = (c: Catch, weight: number, behind: number) => {
      const dx = (c.x - from.x) * p.facing, d = Math.hypot(dx, c.y - from.y);
      if (d > CHAIN.range || d < 44 || (dx < -24 && !behind)) return;
      const cost = d * weight * (dx < -24 ? behind : 1);
      if (cost < score && this.clearLine(from, c)) { best = c; score = cost; }
    };
    const { boss } = this;
    if (boss instanceof Sylphe && boss.open) consider({ x: boss.perch.x, y: boss.perch.feet - 26, foe: boss }, 0.4, 1);
    if (boss?.catchable) consider({ x: boss.x, y: boss.y, foe: boss }, 0.4, 1);
    this.rings.forEach((r) => consider({ ...r, ring: true }, 0.55, 2.2));
    this.enemies.filter((e) => e.alive && !e.isBoss).forEach((e) => consider({ x: e.x, y: e.y, foe: e }, 1, 0));
    return best;
  }

  private throwChain() {
    const p = this.player, c = this.findCatch();
    if (!c) {
      this.link = { x: p.x + p.facing * 90, y: p.feet - 60, time: 110 };
      sound.empty();
      return;
    }
    sound.chain();
    if (c.ring || (c.foe === this.boss && this.boss instanceof Sylphe)) {
      p.startHook(c.x, c.y, !c.ring);
      return;
    }
    if (c.foe === this.boss && this.boss?.catchable) {
      this.link = { x: c.x, y: c.y, time: 260 };
      this.boss.yank();
      return;
    }
    const e = c.foe!, dx = p.x - e.x, dy = p.feet - 24 - e.y;
    this.link = { x: e.x, y: e.y, time: 170 };
    this.hurtEnemy(e, {
      kind: 'chain', damage: CHAIN.damage * magicPower(), knockX: Math.min(620, Math.max(0, Math.abs(dx) - 34) * 3.4),
      knockY: Phaser.Math.Clamp(dy * 3, -300, 420), dir: Math.sign(dx) || 1,
    }, 0);
    this.freeze(50);
  }

  private windAt(x: number, y: number) {
    const wind = { x: 0, y: 0 };
    for (const w of this.winds) {
      const v = w.at(x, y);
      if (v) { wind.x += v.x; wind.y += v.y; }
    }
    if (this.silent > 0) return { x: 0, y: wind.y };
    for (const e of this.enemies) if (e instanceof Sprite) wind.x += e.breeze(x, y);
    return wind;
  }

  /** 通り抜けられる足場を、出したり消したりする */
  private setLedge(c: { x0: number; x1: number; row: number }, on: boolean) {
    for (let x = c.x0; x <= c.x1; x++) {
      this.grid.cells[c.row][x] = on ? LEDGE : EMPTY;
      const tile = this.tiles.getTileAt(x, c.row);
      if (on) tile?.setCollision(false, false, true, false);
      else tile?.setCollision(false);
    }
  }

  private movePhantoms(dt: number) {
    this.vents.forEach((v) => v.update(dt));
    for (const f of this.phantoms) if (f.update(dt)) this.setLedge(f.def, f.solid);
  }

  // --- 静寂 ---

  private silence() {
    const p = this.player;
    sound.hush();
    this.ripple(p.x, p.feet - 24, 620, 700);
    this.silent = SILENCE.ms;
    this.enemies.filter((e) => e.alive && !e.isBoss).forEach((e) => { e.body.moves = false; });
    if (!this.boss?.awake) return;
    if (this.boss.hush()) {
      // 合唱が止まれば、飛んでいる音も消える
      this.shots = [];
      this.waves = [];
      this.freeze(120);
      this.hud.toast(this.boss.hushText);
    } else if (this.boss instanceof Choir) this.hud.toast('まだ歌っていない。力をためたときに使おう');
  }

  private holdStill(dt: number) {
    if ((this.silent -= dt) > 0) return;
    this.silent = 0;
    this.enemies.filter((e) => e.alive && !e.isBoss).forEach((e) => { e.body.moves = true; });
  }

  private moveCrumbles(dt: number) {
    const p = this.player;
    for (const c of this.crumbles) {
      const change = c.update(dt, p.onGround && c.holds(p.x, p.feet));
      if (!change) continue;
      const mid = ((c.x0 + c.x1 + 1) / 2) * TILE, y = c.row * TILE;
      if (change === 'crack') { this.dust.explode(5, mid, y + 14); sound.rail(); continue; }
      const gone = change === 'break';
      this.setLedge(c, !gone);
      if (gone) { this.debris.explode(8, mid, y + 8); if (Math.abs(mid - p.x) < 500) sound.crumble(); }
    }
  }

  private moveShots(dt: number) {
    const p = this.player;
    this.shots = this.shots.filter((s) => {
      s.x += (s.vx * dt) / 1000;
      s.y += (s.vy * dt) / 1000;
      s.left -= dt;
      if (s.left <= 0 || this.wallAt(s.x, s.y)) return false;
      if (this.leaving || Math.abs(s.x - p.x) > 15 || s.y < p.feet - 42 || s.y > p.feet - 2 || p.invulnerable > 0) return true;
      if (p.damage(s.x - s.vx)) this.afterDamage();
      return false;
    });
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
      const chime = !b.blade && this.chimes.find((c) => !c.rung && Phaser.Geom.Intersects.RectangleToRectangle(area, c.area));
      if (chime) { this.ringChime(chime); return false; }
      const e = this.enemies.find((k) => k.alive && this.touching(area, k));
      if (e) {
        this.hurtEnemy(e, {
          kind: b.blade ? 'sword' : 'echo', damage: b.blade ? 12 * swordPower() : ECHO.damage * magicPower(),
          knockX: 190, knockY: -110, dir: Math.sign(b.vx) || 1,
        }, 1);
        this.ripple(b.x, b.y, 46);
        this.freeze(40);
        return false;
      }
      if (b.left > 0 && !this.wallAt(b.x, b.y)) return true;
      this.ripple(b.x, b.y, 34);
      return false;
    });
  }

  /** 震波。周囲の敵を打ち、ひびの入った岩を砕く */
  private shockwave() {
    const p = this.player;
    sound.slam();
    this.shake(260, 0.007);
    this.dust.explode(20, p.x, p.feet - 3);
    this.ripple(p.x, p.feet - 8, QUAKE.radius, 420);
    const area = new Phaser.Geom.Rectangle(p.x - QUAKE.radius, p.feet - QUAKE.height, QUAKE.radius * 2, QUAKE.height + 24);
    this.enemies.filter((e) => e.alive && this.touching(area, e)).forEach((e) => this.hurtEnemy(e, {
      kind: 'quake', damage: QUAKE.damage * magicPower(), knockX: 190, knockY: -260, dir: e.x > p.x ? 1 : -1,
    }, 2));
    this.freeze(60);
    this.cracks.filter((c) => Phaser.Geom.Intersects.RectangleToRectangle(
      new Phaser.Geom.Rectangle(p.x - QUAKE.radius * 0.7, p.feet - 145, QUAKE.radius * 1.4, 169),
      new Phaser.Geom.Rectangle(c.x0 * TILE, c.y0 * TILE, (c.x1 - c.x0 + 1) * TILE, (c.y1 - c.y0 + 1) * TILE),
    )).forEach((c) => this.shatter(c));
  }

  private shatter(c: Crack) {
    this.cracks = this.cracks.filter((k) => k !== c);
    c.g.destroy();
    for (let y = c.y0; y <= c.y1; y++) {
      for (let x = c.x0; x <= c.x1; x++) {
        this.grid.cells[y][x] = EMPTY;
        this.tiles.removeTileAt(x, y);
        this.dust.explode(3, (x + 0.5) * TILE, (y + 0.5) * TILE);
        this.debris.explode(4, (x + 0.5) * TILE, (y + 0.5) * TILE);
      }
    }
    sound.crumble();
    setFlag(c.id);
  }

  private blast(x: number, y: number) {
    sound.boom();
    this.shake(260, 0.009);
    this.freeze(50);
    this.sparks.explode(30, x, y);
    this.mist.explode(14, x, y);
    this.ripple(x, y, BUG.blast, 320);
    const area = new Phaser.Geom.Rectangle(x - BUG.blast, y - BUG.blast, BUG.blast * 2, BUG.blast * 2);
    this.enemies.filter((e) => e.alive && this.touching(area, e)).forEach((e) => this.hurtEnemy(e, {
      kind: 'blast', damage: 45, knockX: 260, knockY: -220, dir: e.x > x ? 1 : -1,
    }, 2));
    const p = this.player;
    if (!this.leaving && Math.hypot(p.x - x, p.feet - 22 - y) < BUG.blast && p.damage(x)) this.afterDamage();
  }

  private moveRocks(dt: number) {
    const p = this.player;
    this.rocks = this.rocks.filter((r) => {
      const falling = r.falling;
      const broke = r.update(dt, p.x, p.feet, (x, y) => { const t = this.grid.at(x, y); return t !== EMPTY && t !== THORN; });
      if (broke) {
        this.debris.explode(9, r.x, r.y);
        if (Math.abs(r.x - p.x) < 520) sound.crumble();
      } else if (falling && !this.leaving && Math.abs(r.x - p.x) < 25 && r.y > p.feet - 58 && r.y < p.feet + 8 && p.damage(r.x)) this.afterDamage();
      return !r.done;
    });
  }

  // --- トロッコ ---

  private board(c: Cart) {
    const p = this.player;
    p.warp(c.x, c.y);
    this.safe = { x: c.x, y: c.y };
    p.ride = { dir: c.dir, end: c.end };
    p.facing = c.dir;
    sound.gate();
  }

  private rideCart() {
    const p = this.player;
    const { dir, end } = p.ride!;
    if (p.onGround && this.clock % 210 < 17) sound.rail();
    if ((end - p.x) * dir <= 0) {
      p.ride = undefined;
      p.body.setVelocity(dir * 120, -300);
      this.dust.explode(8, p.x, p.feet - 3);
      return;
    }
    // 段差にぶつかったら、乗り場からやり直し
    if (dir > 0 ? p.body.blocked.right : p.body.blocked.left) this.crash();
  }

  private spill(x: number, y: number, gold: number) {
    for (let left = gold; left > 0;) {
      const coin = left >= 5 ? 5 : left;
      left -= coin;
      this.drops.push({ x, y, vy: -180 - Math.random() * 160, vx: (Math.random() - 0.5) * 220, life: 12000, coin });
    }
  }

  private moveWaves(dt: number) {
    const p = this.player;
    this.waves = this.waves.filter((w) => {
      w.x += (w.dir * (w.speed ?? 330) * dt) / 1000;
      w.left -= ((w.speed ?? 330) * dt) / 1000;
      if (Math.abs(w.x - p.x) < 24 && p.feet > w.y - (w.wind ? 58 : 24) && p.feet < w.y + 30 && !this.leaving && p.damage(w.x)) this.afterDamage();
      return w.left > 0 && w.x > TILE && w.x < this.worldW - TILE && !this.wallAt(w.x, w.y - 8) && this.grid.at(w.x, w.y + 8) !== EMPTY;
    });
  }

  private moveDrops(dt: number) {
    const p = this.player;
    this.drops = this.drops.filter((d) => {
      if (d.coin) {
        const dx = p.x - d.x, dy = p.feet - 24 - d.y, far = Math.hypot(dx, dy);
        if (far < 26) {
          state.gold += d.coin;
          sound.coin();
          return false;
        }
        // 少し跳ねたあと、近くにいれば吸い寄せられる
        if (d.life < 11500 && far < 150) {
          d.x += (dx / far) * dt * 0.5;
          d.y += (dy / far) * dt * 0.5;
          d.life -= dt;
          return true;
        }
        const nx = d.x + ((d.vx ?? 0) * dt) / 1000;
        if (!this.wallAt(nx, d.y)) d.x = nx;
      }
      d.vy = Math.min(300, d.vy + (700 * dt) / 1000);
      const ny = d.y + (d.vy * dt) / 1000;
      const floor = this.grid.at(d.x, ny + 12);
      if (d.vy > 0 && floor !== EMPTY && floor !== THORN) { d.vy = 0; d.vx = 0; }
      else d.y = ny;
      d.life -= dt;
      if (!d.coin && Math.abs(d.x - p.x) < 28 && Math.abs(d.y - (p.feet - 22)) < 40) {
        state.hp = Math.min(maxHp(), state.hp + 1);
        sound.pickup();
        return false;
      }
      return d.life > 0;
    });
  }

  private ringChime(c: Chime) {
    const tide = c.gate.startsWith('tide:');
    if (!tide && this.pools.some((q) => q.holds(c.x, c.y - 6))) {
      if (this.clock - this.dullAt > 1500) { this.dullAt = this.clock; sound.slam(); this.hud.toast('水の中の鐘は、響かない'); }
      return;
    }
    if (tide) {
      c.ring();
      sound.chime();
      sound.gate();
      this.ripple(c.x, c.y, 260, 900);
      this.shake(500, 0.003);
      const id = c.gate.slice(5);
      flipFlag(c.gate);
      let full = false;
      this.pools.filter((q) => q.def.id === id).forEach((q) => { full = q.flip(); });
      this.hud.toast(full ? '水位が上がっていく' : '水が引いていく');
      return;
    }
    c.ring();
    sound.chime();
    this.ripple(c.x, c.y, 130);
    this.sparks.explode(14, c.x, c.y);
    if (c.gate === 'arena') {
      if (this.boss instanceof Stag && this.boss.clearFog()) {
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
    this.playMusic();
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
        this.chapterEnd('第1章 完', 4);
      });
    });
  }

  private chapterEnd(title: string, voiceMax: number) {
    this.hud.choose({
      title,
      body: `時間 ${playTime()}  Lv ${state.level}\n倒した敵 ${state.defeated}  遺声 ${voices()} / ${voiceMax}`,
      options: [
        { label: '村を歩く', note: has('ch4') ? '村の馬車で、王都の大鐘楼へ向かえます' : has('ch3') ? '二段ジャンプと鎖で、前の土地の宝にも届きます' : has('ch2') ? '震波で、森の奥のひびも割れます' : 'ミレの店が開きました。鉱山は村の西です', act: () => {} },
        { label: 'タイトルへ', act: () => this.hud.toTitle() },
      ],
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
    } else if (it.id === 'quake') {
      sound.treasure();
      state.mp = maxMp();
      state.spell = 'quake';
      this.hud.say(story.QUAKE_LINES);
    } else if (it.id === 'silence') {
      sound.hush();
      refill();
      state.spell = 'silence';
      this.hud.say(story.SILENCE_LINES);
    } else if (it.id === 'boots' || it.id === 'chain') {
      sound.treasure();
      refill();
      this.hud.say(it.id === 'boots' ? story.BOOTS_LINES : story.CHAIN_LINES);
    } else if (it.id.startsWith('gold:')) {
      sound.treasure();
      this.spill(it.x, it.y - 30, 100);
    } else if (it.id.startsWith('own:')) {
      sound.treasure();
      const w = weaponOf(it.id.slice(4));
      state.weapon = w.id;
      save();
      this.hud.say([`「${w.name}」を手に入れた!\n${w.note}。装備はメニューで替えられる。`]);
    } else if (it.id.startsWith('voice:')) {
      sound.bell(659, 3, 0.4);
      this.hud.say([...(story.VOICES[it.id] ?? []), `遺声を見つけた(${voices()}個目)`]);
    } else if (it.id.startsWith('heart:')) {
      sound.treasure();
      refill();
      this.hud.say(['「体力の器」を手に入れた!\n最大体力が1つ増えた。']);
    } else {
      sound.pickup();
      const xp = it.id === 'xp:m3' ? 80 : 30;
      gainXp(xp);
      this.popText(it.x, it.y - 48, `経験 +${xp}`, true, '#a8e6dd');
    }
  }

  private touchEnemies() {
    const p = this.player;
    if (p.invulnerable > 0 || p.dead) return;
    const me = new Phaser.Geom.Rectangle(p.body.x + 3, p.body.y + 4, p.body.width - 6, p.body.height - 6);
    const hits = Phaser.Geom.Intersects.RectangleToRectangle;
    const foe = this.enemies.find((e) => (this.silent <= 0 || e.isBoss) && ((e.harmful && hits(me, new Phaser.Geom.Rectangle(e.body.x + 4, e.body.y + e.headroom, e.body.width - 8, e.body.height - e.headroom)))
      || (e.alive && e.hazards().some((h) => hits(me, h)))));
    if (foe && p.damage(foe.x)) this.afterDamage();
  }

  private afterDamage() {
    sound.hurt();
    this.shake(180, 0.006);
    this.freeze(90);
    if (this.player.dead && !this.rescue()) this.fallen();
  }

  /** 倒れたとき、ノノの灯かお守りがあれば、その場で立ち上がる */
  private rescue() {
    if (this.light) this.light = false;
    else if (state.charms > 0) { state.charms--; this.hud.toast('鈴のお守りが、砕けて守ってくれた!'); }
    else return false;
    if (this.boss && !this.boss.alive) return true;
    state.hp = Math.min(maxHp(), RESCUE.hearts);
    save();
    this.player.invulnerable = RESCUE.invulnerableMs;
    sound.bell(880, 2.4, 0.5);
    this.ripple(this.player.x, this.player.feet - 24, 220);
    return true;
  }

  private fallen() {
    if (this.boss?.awake) {
      const { flag } = this.area.boss!;
      state.losses[flag] = (state.losses[flag] ?? 0) + 1;
    }
    refill();
    this.go(state.respawn, 700);
  }

  private checkFall() {
    const p = this.player;
    const thorn = [-7, 7].some((d) => this.grid.at(p.x + d, p.feet - 7) === THORN);
    const vent = this.silent <= 0 && this.vents.some((v) => v.active && Phaser.Geom.Rectangle.Overlaps(v.area, new Phaser.Geom.Rectangle(p.x - 8, p.feet - 38, 16, 34)));
    if (!thorn && !vent && p.feet < this.worldH + 80) return;
    this.crash();
  }

  /** 1ダメージを受けて、最後の安全な場所へ戻る */
  private crash() {
    const p = this.player;
    if (this.leaving) return;
    state.hp--;
    sound.hurt();
    if (p.dead && !this.rescue()) { this.fallen(); return; }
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
    if (!p.onGround || this.leaving || p.ride) return;
    if (this.vents.some((v) => p.x > v.area.x - 24 && p.x < v.area.right + 24 && p.feet > v.area.y && p.feet < v.area.bottom + 40)) return;
    const firm = [-TILE, 0, TILE].every((d) => this.grid.at(p.x + d, p.feet + 6) === SOLID && this.grid.at(p.x + d, p.feet - 7) !== THORN);
    if (firm) this.safe = { x: p.x, y: p.feet };
  }

  private touching(r: Phaser.Geom.Rectangle, e: Enemy) {
    return e.areas().some((a) => Phaser.Geom.Intersects.RectangleToRectangle(r, a));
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
    this.ambience.update(dt, this.cam.x, this.cam.y);
    this.bells.forEach((b) => b.draw(dt));
    this.gates.forEach((g) => g.draw(dt));
    this.chimes.forEach((c) => c.draw(dt));
    this.items.forEach((i) => i.draw(dt));
    this.mushrooms.forEach((m) => m.draw(dt));
    this.people.forEach((k) => k.g.draw(k.x, this.clock + k.x, this.player.x > k.x ? 1 : -1));
    this.drawNono(dt);
    this.drawShadows();
    this.rocks.forEach((r) => r.draw(this.clock, 16 * TILE));
    const g = this.front.clear();
    const { ride } = this.player;
    this.carts.filter((c) => !(ride && c.dir === ride.dir)).forEach((c) => drawCart(g, c.x, c.y, 0, false));
    if (ride) drawCart(g, this.player.x, this.player.feet, this.clock, true);
    this.crumbles.forEach((c) => c.draw(this.clock));
    const { aimed, player: p } = this;
    this.rings.forEach((r) => drawRing(g, r.x, r.y, this.clock, has('chain'), !!aimed?.ring && aimed.x === r.x && aimed.y === r.y));
    if (aimed?.foe && !(aimed.foe instanceof Sylphe)) g.lineStyle(2.5, 0xffd872, 0.55).strokeCircle(aimed.x, aimed.y, 25 + Math.sin(this.clock / 110) * 3);
    const end = p.hook ?? this.link;
    if (end) drawChain(g, p.x + p.facing * 10, p.feet - 30, end.x, end.y);
    if (this.winds.length) {
      const view = new Phaser.Geom.Rectangle(this.cam.x - 40, this.cam.y - 40, VIEW_W + 80, VIEW_H + 80);
      this.winds.forEach((w) => w.draw(g, view));
    }
    if (this.pools.length || this.vents.length || this.phantoms.length) {
      const view = new Phaser.Geom.Rectangle(this.cam.x - 20, this.cam.y - 20, VIEW_W + 40, VIEW_H + 40);
      this.phantoms.forEach((f) => f.draw(g, this.clock, this.silent > 0));
      this.vents.forEach((v) => v.draw(g, this.clock, this.silent > 0));
      this.pools.forEach((q) => q.draw(g, view));
    }
    if (this.silent > 0) {
      const a = Math.min(1, this.silent / 500);
      g.fillStyle(0x2a3050, 0.3 * a).fillRect(this.cam.x - 40, this.cam.y - 40, VIEW_W + 80, VIEW_H + 80);
    }
    this.drawDarkness();
  }

  /** 坑道の暗がり。灯りのまわりだけをくり抜く */
  private makeDarkness() {
    if (!this.theme.dark) return;
    if (!this.textures.exists('lamp')) {
      const tex = this.textures.createCanvas('lamp', 128, 128)!;
      const grad = tex.context.createRadialGradient(64, 64, 6, 64, 64, 64);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.45, 'rgba(255,255,255,0.75)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      tex.context.fillStyle = grad;
      tex.context.fillRect(0, 0, 128, 128);
      tex.refresh();
    }
    const reach: Partial<Record<string, number>> = { lantern: 175, crystal: 125, furnace: 330, shrine: 190, minedoor: 140 };
    this.glows = this.area.decor.flatMap((d) => (reach[d.kind] ? [{ x: toPx(d).x, y: toPx(d).y - 50, r: reach[d.kind]! }] : []));
    for (let y = 0; y < this.grid.rows; y++) for (let x = 0; x < this.grid.cols; x += 1) {
      // 続いている溶けた鉄は、3マスごとに1つの灯りで照らす
      if (this.theme.lava && x % 3 === 1 && [-1, 0, 1].some((d) => this.grid.cells[y][x + d] === THORN)) this.glows.push({ x: (x + 0.5) * TILE, y: y * TILE, r: 130 });
    }
    this.shade = this.add.renderTexture(0, 0, VIEW_W / 2, VIEW_H / 2).setOrigin(0).setScale(2).setScrollFactor(0).setDepth(41);
    this.lamp = this.make.image({ key: 'lamp' }, false);
  }

  private drawDarkness() {
    const { shade, lamp } = this;
    if (!shade || !lamp) return;
    shade.clear().fill(0x05080d, this.theme.dark);
    shade.beginDraw();
    const { x: cx, y: cy } = this.cam;
    const light = (x: number, y: number, r: number) => {
      if (x + r < cx || x - r > cx + VIEW_W || y + r < cy || y - r > cy + VIEW_H) return;
      shade.batchDraw(lamp.setScale(r / 128), (x - cx) / 2, (y - cy) / 2);
    };
    const flicker = Math.sin(this.clock / 90) * 3 + Math.sin(this.clock / 37) * 2;
    this.glows.forEach((l) => light(l.x, l.y, l.r + flicker));
    light(this.player.x, this.player.feet - 24, 190);
    light(this.nonoAt.x, this.nonoAt.y, 210);
    this.echoes.forEach((b) => light(b.x, b.y, 130));
    this.bells.filter((b) => b.rung).forEach((b) => light(b.x, b.y - 50, 180));
    this.chimes.filter((c) => !c.rung).forEach((c) => light(c.x, c.y, 90));
    this.items.filter((i) => !i.taken).forEach((i) => light(i.x, i.y - 24, 80));
    if (this.boss?.alive) light(this.boss.x, this.boss.y, 240);
    shade.endDraw(true);
  }

  private drawNono(dt: number) {
    const g = this.nono.clear();
    this.fairy.root.setVisible(false);
    this.fairyLight.setVisible(false);
    if (has('sword')) this.altar?.setVisible(false);
    if (this.area.id === 'epilogue') return;
    if (!has('sword')) {
      // 炉のそばに置かれた剣
      if (this.area.id !== 'village') return;
      const x = 12.5 * TILE, y = 15 * TILE;
      this.altar ??= this.add.image(x, y, texture(this, 'altar', 60, 84, 3, altar)).setOrigin(0.5, 80 / 84).setScale(1 / 3).setDepth(16);
      halo(g, x, y - 34, 46 + Math.sin(this.clock / 300) * 4, 0xffcf66, 0.32);
      return;
    }
    const p = this.player, k = 1 - Math.exp(-dt / 260);
    this.nonoAt.x += (p.x - p.facing * 34 - this.nonoAt.x) * k;
    this.nonoAt.y += (p.feet - 66 + Math.sin(this.clock / 420) * 7 - this.nonoAt.y) * k;
    const { x, y } = this.nonoAt, flap = Math.sin(this.clock / 42);
    this.fairyLight.setVisible(true).setPosition(x, y).setAlpha(0.6 + Math.sin(this.clock / 300) * 0.1);
    this.fairy.root.setVisible(true).setPosition(x, y).setScale((p.x > x ? 1 : -1) * 1.02, 1.02);
    this.fairy.put('far', -1, -2, 18 + flap * 26, 0.8, 0.8).put('near', -2.4, -1, -8 + flap * 30).put('body', 0, 0, Math.sin(this.clock / 700) * 5);
    for (let i = 1; i < 4; i++) {
      const t = (this.clock / 900 + i / 3) % 1;
      g.fillStyle(0xffe9a8, (1 - t) * 0.7).fillCircle(x + Math.sin(i * 2.4 + this.clock / 500) * 7, y + 6 + t * 22, 1.6 * (1 - t) + 0.4);
    }
  }

  private drawEffects() {
    const g = this.fx.clear();
    for (const b of this.echoes) {
      if (b.blade) {
        const d = Math.sign(b.vx);
        g.fillStyle(0xffd872, 0.8).fillTriangle(b.x - d * 14, b.y - 30, b.x + d * 13, b.y, b.x - d * 14, b.y + 26);
        g.fillStyle(0xfff3cf).fillTriangle(b.x - d * 14, b.y - 30, b.x + d * 3, b.y, b.x - d * 14, b.y + 26);
        continue;
      }
      const a = Math.atan2(b.vy, b.vx), pulse = Math.sin(this.clock / 40) * 2;
      for (let i = 3; i >= 1; i--) {
        g.lineStyle(3, 0xffd872, 0.75 - i * 0.18);
        g.beginPath().arc(b.x - Math.cos(a) * i * 9, b.y - Math.sin(a) * i * 9, 12 + pulse, a - 1.1, a + 1.1).strokePath();
      }
      halo(g, b.x, b.y, 30 + pulse * 2, 0xffb84a, 0.7);
      g.fillStyle(0xffd872).fillCircle(b.x, b.y, 8.4).fillStyle(0xfffbe8).fillCircle(b.x + Math.cos(a) * 1.6, b.y + Math.sin(a) * 1.6, 5.6);
    }
    for (const s of this.shots) {
      const d = Math.hypot(s.vx, s.vy) || 1, ux = s.vx / d, uy = s.vy / d;
      const at = (al: number, si: number) => ({ x: s.x + ux * al - uy * si, y: s.y + uy * al + ux * si });
      if (s.kind === 'toll') {
        const r = 9 + Math.sin(this.clock / 60) * 1.5;
        g.fillStyle(0xffd872, 0.28).fillCircle(s.x, s.y, 17).lineStyle(8, 0x16242c).strokeCircle(s.x, s.y, r).lineStyle(4.5, 0xffc04a).strokeCircle(s.x, s.y, r).fillStyle(0xfff3cf).fillCircle(s.x, s.y, 3.4);
      } else if (s.kind === 'note') {
        const y = s.y + Math.sin(this.clock / 90 + s.vx) * 2;
        g.fillStyle(0xffc4da, 0.3).fillCircle(s.x, y, 15);
        g.fillStyle(0x16242c).fillEllipse(s.x - 2, y + 4, 17, 13).fillRect(s.x + 2, y - 17, 7, 21).fillTriangle(s.x + 5, y - 18, s.x + 17, y - 9, s.x + 5, y - 7);
        g.fillStyle(0xff9ac0).fillEllipse(s.x - 2, y + 4, 12, 8.5).fillRect(s.x + 4, y - 15, 3, 18).fillTriangle(s.x + 6, y - 15, s.x + 13, y - 10, s.x + 6, y - 9.5);
      } else if (s.kind === 'arrow') {
        const a = at(-24, 0), b = at(9, 0);
        g.lineStyle(6, 0x16242c).lineBetween(a.x, a.y, b.x, b.y).lineStyle(3, 0xe9dcc0).lineBetween(a.x, a.y, b.x, b.y);
        g.fillStyle(0x16242c).fillPoints([at(5, -6), at(19, 0), at(5, 6)], true).fillStyle(0xff9a5a).fillPoints([at(7, -3.5), at(15, 0), at(7, 3.5)], true);
      } else {
        g.fillStyle(0x16242c).fillPoints([at(-18, 0), at(-4, -8), at(15, 0), at(-4, 8)], true);
        g.fillStyle(0xff9a7a).fillPoints([at(-14, 0), at(-4, -5), at(11, 0), at(-4, 5)], true);
        const a = at(-14, 0), b = at(9, 0);
        g.lineStyle(1.5, 0xfff0e4).lineBetween(a.x, a.y, b.x, b.y);
      }
    }
    for (const w of this.waves) {
      if (w.wind) {
        for (let i = 0; i < 6; i++) {
          const r = 10 + i * 5, y = w.y - 6 - i * 13, dx = Math.sin(this.clock / 90 + i * 0.9) * 5;
          g.lineStyle(8, 0x16242c, 0.8).strokeEllipse(w.x + dx, y, r * 2, 11).lineStyle(4.5, i % 2 ? 0xbfe3e2 : 0xf2fbf9).strokeEllipse(w.x + dx, y, r * 2, 11);
        }
        continue;
      }
      const y = w.y, h = 26 + Math.sin(this.clock / 40) * 4;
      g.fillStyle(0x16242c).fillTriangle(w.x - 26, y, w.x + 26, y, w.x + w.dir * 12, y - h - 5);
      g.fillStyle(0xd8b79a).fillTriangle(w.x - 21, y, w.x + 21, y, w.x + w.dir * 11, y - h);
      g.fillStyle(0xf6e4cc, 0.7).fillCircle(w.x - w.dir * 22, y - 6, 7).fillCircle(w.x - w.dir * 38, y - 4, 4);
    }
    while (this.dropFaces.length < this.drops.length) this.dropFaces.push(this.add.image(0, 0, 'ui-coin').setDepth(42));
    this.dropFaces.forEach((face, i) => {
      const d = this.drops[i];
      face.setVisible(!!d && !(d.life < 2200 && this.clock % 200 < 90));
      if (!d) return;
      const turn = d.coin ? Math.abs(Math.cos(this.clock / 160 + d.x)) * 0.8 + 0.2 : 1 + Math.sin(this.clock / 160) * 0.06;
      face.setTexture(d.coin ? 'ui-coin' : 'ui-heart').setPosition(d.x, d.y).setScale(turn / 3, (d.coin ? 1 : turn) / 3);
    });
  }

  /** 足もとの影。床から離れるほど薄く小さくなる */
  private drawShadows() {
    const g = this.shadows.clear();
    const cast = (x: number, feet: number, w: number) => {
      if (Math.abs(x - this.cam.x - VIEW_W / 2) > VIEW_W / 2 + 60) return;
      for (let i = 0; i < 6; i++) {
        const row = Math.floor((feet + 3) / TILE) + i, t = this.grid.at(x, row * TILE + 4);
        if (t !== SOLID && t !== LEDGE && t !== CRACKED) continue;
        const k = 1 - Math.max(0, row * TILE - feet) / 200;
        if (k > 0) for (const [s, a] of [[1, 0.13], [0.78, 0.15], [0.5, 0.16]]) g.fillStyle(0x070a18, a * k).fillEllipse(x, row * TILE + 1.5, w * s * (0.6 + 0.4 * k), 7 * s);
        return;
      }
    };
    cast(this.player.x, this.player.feet, 38);
    this.enemies.forEach((e) => { if (e.alive) cast(e.x, e.feet, e.body.width * 1.25); });
    this.people.forEach((k) => cast(k.x, k.y, 38));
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
      fontFamily: FONT, fontSize: big ? 28 : 19, color, stroke: '#1a1020', strokeThickness: 4.5, resolution: RENDER_SCALE, padding: { x: 4, y: 3 },
    }).setOrigin(0.5).setDepth(50).setScale(big ? 1.5 : 1.25);
    this.tweens.add({ targets: t, scale: 1, duration: 150, ease: 'Back.out' });
    this.tweens.add({ targets: t, y: y - 32, duration: 620, ease: 'Cubic.out' });
    this.tweens.add({ targets: t, alpha: 0, delay: 480, duration: 240, onComplete: () => t.destroy() });
  }

  private makeSigns() {
    const touch = this.registry.get('touch') as boolean;
    for (const s of this.area.signs) {
      const p = toPx(s);
      const text = this.add.text(p.x, p.y - 79, touch ? s.touch : s.key, {
        fontFamily: FONT, fontSize: 14.5, color: '#3a2415', align: 'center', lineSpacing: 5, resolution: RENDER_SCALE, padding: { x: 2, y: 2 },
        shadow: { offsetX: 0, offsetY: 1, color: 'rgba(255,236,196,.65)', blur: 0, fill: true },
      }).setOrigin(0.5).setDepth(13);
      const w = Math.ceil(text.width / 8) * 8 + 24, h = Math.ceil(text.height / 6) * 6 + 12;
      const key = texture(this, `sign${w}x${h}`, w + 24, h / 2 + 100, 2, (c) => { c.translate(w / 2 + 12, h / 2 + 12); signboard(c, w, h); });
      this.add.image(p.x, p.y - 78 - h / 2 - 12, key).setOrigin(0.5, 0).setScale(0.5).setDepth(12);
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
    this.debris = this.add.particles(0, 0, 'dot', {
      speedX: { min: -190, max: 190 }, speedY: { min: -300, max: -60 }, gravityY: 900, scale: { start: 0.34, end: 0.1 },
      lifespan: { min: 380, max: 700 }, tint: [this.theme.stone, this.theme.soil], emitting: false,
    }).setDepth(29);
    this.bubbles = this.add.particles(0, 0, 'dot', {
      speedX: { min: -60, max: 60 }, speedY: { min: -90, max: 10 }, gravityY: -120, scale: { start: 0.2, end: 0.05 }, alpha: { start: 0.7, end: 0 },
      lifespan: { min: 380, max: 800 }, tint: 0xd9f4f1, emitting: false,
    }).setDepth(32);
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
