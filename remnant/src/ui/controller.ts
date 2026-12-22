// Settings, Controls: what is connected, and moving any action to any
// button. PlayStation pads (DualSense, DualShock) are named with ✕ ○ □ △ and
// L1/R1; Xbox and other pads with A B X Y and LB/RB.

import { input, ACTION_LABELS, PAD_REMAPPABLE, type Action } from '../core/input';
import { settings, saveSettings } from '../core/settings';
import { h } from './dom';
import { button, setting, toggle, fold } from './kit';

let waiting: Action | null = null;
let rumbleNote = '';

/** Stop waiting for a button (the menu closed or the player changed their mind). */
export function cancelPadCapture() {
  waiting = null;
  input.capturePadButton(null);
}

function prettyName(id: string) {
  // Chrome appends "(STANDARD GAMEPAD Vendor: … Product: …)".
  return id.replace(/\s*\(.*\)\s*$/, '').trim() || 'Controller';
}

/** Give `a` the button `i`. An action that had `i` takes `a`'s old button, so the two swap and nothing is left unbound. */
function assign(a: Action, i: number) {
  const st = settings;
  const old = (input.padMap[a] ?? []).filter((x) => x !== i);
  for (const other of PAD_REMAPPABLE) {
    if (other === a) continue;
    const cur = input.padMap[other] ?? [];
    if (cur.includes(i)) st.pad[other] = [...cur.filter((x) => x !== i), ...old];
  }
  st.pad[a] = [i];
  saveSettings();
}

/** Settings, Controls, Controller: what is connected and what it last sent, then every action with its button. */
export function controllerPage(rerender: () => void): HTMLElement {
  const st = settings;
  const status = h('p', { class: 'note', role: 'status', 'data-controller-status': '' }), reading = h('p', { class: 'note dim', 'data-controller-reading': '' });
  const direct = h('a', { class: 'btn', 'data-nav': '', href: 'https://mrbobb808.github.io/Boatride/', target: '_blank', rel: 'noopener' }, 'Open game directly');
  const bind = (a: Action) => h('button', { type: 'button', class: 'btn key' + (waiting === a ? ' listen' : ''), 'data-nav': '', 'data-k': 'pad_' + a, onclick: () => {
    if (waiting === a) { cancelPadCapture(); rerender(); return; }
    waiting = a; rerender();
    input.capturePadButton((i) => { waiting = null; assign(a, i); rerender(); });
  } }, waiting === a ? 'Press a button' : input.padLabel(a));
  const test = () => {
    const can = input.canRumble();
    if (can === null) rumbleNote = 'Connect a controller and press any button on it first.';
    else if (!can) rumbleNote = 'This browser cannot make the controller vibrate. Safari on iPhone and iPad has not supported it so far (Safari on a Mac and Chrome do). Everything else works, and the game will rumble as soon as iOS allows it.';
    else { input.rumble(0.9, 0.9, 450, true); rumbleNote = 'Sent a half-second rumble. If you felt nothing, check that the controller is charged and that Rumble is on.'; }
    rerender();
  };
  const box = h('div', { 'data-controller-box': '' }, status, reading, h('div', { class: 'also' }, button('Check controller', () => { input.poll(); refresh(); }, { k: 'pad_check' }), direct),
    setting('Rumble', 'Shakes the controller on hits, parries, plunges, finishers, the Mantle and a boss\'s fall, where the browser can.', toggle(st.rumble, (v) => { st.rumble = v; saveSettings(); rerender(); }, 'rum', 'Rumble'), 'rum'),
    setting('Test the rumble', '', button('Test', test, { k: 'rum_test' }), 'rum_test'), rumbleNote ? h('p', { class: 'note', 'data-k': 'rum_note' }, rumbleNote) : null,
    fold('pad_help', 'Pairing, and what is fixed', false, h('p', { class: 'note' }, 'Pair in your device\'s Bluetooth settings first. On a PS5 DualSense, hold PS and Create until the light flashes. Return to the game, tap Check controller, then press ✕ / A or move the left stick.'),
      h('p', { class: 'note' }, 'Menus always use ✕ / A to confirm and ○ / B to go back. Move and aim with the left stick (up + Attack launches, down + Attack plunges); the D-pad holds quick actions. The Shadow Mantle is L3 + R3 together unless you give it a button of its own. Leave the PS / Home button alone; the iPhone uses it.')),
    h('p', { class: 'note' }, 'Press a line, then the button you want for it.'),
    h('div', { class: 'cols' }, PAD_REMAPPABLE.map((a) => setting(ACTION_LABELS[a] ?? a, '', bind(a), a))),
    setting('Reset controller buttons', '', button('Reset', () => { cancelPadCapture(); st.pad = {}; saveSettings(); rerender(); }, { k: 'pad_reset' }), 'pad_reset'));
  function refresh() {
    const messages = {
      connected: `Connected: ${prettyName(input.padName)}.`,
      waiting: 'Waiting for controller input. Press ✕ / A or move the left stick while this game is open.',
      unavailable: 'This browser does not provide controller access. Open the game directly in Safari or Chrome.',
      blocked: 'Controller access is blocked in this preview. Open the game directly in Safari or Chrome.',
      background: 'Return to this game to use your controller.',
      error: 'Controller access was interrupted. Reconnect it in Bluetooth settings, then check again.',
    };
    const text = messages[input.gamepadStatus];
    if (status.textContent !== text) status.textContent = text;
    const live = input.gamepadConnected
      ? `Left stick: X ${input.controllerX.toFixed(2)} · Y ${input.controllerY.toFixed(2)} · Last button: ${input.lastPadButton < 0 ? '—' : input.buttonName(input.lastPadButton)}`
      : 'Stick movement and button presses will appear here once detected.';
    if (reading.textContent !== live) reading.textContent = live;
    direct.style.display = input.gamepadStatus === 'blocked' || input.gamepadStatus === 'unavailable' ? '' : 'none';
    for (const a of PAD_REMAPPABLE) {
      const button = box.querySelector(`[data-k="pad_${a}"]`)!;
      const label = waiting === a ? 'Press a button' : input.padLabel(a);
      if (button.textContent !== label) button.textContent = label;
    }
  }
  refresh();
  // Keep an already-open Settings screen honest through pairing and reconnects.
  let last = 0;
  const tick = (now: number) => {
    if (!box.isConnected) return;
    if (now - last >= 120) { last = now; refresh(); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return box;
}
