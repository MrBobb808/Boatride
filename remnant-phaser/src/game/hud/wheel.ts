// The command wheel: a true ring of up to eight slices round a centre that names the page and closes it (or goes back).
// Commands close it, pages turn it. The stick points at a slice, the keys step round it, Strike, Jump or Use picks; a
// finger or the mouse presses a slice. The world waits while it is up.
import Phaser from 'phaser';
import { STYLE_NAMES, STYLE_HELP, type PlayableHero } from '../style';
import { ARCHER, ARCHER_IDS } from '../abilities';
import { abilityIconKey } from '../abilityIcons';
import { archerLevel, heroLevelOf } from '../archer';
import { echoName } from '../../../../remnant/src/game/state';
import { ECHO_ROLES, echoRole } from '../../../../remnant/src/game/data';
import { face } from '../../../../remnant/src/ui/echoes';
import { openMenu } from '../../../../remnant/src/ui/menus';
import { heroFace } from '../heroFace';
import type { World } from '../../scenes/World';
import { BONE, DIM, EDGE, GOLD, GROUND, INK, READ, SOFT, TITLE, css, glyph } from './kit';

export type WheelPage = 'main' | 'squad' | 'orders' | 'stance' | 'heroes' | 'style' | 'archer' | 'choose';
interface Item { label: string; sub?: string; icon?: string; /** A texture already painted. */ tex?: string; /** A picture in place of the icon. */ face?: () => HTMLCanvasElement | null; faceKey?: string; on?: boolean; off?: boolean; page?: boolean; run: () => void }
type Slice = Item & { t: Phaser.GameObjects.Text; i: Phaser.GameObjects.Image | null; s: Phaser.GameObjects.Text | null };

const NAME: Record<PlayableHero, string> = { elior: 'Elior', tirzah: 'Tirzah', uri: 'Uri', barak: 'Barak' };
const UP: Partial<Record<WheelPage, WheelPage>> = { squad: 'main', orders: 'main', stance: 'main', heroes: 'main', choose: 'squad', style: 'heroes', archer: 'heroes' };
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);

export class EchoWheel {
  open = false;
  items: Slice[] = [];
  private page: WheelPage = 'main';
  private box?: Phaser.GameObjects.Container;
  private g?: Phaser.GameObjects.Graphics;
  private sel = 0;
  private navT = 0;
  /** Which seven Echoes the Choose page shows. */
  private from = 0;
  private cx = 0; private cy = 0; private outer = 0; private inner = 0;
  /** Large text on a small wheel: fewer Echoes to a page. */
  private tight = false;
  /** The fingers that were down when it opened (one of them on the button that opened it), and a CSS pixel. */
  private held = new Set<number>(); private px = 1;

  constructor(private sc: Phaser.Scene, private world: () => World, private say: (t: string) => void) {}

