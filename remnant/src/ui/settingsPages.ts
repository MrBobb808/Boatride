// Settings, in five tabs (the sixth, Save, is savePage.ts): each setting a line with its name, which opens what it does,
// and its state, changed where it stands.
import { G } from '../game/ctx';
import { checkForUpdate, applyUpdate, currentBuild, currentVersion } from '../core/update';
import { input, ACTION_LABELS, type Action } from '../core/input';
import { settings as st, saveSettings, resetSettings, isTouchDevice } from '../core/settings';
import { songs } from '../audio/songs';
import { applyTextSize } from './textSize';
import { applyColorVision } from './colorVision';
import { islandCalibrate, ISLAND_LEN } from './island';
import { controllerPage } from './controller';
import { replayCoach } from './coach';
import { h } from './dom';
import { button, strip, toggle, slider, setting, twice, fold, fading } from './kit';
import type { Kid, PageCtx } from './page';

const phaser = () => currentBuild().startsWith('phaser-');
const page = (k: string, ...rows: Kid[]) => fading(h('div', { class: 'pg read scroll set', 'data-scroll': '', 'data-k': k }, rows as Node[]));
/** The controls, tied to the page: what is set is saved and shown at once. */
function parts(c: PageCtx) {
  const kept = () => { saveSettings(); c.rerender(); };
  return {
    pick: <T extends string>(name: string, why: string, now: T, opts: [T, string][], set: (v: T) => void, k: string) => setting(name, why, strip(opts, now, (v) => { set(v); kept(); }, k, name), k),
    flip: (name: string, why: string, now: boolean, set: (v: boolean) => void, k: string) => setting(name, why, toggle(now, (v) => { set(v); kept(); }, k, name), k),
    slide: (name: string, why: string, now: number, o: { min: number; max: number; step: number; show?: (v: number) => string }, set: (v: number) => void, k: string) => setting(name, why, slider(now, { ...o, k, label: name }, (v) => { set(v); saveSettings(); }), k),
  };
}
const later = (fn: () => void) => { setTimeout(fn, 0); };

export function soundPage(c: PageCtx) {
  const { pick, flip, slide } = parts(c), whole = { min: 0, max: 1, step: 0.05 };
  return page('set_sound',
    slide('Master volume', '', st.master, whole, (v) => (st.master = v), 'vm'),
    slide('Music', 'At zero, your own soundtrack plays with the game\'s sound effects.', st.music, whole, (v) => (st.music = v), 'vmu'),
    slide('Sound effects', '', st.sfx, whole, (v) => (st.sfx = v), 'vs'),
    phaser() ? pick('Effects', 'Recorded: real steps, steel, water and weather, over the game\'s own sounds. Classic: the generated sounds alone.', st.effects ?? 'recorded', [['recorded', 'Recorded'], ['classic', 'Classic']], (v) => { st.effects = v; }, 'effects') : null,
    pick('Soundtrack', 'Songs: the chapter songs wherever there is one, the game\'s own score everywhere else. Bosses always keep the score.', st.soundtrack, [['songs', 'Songs'], ['score', 'Score only']], (v) => { st.soundtrack = v; later(() => songs.refresh()); }, 'soundtrack'),
    st.soundtrack === 'songs' ? flip('Sung songs', 'A chapter\'s song with words plays once when you arrive, then its instrumental. Off: instrumentals only.', st.vocals, (v) => { st.vocals = v; later(() => songs.refresh()); }, 'vocals') : null,
    flip('Keep other music playing', 'Mixes the game with Spotify and other audio apps. On iPhone, Silent Mode then also mutes the game.', st.mixAudio, (v) => (st.mixAudio = v), 'mix_audio'),
    !st.mixAudio ? flip('Respect the silent switch', 'iPhone Silent Mode mutes the game and lets other music go on.', st.respectSilent, (v) => (st.respectSilent = v), 'rs') : null);
}

