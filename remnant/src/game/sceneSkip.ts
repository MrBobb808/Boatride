// Skipping a scene. A scene is a script that gives things as it goes (flags, items, quest steps, foes), so it is never
// cut short: while `sceneSkip.on` it runs to its own end with its waits cut to almost nothing and its talk passed over.
// A line that asks something still asks it. Only a host build turns it on (the Phaser build's held button,
// remnant-phaser/src/game/skipScene.ts); the original edition never does, and its scenes keep their own time.

/** Waits this short belong to loops that look again and again (a scripted walk): they keep their pace, skipped or not. */
const LOOK = 0.1;

export const sceneSkip = {
  on: false,
  /** Waits under way, each to be ended at once when the skip begins. */
  waits: new Set<() => void>(),
  /** The dialogue on screen: go past its lines to the next one that asks something, or to its end. */
  talk: null as (() => void) | null,
  begin() {
    if (this.on) return;
    this.on = true;
    for (const end of [...this.waits]) end();
    this.talk?.();
  },
  end() { this.on = false; },
};

/** A scene's wait, in seconds. */
export function sceneWait(sec: number) {
  return new Promise<void>((resolve) => {
    if (sec <= LOOK) { setTimeout(resolve, sec * 1000); return; }
    const end = () => { clearTimeout(id); sceneSkip.waits.delete(end); resolve(); };
    const id = setTimeout(end, sceneSkip.on ? 30 : sec * 1000);
    sceneSkip.waits.add(end);
  });
}