  show(page: WheelPage, k: number, T: number) {
    const w = this.world(), s = w.save, sq = w.classic.squad;
    if (!s.echoes.length && !['heroes', 'archer', 'style'].includes(page)) page = 'heroes';
    if (!this.open) { this.held.clear(); for (const p of this.sc.input.manager.pointers) if (p?.isDown) this.held.add(p.id); }
    this.close(false);
    this.open = true; this.page = page;
    w.physics.pause();
    const W = this.sc.scale.width, H = this.sc.scale.height;
    this.px = W / innerWidth;
    // Clear of the camera's island at the ends and of the home bar.
    this.outer = Math.min(204 * k * 1.15, Math.min(W, H) / 2 - 14 * k); this.inner = Math.max(74 * k * Math.min(1.12, T), this.outer * 0.36); this.cx = W / 2; this.cy = H / 2;
    this.tight = T > 1.2 && this.outer < 200 * T * this.px;
    const [title, sub, items] = this.read(page), ui = document.getElementById('ui');
    // The page's own news waits behind it (cards.css); what the wheel says stands beside it.
    ui?.style.setProperty('--wheel-r', Math.round(this.outer / this.px) + 'px'); ui?.classList.add('at-wheel');
    const shade = this.sc.add.rectangle(0, 0, W, H, GROUND, 0.8).setOrigin(0).setInteractive();
    shade.on('pointerup', (p: Phaser.Input.Pointer) => this.tap(p));
    const g = (this.g = this.sc.add.graphics()), mid: Phaser.GameObjects.GameObject[] = [], text = (y: number, t: string, px: number, color: string, font = READ) => { const o = this.sc.add.text(this.cx, this.cy + y * k, t, { fontFamily: font, fontSize: `${px * T * k}px`, color, align: 'center', wordWrap: { width: this.inner * 1.7 } }).setOrigin(0.5); mid.push(o); return o; };
    const n = items.length;
    text(-20 * T, title, 20, css(BONE), TITLE); if (sub) text(3 * T, sub, 12, css(SOFT)); text(22 * T, UP[page] && !(page === 'heroes' && !s.echoes.length) ? 'Back' : 'Close', 14, css(SOFT)).setFontStyle('600');
    const box = (this.box = this.sc.add.container(0, 0, [shade, g, ...mid]).setDepth(90));
    this.items = items.map((it, i) => {
      const a = -Math.PI / 2 + (i / n) * Math.PI * 2, x = this.cx, y = this.cy, size = (it.face ? 38 : 26) * k;
      let pic: Phaser.GameObjects.Image | null = null;
      if (it.face && it.faceKey) { const key = 'hud-face-' + it.faceKey; if (!this.sc.textures.exists(key)) { const c = it.face(); if (c) this.sc.textures.addCanvas(key, c); } if (this.sc.textures.exists(key)) pic = this.sc.add.image(x, y, key); }
      pic ??= it.tex && this.sc.textures.exists(it.tex) ? this.sc.add.image(x, y, it.tex) : this.sc.add.image(x, y, glyph(this.sc, it.icon ?? 'echo', '#ffffff', 26 * k));
      const t = this.sc.add.text(x, y, it.label, { fontFamily: READ, fontSize: `${14 * T * k}px`, fontStyle: '600', color: '#ffffff', align: 'center' }).setOrigin(0.5).setName(`wheel_${it.label}`);
      const s2 = it.sub ? this.sc.add.text(x, y, it.sub, { fontFamily: READ, fontSize: `${12 * T * k}px`, color: '#ffffff', align: 'center' }).setOrigin(0.5) : null;
      this.fit(pic, size, t, s2, a, Math.PI / Math.max(3, n), k, T);
      box.add(s2 ? [pic, t, s2] : [pic, t]);
      return { ...it, t, i: pic, s: s2 };
    });
    this.sel = Math.max(0, items.findIndex((i) => !i.off));
    this.mark();
  }

  /** Picture, name and state as one block inside their slice: the text as large as the slice holds, moved in or out to
   * where it is widest, and never under 12 px. */
  private fit(pic: Phaser.GameObjects.Image, size: number, t: Phaser.GameObjects.Text, sub: Phaser.GameObjects.Text | null, a: number, half: number, k: number, T: number) {
    const gap = 3 * k, wide = this.outer - this.inner, least = 12 * this.px, cos = Math.cos(a), sin = Math.sin(a);
    /** Whether a box about (x, y), from the wheel's centre, stands inside the slice. */
    const holds = (x: number, y: number, w: number, h: number) => {
      for (let i = 0; i < 4; i++) {
        const px = x + (i & 1 ? w : -w) / 2, py = y + (i & 2 ? h : -h) / 2, d = Math.hypot(px, py);
        let off = Math.abs(Math.atan2(py, px) - a) % (Math.PI * 2); if (off > Math.PI) off = Math.PI * 2 - off;
        if (d < this.inner + 3 * k || d > this.outer - 3 * k || off > half - (2 * k) / d) return false;
      }
      return true;
    };
    for (let f = 1; ; f -= 0.08) {
      const name = Math.max(least, 14 * T * k * f), last = name === least, ph = size * Math.max(0.7, Math.min(1, f)), r0 = this.inner + wide * 0.54, line = Math.min(150 * k, 2 * r0 * Math.sin(half) - 12 * k);
      t.setFontSize(name); sub?.setFontSize(Math.max(least, 12 * T * k * f));
      // At the smallest size a name still too long for its slice breaks over more lines (a slice at the side is narrow).
      for (let n = 0, lines = last ? 4 : 1; n < lines; n++) {
        t.setWordWrapWidth(line * (1 - n * 0.18));
        const all = ph + gap + t.height + (sub?.height ?? 0), end = last && n === lines - 1;
        for (let i = 0; i < 9; i++) {
          // From the middle outward, then inward.
          const r = this.inner + wide * (0.54 + (i & 1 ? 1 : -1) * Math.ceil(i / 2) * 0.05), x = cos * r, top = sin * r - all / 2, y1 = top + ph + gap + t.height / 2, y2 = top + all - (sub?.height ?? 0) / 2;
          const ok = holds(x, top + ph / 2, ph * 0.8, ph * 0.9) && holds(x, y1, t.width, t.height * 0.86) && (!sub || holds(x, y2, sub.width, sub.height * 0.8));
          if (!ok && !(end && i === 8)) continue;
          const at = ok ? 0 : this.inner + wide * 0.54 - r;
          pic.setDisplaySize(ph, ph).setPosition(this.cx + x + cos * at, this.cy + top + ph / 2 + sin * at);
          t.setPosition(pic.x, this.cy + y1 + sin * at); sub?.setPosition(pic.x, this.cy + y2 + sin * at);
          return;
        }
      }
    }
  }