export function displayPage(c: PageCtx) {
  const { pick, flip } = parts(c), resize = () => later(() => G.renderer.resize());
  return page('set_display',
    pick('Graphics quality', 'Auto trims effects, then resolution, if frames drop.', st.quality, [['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']], (v) => { st.quality = v; G.renderer.autoPenalty = 0; resize(); }, 'q'),
    pick('Frame rate', 'Auto follows your display. 60 keeps the pace even on a phone that runs warm.', st.fps, [['auto', 'Auto'], ['60', '60']], (v) => (st.fps = v), 'fps'),
    pick('Post-processing', 'Cinematic: a film curve and a lens at the edges always, at High quality. Moments: only for a great blow, a wound or a transformation.', st.postFx ?? 'cinematic', [['cinematic', 'Cinematic'], ['moments', 'Moments'], ['off', 'Off']], (v) => (st.postFx = v), 'post_fx'),
    phaser() ? pick('Ultimate films', 'The film an ultimate plays. Short: only its end. Off: the blow lands without it.', st.films ?? 'full', [['full', 'Full'], ['short', 'Short'], ['off', 'Off']], (v) => (st.films = v), 'films') : null,
    pick('Lighting', 'Dramatic: dark rooms go properly dark, lit by torches, your weapon, arrows and spells. Balanced and Subtle are lighter.', st.lighting, [['dramatic', 'Dramatic'], ['balanced', 'Balanced'], ['subtle', 'Subtle']], (v) => (st.lighting = v), 'lighting'),
    pick('Camera distance', '', st.zoom, [['close', 'Close'], ['normal', 'Normal'], ['wide', 'Wide']], (v) => { st.zoom = v; resize(); }, 'z'),
    flip('Camera look-ahead', 'The camera leads the way you face, so what is coming stays in view.', st.lookAhead !== false, (v) => (st.lookAhead = v), 'look_ahead'),
    pick('Art style', 'Pixel draws the world as crisp pixel art.', st.artStyle ?? 'pixel', [['pixel', 'Pixel'], ['smooth', 'Smooth']], (v) => { st.artStyle = v; resize(); }, 'art'),
    flip('Show frame rate', '', st.showFps, (v) => (st.showFps = v), 'sf'));
}

export function accessPage(c: PageCtx) {
  const { pick, flip } = parts(c);
  return page('set_access',
    pick('Text size', '', st.textSize, [['normal', 'Normal'], ['large', 'Large'], ['xl', 'Extra large'], ['xxl', 'Largest']], (v) => { st.textSize = v; applyTextSize(); }, 'ts'),
    pick('Colour vision', 'Shifts the colours you cannot tell apart into ones you can. Protanopia and Deuteranopia: red and green. Tritanopia: blue and yellow.', st.colorVision ?? 'off', [['off', 'Off'], ['protanopia', 'Protanopia'], ['deuteranopia', 'Deuteranopia'], ['tritanopia', 'Tritanopia']], (v) => { st.colorVision = v; applyColorVision(); }, 'color_vision'),
    pick('Screen shake', '', st.shake, [['full', 'Full'], ['reduced', 'Reduced'], ['off', 'Off']], (v) => (st.shake = v), 'sh'),
    flip('Reduce flashes', 'Softens bright full-screen flashes.', st.reduceFlashes, (v) => (st.reduceFlashes = v), 'rf'),
    phaser() ? flip('Forgiving rolls', 'Every roll stays untouchable for its whole length. Off: a roll straight after another is safe only for its first moments.', st.forgivingRolls === true, (v) => (st.forgivingRolls = v), 'forgiving_rolls') : null,
    phaser() ? pick('Backlight', 'A thin light behind the hero and every foe, stronger in dark rooms, so a figure is never lost against the wall.', st.backlight ?? 'soft', [['off', 'Off'], ['soft', 'Soft'], ['strong', 'Strong']], (v) => { st.backlight = v; }, 'backlight') : null,
    flip('Damage numbers', '', st.dmgNumbers, (v) => (st.dmgNumbers = v), 'dn'),
    flip('Objective marker', 'A golden marker, a trail of light and an arrow at the screen\'s edge, toward what is next.', st.guide, (v) => (st.guide = v), 'gd'));
}

let listening: Action | null = null;
const BOUND: Action[] = ['left', 'right', 'up', 'down', 'jump', 'attack', 'heavy', 'dodge', 'parry', 'skill1', 'skill2', 'skill3', 'interact', 'heal', 'echo', 'ultimate', 'switch', 'transform', 'menu', 'map'];
const MENU_KEYS = ['confirm', 'back', 'tabL', 'tabR', 'heroL', 'heroR'];
/** Nothing waits for a key any more: the page was left. */
export function stopListening() { if (listening) { listening = null; input.captureNextKey(null); } }
function listen(a: Action, c: PageCtx) {
  listening = a; c.rerender();
  input.captureNextKey((code) => {
    if (code !== 'Escape') {
      for (const other of Object.keys(st.keys) as Action[]) if (other !== a && !MENU_KEYS.includes(other)) st.keys[other] = st.keys[other].filter((x) => x !== code);
      st.keys[a] = [code, ...st.keys[a].filter((x) => x !== code)].slice(0, 2);
      saveSettings();
    }
    listening = null; c.rerender();
  });
}
/** Touch, keyboard and controller: the one in use is open, the others folded. */
export function controlsPage(c: PageCtx, edit: () => void) {
  const { pick, flip, slide } = parts(c), touch = isTouchDevice(), use = input.gamepadConnected && input.lastDevice === 'gamepad' ? 'pad' : touch ? 'touch' : 'keys';
  const share = { min: 0.3, max: 1, step: 0.05 };
  return page('set_controls',
    touch ? fold('fold_touch', 'Touch', use === 'touch',
      setting('Where the buttons are', 'Drag the stick and buttons where your thumbs want them, and size them one by one.', button('Arrange', edit, { k: 'tc_edit' }), 'tc_edit'),
      slide('Button size', '', st.touchScale, { min: 0.8, max: 1.3, step: 0.05 }, (v) => (st.touchScale = v), 'tsz'),
      slide('Button opacity', '', st.touchOpacity, share, (v) => (st.touchOpacity = v), 'top'),
      flip('Smart buttons', 'Buttons appear only when they apply: parry and abilities in a fight, Balm when you are hurt. Off: every button always shows.', st.smartButtons !== false, (v) => (st.smartButtons = v), 'smart_btns'),
      flip('Button labels', 'Shows the name under each button.', st.buttonLabels, (v) => (st.buttonLabels = v), 'bl'),
      phaser() ? pick('Heavy button', 'A button of its own for the heavy blow, shown in fights. Auto: for Tirzah, Uri and Barak, who have moves with no other way to them; Elior has his by holding Strike. Move it under Arrange.', st.heavyButton === undefined ? 'auto' : st.heavyButton ? 'on' : 'off', [['auto', 'Auto'], ['on', 'On'], ['off', 'Off']], (v) => { if (v === 'auto') delete st.heavyButton; else st.heavyButton = v === 'on'; }, 'heavy_btn') : null,
      flip('Left-handed', 'Moves the buttons to the left and the stick to the right.', st.leftHanded, (v) => (st.leftHanded = v), 'lh'),
      flip('Haptics', 'A tap on a press, and a pattern of its own for a hit, a parry, a wound, a kill and a boss\'s new phase (iOS 18 or later, and Android).', st.haptics, (v) => (st.haptics = v), 'hp'),
      flip('Dynamic Island ring', 'A living ring round the island: low health, a boss\'s life, news. On the smaller island your Echoes and the Shadow Mantle bud off it too.', st.island, (v) => (st.island = v), 'di'),
      st.island ? pick('Island size', 'Which iPhone the ring should hug. Auto suits the iPhone 18 Pro and Pro Max.', st.islandSize ?? 'auto', [['auto', 'Auto'], ['compact', '18 Pro'], ['classic', '14–17 Pro'], ['custom', 'Measured']], (v) => { st.islandSize = v; islandCalibrate(); }, 'dis') : null,
      st.island ? slide('Island length', 'Hold the phone sideways and slide until the bright outline just hugs the island.', st.islandLen ?? ISLAND_LEN.compact, { min: 70, max: 140, step: 1, show: (v) => String(Math.round(v)) }, (v) => { st.islandLen = v; st.islandSize = 'custom'; islandCalibrate(); }, 'dil') : null) : null,
    fold('fold_keys', 'Keyboard', use === 'keys', h('p', { class: 'note' }, 'Press a line, then the key you want for it.'),
      h('div', { class: 'cols' }, BOUND.map((a) => setting(ACTION_LABELS[a] ?? a, '', h('button', { type: 'button', class: 'btn key' + (listening === a ? ' listen' : ''), 'data-nav': '', 'data-k': 'kb_' + a, onclick: () => listen(a, c) }, listening === a ? 'Press a key' : st.keys[a].map((x) => input.keyName(x)).join(' or ')), a)))),
    fold('fold_pad', 'Controller', use === 'pad', controllerPage(c.rerender)));
}