  close(resume = true) {
    document.getElementById('ui')?.classList.remove('at-wheel');
    this.box?.destroy(); this.box = this.g = undefined; this.items = [];
    if (!this.open) return;
    this.open = false;
    if (resume) { const w = this.world(); w.physics.resume(); w.controls.flush(); }
  }

  /** The centre, or a press outside the ring: back a page, or away. */
  private back() { const up = UP[this.page]; if (up && !(this.page === 'heroes' && !this.world().save.echoes.length)) this.turn(up); else this.close(); }
  private turn(page: WheelPage) { this.navT = 0.18; this.reopen(page); }
  /** The Hud's own opener, which knows the sizes. */
  reopen: (page: WheelPage) => void = () => {};

  /** The slice under a point, or -1. */
  private at(x: number, y: number) {
    const dx = x - this.cx, dy = y - this.cy, d = Math.hypot(dx, dy), n = this.items.length;
    if (d < this.inner || d > this.outer * 1.12 || !n) return -1;
    return ((Math.round(((Math.atan2(dy, dx) + Math.PI / 2) / (Math.PI * 2)) * n) % n) + n) % n;
  }
  private tap(p: Phaser.Input.Pointer) {
    const i = this.at(p.x, p.y);
    // The finger that opened it lifts: that is no press of its own, unless it has slid onto a slice.
    if (this.held.delete(p.id) && (i < 0 || p.getDistance() < 24 * this.px)) return;
    if (i < 0) this.back(); else { this.sel = i; this.pick(i); }
  }

  pick(i: number) {
    const it = this.items[i];
    if (!it) return;
    // Pages swap in place; commands close the wheel.
    if (it.page) { it.run(); return; }
    this.close(); it.run();
  }

  /** Keys and pad. The world's own input is held while it is up. */
  input(dt: number) {
    const c = this.world().controls, n = this.items.length;
    this.navT -= dt;
    const y = (c.down('down') ? 1 : 0) - (c.down('up') ? 1 : 0), x = c.axis;
    if (n && Math.hypot(x, y) > 0.5) {
      if (this.navT <= 0) {
        let to: number;
        // A stick points; the keys step round (right and down clockwise).
        if (c.device === 'gamepad') to = ((Math.round(((Math.atan2(y, x) + Math.PI / 2) / (Math.PI * 2)) * n) % n) + n) % n;
        else { to = (this.sel + (Math.abs(x) > 0.5 ? Math.sign(x) : y) + n) % n; this.navT = 0.18; }
        if (to !== this.sel) { this.sel = to; this.mark(); }
      }
    } else this.navT = Math.min(this.navT, 0);
    if (c.pressed('attack') || c.pressed('jump') || c.pressed('interact')) this.pick(this.sel);
    else if (c.pressed('dodge')) this.back();
    else if (c.pressed('echo') || c.pressed('menu')) this.close();
  }

  /** Paint the ring: the chosen slice gold, one in force with a gold rim, one that cannot be used dim. */
  private mark() {
    const g = this.g!, n = this.items.length, half = Math.PI / n, gapO = 0.012, k = this.outer / 204;
    g.clear();
    this.items.forEach((it, i) => {
      const a = -Math.PI / 2 + (i / n) * Math.PI * 2, sel = i === this.sel;
      g.beginPath().arc(this.cx, this.cy, this.outer, a - half + gapO, a + half - gapO, false, 0.01).arc(this.cx, this.cy, this.inner + 4 * k, a + half - gapO * 2.4, a - half + gapO * 2.4, true, 0.01).closePath();
      g.fillStyle(sel ? GOLD : 0x1c1a25, sel ? 1 : 0.97).fillPath();
      if (it.on && !sel) g.lineStyle(3 * k, GOLD, 1).beginPath().arc(this.cx, this.cy, this.outer - 2 * k, a - half + gapO * 2, a + half - gapO * 2).strokePath();
      const color = sel ? parseInt(INK.slice(1), 16) : it.off ? DIM : it.on ? GOLD : BONE;
      it.t.setTint(color); it.s?.setTint(sel ? color : it.off ? DIM : SOFT); if (!it.face && !it.tex) it.i?.setTint(color);
    });
    g.fillStyle(GROUND, 1).fillCircle(this.cx, this.cy, this.inner).lineStyle(1.5 * k, EDGE, 0.8).strokeCircle(this.cx, this.cy, this.inner);
  }