const engaged = () => G.inCutscene || G.world?.bossActive || G.world?.transitioning || G.world?.story.ch3.rounds.active;
async function update() {
  if (engaged()) { G.ui.toast('Finish the encounter before installing an update.', 'info'); return; }
  if (!(await checkForUpdate(true))) { G.ui.toast('No newer build found. Connect to the internet to check.', 'info'); return; }
  // Asked again after the request: the player may have left Settings while it was in flight.
  if (engaged()) { G.ui.toast('Update ready. It will install at the next doorway.', 'info'); return; }
  if (G.save) G.world.autosave(true);
  applyUpdate(G.save ? G.slot : null);
}
export function gamePage(c: PageCtx) {
  const { pick, flip } = parts(c);
  return page('set_game',
    pick('Boss difficulty', 'Hard is tuned to be won at the level you reach by playing straight through. Normal is gentler; Merciless gives bosses far more health, harder blows and a faster tempo. It takes hold at the next boss\'s door.', st.bossDifficulty, [['normal', 'Normal'], ['hard', 'Hard'], ['merciless', 'Merciless']], (v) => (st.bossDifficulty = v), 'bd'),
    flip('Shadow allies', 'Foes slain in the Shadow Mantle or the Sovereign form rise beside you for half a minute. Off: no Echo appears unless you call it.', st.shadowAllies, (v) => (st.shadowAllies = v), 'shadow_allies'),
    flip('Coaching tips', 'The first time a move matters, a small card shows the button and waits for you to try it.', st.coach !== false, (v) => (st.coach = v), 'coach'),
    G.save ? setting('Replay tutorials', 'Shows every tip again on this journey.', button('Replay', () => { replayCoach(); st.coach = true; saveSettings(); G.ui.toast('The tips will play again as you go.', 'good'); c.rerender(); }, { k: 'coach_replay' }), 'coach_replay') : null,
    h('h2', null, 'About'),
    h('div', { class: 'sr open' }, h('span', { class: 'nm', 'data-k': 'current_version' }, `Version ${currentVersion()}`), button('Check for updates', () => void update(), { k: 'check_updates' }), h('p', { class: 'why', 'data-k': 'current_build' }, `Installed build: ${currentBuild() || 'development'}`)),
    phaser() ? setting('Original edition', 'The game as it first was. Its saves stay separate.', h('a', { class: 'btn', 'data-nav': '', 'data-k': 'original', href: new URL(location.pathname.includes('/phaser/') ? '../classic/' : './classic/', document.baseURI).href }, 'Open'), 'original') : null,
    G.save ? setting('Credits', '', button('Show', () => G.ui.showCredits(), { k: 'cred' }), 'cred') : null,
    setting('Reset all settings', 'Every setting goes back to how it began. Your journeys are not touched.', twice('Reset', 'reset', () => { resetSettings(); applyTextSize(); applyColorVision(); c.rerender(); }, { k: 'reset' }), 'reset'));
}