  private read(page: WheelPage): [string, string, Item[]] {
    const w = this.world(), s = w.save, sq = w.classic.squad;
    const cmd = (c: Parameters<typeof sq.echoCommand>[0]) => () => sq.echoCommand(c), to = (p: WheelPage) => () => this.turn(p);
    const slots = Math.min(s.echoes.length, w.d.echoSlots), out = `${sq.echoes.length} of ${slots} out`, pre = s.summonPreset ?? 'all';
    const all = sq.echoes.map((e) => e.order), order = all.length && all.every((o) => o === all[0]) ? all[0] ?? 'free' : null;
    if (page === 'main') return ['Command', out, [
      { label: 'Sync strike', icon: 'sync', sub: sq.syncCd > 0 ? `${Math.ceil(sq.syncCd)} s` : undefined, off: sq.syncCd > 0, run: cmd('sync') },
      { label: sq.benchReady() ? 'Switch in' : 'Swap', icon: 'switch', sub: sq.switchCd > 0 ? `${Math.ceil(sq.switchCd)} s` : undefined, off: sq.switchCd > 0, run: cmd('switch') },
      { label: 'Mark target', icon: 'target', run: cmd('target') },
      { label: 'Recall', icon: 'recall', run: cmd('recall') },
      { label: 'Stance', icon: 'defensive', sub: cap(s.echoMode ?? 'follow'), page: true, run: to('stance') },
      { label: 'Orders', icon: 'orders', sub: order ? cap(order === 'hold' ? 'hold here' : order) : undefined, page: true, run: to('orders') },
      { label: 'Summon', icon: 'toggle', sub: cap(pre), page: true, run: to('squad') },
      { label: 'Heroes', icon: 'heroes', page: true, run: to('heroes') },
    ]];
    if (page === 'stance') return ['Stance', 'every Echo out', [
      { label: 'Aggressive', icon: 'aggressive', on: s.echoMode === 'aggressive', run: cmd('aggressive') },
      { label: 'Defensive', icon: 'defensive', on: s.echoMode === 'defensive', run: cmd('defensive') },
      { label: 'Follow', icon: 'follow', on: s.echoMode === 'follow', run: cmd('follow') },
    ]];
    if (page === 'orders') {
      const o = (id: Parameters<typeof sq.orderEchoes>[0], label: string, icon: string, says: string): Item => ({ label, icon, on: order === (id ?? 'free'), run: () => { sq.orderEchoes(id); this.say(`All Echoes: ${says}`); } });
      return ['Orders', 'every Echo out', [o('guard', 'Guard', 'defensive', 'Guard Elior'), o('hunt', 'Hunt', 'aggressive', 'Hunt the nearest foe'), o('flank', 'Flank', 'moves', 'Flank: strike from behind'), o('hold', 'Hold here', 'orders', 'Hold this ground'), o('focus', 'Focus', 'target', 'Focus one foe'), o(undefined, 'Free', 'follow', 'free to follow the army\'s mode')]];
    }
    if (page === 'squad') return ['Summon', out, [
      { label: 'One', icon: 'echo', on: pre === 'one', run: () => sq.setSummon('one') },
      { label: 'Two', icon: 'imprints', on: pre === 'two', run: () => sq.setSummon('two') },
      { label: 'Squad', icon: 'squad', on: pre === 'squad', run: () => sq.setSummon('squad') },
      { label: 'All', icon: 'modes', on: pre === 'all', run: () => sq.setSummon('all') },
      { label: 'Choose one…', icon: 'sentinel_echo', page: true, run: () => { this.from = 0; this.turn('choose'); } },
      { label: sq.echoes.length ? 'Dismiss' : 'Summon', icon: 'toggle', run: cmd('toggle') },
    ]];
    if (page === 'choose') {
      // Every Echo you have, strongest first; the one picked fights beside you alone, with the whole bond.
      const list = [...s.echoes].sort((a, b) => b.stage - a.stage || b.level - a.level), most = this.tight ? 6 : 8, per = list.length > most ? most - 1 : most, lead = pre === 'one' ? s.active[0] : null;
      const items: Item[] = list.slice(this.from * per, this.from * per + per).map((e) => ({ label: echoName(s, e.uid), sub: (e.downFor ?? 0) > 0 ? 'resting' : `Level ${e.level}`, off: (e.downFor ?? 0) > 0, on: e.uid === lead,
        faceKey: e.species + e.stage + echoRole(e), face: () => face(e.species, e.stage, echoRole(e)).querySelector('canvas'), run: () => {
          if ((e.downFor ?? 0) > 0) { this.say(`${echoName(s, e.uid)} is still recovering.`); return; }
          sq.choose(e.uid); w.persist(); this.say(`${echoName(s, e.uid)} fights beside you: ${ECHO_ROLES[echoRole(e)].name.toLowerCase()}`);
        } }));
      if (list.length > per) items.push({ label: 'More…', icon: 'next', page: true, run: () => { this.from = (this.from + 1) % Math.ceil(list.length / per); this.turn('choose'); } });
      return ['Choose one', '+80% attack alone', items];
    }
    if (page === 'style') return ['Style', 'how blows chain', (['vanguard', 'wraith', 'sentinel'] as const).map((id) => ({ label: STYLE_NAMES[id], icon: ({ vanguard: 'aggressive', wraith: 'dodge', sentinel: 'shield' })[id], on: w.player.combatStyle === id, run: () => {
      if (!['free', 'swim'].includes(w.player.state)) { this.say('Change style after the current move.'); return; }
      s.combatStyle = id; this.say(`${STYLE_NAMES[id]} · ${STYLE_HELP[id]}`); w.persist();
    } }))];
    if (page === 'archer') {
      // Her own three buttons: pick an ability to carry it (on the first empty button, else the third) or to take it off.
      const on = (s.archerSkills ??= [null, null, null]);
      return ['Abilities', 'Tirzah\'s three buttons', ARCHER_IDS.map((id) => {
        const def = ARCHER[id], at = on.indexOf(id), open = archerLevel(s) >= def.level;
        return { label: def.name, sub: !open ? `level ${def.level}` : at >= 0 ? `button ${at + 1}` : undefined, tex: abilityIconKey(id), on: at >= 0, off: !open, page: true, run: () => {
          if (!open) { this.say(`${def.name} comes at level ${def.level}.`); return; }
          if (at >= 0) on[at] = null; else { const free = on.indexOf(null); on[free >= 0 ? free : 2] = id; this.say(`${def.name}: ${def.desc}${def.verse ? ' ' + def.verse : ''}`); }
          w.persist(); this.turn('archer');
        } };
      })];
    }
    const her = w.partner.hero === 'tirzah' ? 'Tirzah' : 'Elior', id = w.player.hero, arrows = s.arrowType ?? 'standard';
    return ['Heroes', `${NAME[id]} in play`, [
      ...(['elior', 'tirzah', 'uri', 'barak'] as PlayableHero[]).filter((x) => x !== id).map((x) => ({ label: NAME[x], sub: `Level ${heroLevelOf(s, x)}`, faceKey: x, face: () => heroFace(this.sc, x), run: () => { if (w.player.switchHero(x)) w.persist(); } })),
      { label: s.partnerOut ? `Send ${her} back` : `Call ${her}`, icon: 'squad', on: !!s.partnerOut, run: () => { w.partner.toggle(); w.persist(); } },
      { label: 'Style', icon: 'defensive', sub: STYLE_NAMES[w.player.combatStyle], page: true, run: to('style') },
      { label: 'Abilities', icon: 'abilities', sub: 'Tirzah', page: true, run: to('archer') },
      { label: 'Arrows', icon: 'quiver', sub: cap(arrows), run: () => { w.player.bow.cycleArrows(); w.persist(); } },
      { label: 'Moves…', icon: 'moves', run: () => openMenu(({ elior: '', tirzah: 'tz_', uri: 'ur_', barak: 'bk_' })[id] + 'moves') },
    ]];
  }
}
