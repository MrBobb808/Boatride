# Notes for AI coding assistants

This repository is the single source of truth for **Remnant: Ascension**.
The owner works on it with more than one assistant (Claude Code, ChatGPT and
Codex). Every change is committed here, so whichever assistant picks the work
up next starts from the latest version.

## Before you change anything

1. Pull the latest **default branch** (`claude/boat-ride-checkin-list-7hwd19`).
   It holds everything that has been merged.
2. Work on a new branch and open a pull request into the default branch. The
   owner merges it.
3. Merging deploys automatically. GitHub Actions verifies both builds, assembles `remnant/dist-pages`, and
   publishes the Phaser main game to GitHub Pages: https://mrbobb808.github.io/Boatride/.
   Installed copies on the owner's iPhone pick up the new build by themselves
   (see `remnant-phaser/src/game/update.ts`). Each build carries a readable version,
   its UTC build time as YYYY.MM.DD.HHMM (`installedVersion`, in `version.json`); the
   title screen shows it and whether the site serves a newer one. Settings shows the version and build and
   provides Check for updates, which saves and resumes the current slot.
   Explicit update navigations wait for the fresh document on slow connections;
   failed refreshes retry after a cooldown.

## Agent skills

Eleven playbooks are vendored: `gamedev` from [Serion89/gamedev](https://github.com/Serion89/gamedev) (MIT; picture the
real game, name the fault, change the least, measure from the same camera: `remnant-phaser/POLISH_PLAN.md` §27), and ten
from [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills)
(Apache-2.0), in `.claude/skills/` (Claude Code) and `.agents/skills/` (Codex and other assistants): Phaser
core, game feel, camera, saves, UI/UX, audio, performance, utility AI, asset production, and an idle economy (for the
Watch). Load the matching one before working on its topic; this file and the rules below win where they differ. Why
those ten and what the game was checked against: `remnant-phaser/POLISH_PLAN.md` §19; how to update them: the
`README.md` beside them.

## Current polish work and art

**What to build next is `remnant-phaser/NEXT_PLAN.md`** (10 November 2026): the audit, the phases in order (saves that
cannot be lost, faster tests, one Day for every mode, the Refiner's Fire, the Horde between runs, gear, the Watch's
tower) and the questions for the owner with their defaults. Take its first unticked phase.

Claude Code does the game changes, following `remnant-phaser/POLISH_PLAN.md`.
That plan covers combat, sound, abilities, the archer's kit and
transformation, and selling, salvage, the store and crafting. ChatGPT
generates art into `remnant-phaser/art/`. `art/ART_DIRECTION.md` says what it must look
like (made in families, each from an approved seed), `art/REQUESTS.md` what to make, and `art/README.md` how to store
it and record it in `art/manifest.json`; `art/tools/review.py` checks it before use. `art/GEMINI_PROMPTS.md` is the same list as ready-to-paste prompts for Gemini's image
model (sprites on flat magenta, effects on black, keyed out by Claude).
Never ship files from `art/incoming/` directly.

## What is in the repository

| Path | What it is |
|---|---|
| `remnant/` | Shared gameplay, story, art and original engine; the original edition is preserved at `/Boatride/classic/`. |
| `index.html`, `README.md` (root) | **Gangway**, a separate single-file boat-ride check-in app. Leave these alone unless asked. |
| `remnant-phaser/` | The Phaser 4 main game at https://mrbobb808.github.io/Boatride/ (also `/phaser/`). Read `remnant-phaser/PORTING.md` (status checklist and conventions) before working on it. It runs the original's boss and foe modules from `remnant/src` through its classic layer, so a change to those modules (or to the engine services they import) changes both builds: run `npm run build` and the scripts in `remnant-phaser/scripts` too. |
| `.github/workflows/remnant-pages.yml` | Builds both on every push. It deploys to Pages from the default branch only. |

## The game at a glance (`remnant/`)

- **Stack:** TypeScript (strict) and Vite. It uses no game engine and has no
  image or audio assets: every character, room, effect, sound and piece of
  music is generated in code (Canvas 2D and Web Audio). The one exception is
  the optional song layer below: recorded songs in `public/music/`.
- **Commands:**
  - `cd remnant && npm install`
  - `npm run dev`: a dev server on port 5173. Add `?debug` to the URL for
    `window.__remnant`, which provides `warp`, `give`, `god`, `flag`, `echo`
    and `level`. Add `?debug&autostart` to skip the title screen.
  - `npm run build`: type-checks, then writes `dist/` (the Pages site) and
    `dist-artifact/remnant.html` (a wrapper-free copy for claude.ai previews).
- **Chapters:**
  - I, *The Ashen Village*: `game/rooms.ts` and `game/story.ts`.
  - II, *The Tower of Shinar*: `game/rooms2.ts` and `game/story2.ts`.
  - III, *The Valley of Bones*: `game/rooms3.ts` and `game/story3.ts`.
  - IV, *The Plain of Dura*: `game/rooms4.ts` and `game/story4.ts`. Its art
    is in `render/env4.ts`.
  - V, *The Writing on the Wall* (Daniel 5): `game/rooms5.ts` and
    `game/story5.ts`. Its art is in `render/env5.ts`; the writing on the
    banquet-hall wall is driven through `game/writing.ts`.
  - VI, *The Prince of Persia* (Daniel 10): `game/rooms6.ts` and
    `game/story6.ts`. Its art is in `render/env6.ts`. Fallen angels appear
    as "princes" over kingdoms and domains (the game's monarchs): the
    Prince of the Storm and the prince of the kingdom of Persia. Elior
    withstands them; he does not cast the great prince down (Michael's
    light does, Daniel 10:13).
  - VII–IX, the Fallen Crowns, and X, *The Prince of Grecia* (Daniel 8 and
    10:20): `game/fallenChapters.ts` (`FALLEN_CHAPTERS`, room builder and the
    `DRESS` table) and `game/fallenStory.ts`. Chapter X's coast, Sunken Temple
    and Drowned Library are drawn by `render/envGrecia.ts`; its rescued
    survivor is Hanan from Chapter VI.
  - XI, *The Gods of the Nations* (Psalm 96:5): the same builder and story
    (`n: 11`), dressed by hand (`DRESS`) under its own red, smoking sky (`render/envNations.ts`, XI to XIII). Its rooms hold a second
    rank of foes and elites (`horde()`), its curve row is a third harder than
    X's, and two altars (Baal's, Dagon's) seal the throne. Micaiah is rescued
    from the Valley of Hinnom.
  - XII, *The Time of Trouble* (Daniel 11:36–12:13): the same builder and
    story (`n: 12`), dressed by hand under grey rain with one pale break. Its rooms hold a
    fuller host (`trouble()`), its curve row is about a quarter harder than
    XI's, and two standards (the Chariots', the Horsemen's) seal the palace.
    Shira, keeper of the book of names, is rescued from the Field of the
    Sleepers.
  - XIII, *The Stones of Fire* (Ezekiel 26–28): the same builder and story
    (`n: 13`), dressed by hand (`DRESS`) as a lit merchant city at dusk. The people the king's host carried off were sold in the
    fairs of Tyrus. A hired host (`tyre()`), a curve row above XII's, and two
    fetters (the Fairs', the Storehouse's) seal the prince's seat. Keziah, who
    kept the market's tally, is rescued from the Holds of Tarshish.
  - XIV, *The Day of Gog* (Ezekiel 38–39, then 47): its own rooms (`game/rooms14.ts`, 26 rooms in five acts: the
    unwalled villages, the north parts, the great shaking, the valley of Hamongog, the river), story
    (`game/story14.ts`) and art (`render/env14.ts`: four lands, `unwalled`, `host`, `shaking`, `river`, each with
    moods chosen by room seed). Gog's host comes out of the north against villages without walls; the LORD answers
    on the mountains with a shaking and hail, fire and brimstone (38:22), and Elior only withstands. Then the
    waters from under the threshold heal the sea. Its three fights are the bosses below (`FIGHTS` in the story); the set
    pieces are below. Begun from XIII's end card or Journey on. Set pieces (`game/setpieces14.ts`, wired in
    `story14.ts`): the Dust Road's riders' wall (a flight to the cave, slower than Elior's run), the Aftershocks after
    the shaking, the brothers' Feud in Hamongog's approach, and the hill-villagers to send to the cave (`s_villagers`).
    After the chapter the sea's east door opens on the Marshes Given to Salt (Ezekiel 47:11), an optional fight with
    the Warden of the Salt (`game/bosses14d.ts`, `salt_warden`; it leaves the quest alone and pays the Salt of the
    Covenant). Verified by `remnant-phaser/scripts/ch14.mjs`, `ch14-setpieces.mjs` and `ch14-salt.mjs`. Every way through
    its rooms, both directions, is a plain jump's (a one-way ledge three rows up at most, a wall four, a gap four): check a
    changed room with `remnant-phaser/scripts/ch14-walls.mjs`, which searches the tiles (`reach.mjs`) and plays the way.
  - `game/chapters.ts` lists the chapters for chapter select (`ui/chapters.ts`). In
    the Phaser build a finished chapter can be replayed (`chapterReplay`,
    `PhaserSave.replay`): its bosses and commanders stand again, matched to
    the hero, and once-only rewards stay once-only. Verified by
    `remnant-phaser/scripts/replay.mjs`.
    and starts training (the Trial of the Remnant from the menu).
- **Bosses:**
  - `game/boss.ts`: the Gilded Idol.
  - `game/bosses2.ts`: the Gatekeeper and the Crimson Marshal.
  - `game/bosses3.ts`: the Locust King.
  - `game/bosses4.ts`: the Image of Gold.
  - `game/bosses5.ts`: the Weigher.
  - `game/bosses6.ts`: the Prince of the Power of the Air (storm) and the
    Prince of the Kingdom of Persia (with the Twenty-First Day phase).
  - `game/bosses10.ts`: the Prince of Grecia (the he-goat of Daniel 8: a
    charging great horn, then four horns toward the four winds).
  - `game/bosses11.ts`: the Gods of the Nations, one encounter in three gods,
    each stronger than Elior and each calling servants: Dagon (trident, the
    tide along the floor), Molech (burning blade, fire marks, flame waves),
    Baal (storm spear, chained lightning, steps behind Elior). Fire from
    heaven ends it (1 Kings 18:38); Elior only withstands. Verified by
    `remnant-phaser/scripts/gods.mjs`.
  - `game/bosses12.ts`: the King of the North, one king in three movements
    with his horsemen: the Whirlwind (a low spin across the floor, combos, a
    slam), the Overflow (floods; the tidings out of the north and the east:
    marked arrows and a low volley) and the Fury (he grows; three dashes).
    At his end none helps him (Daniel 11:45) and Michael stands up (12:1);
    Elior only withstands. Verified by `remnant-phaser/scripts/north.mjs`.
  - `game/bosses13.ts`: the Prince of Tyrus, one prince in three movements.
    He reads Elior: the same kind of blow (quick, heavy, the chains
    (`HitInfo.tag`), or abilities) landed three or four times running is
    turned aside until the attack changes, and a different blow breaks the
    read. The Covering: nine stones blunt every blow and are struck off one
    by one until he kneels; the stones of fire; his brightness. The Fire from
    the Midst: he burns and his health falls by itself (Ezekiel 28:18); the
    fetters bind him (Psalm 149:8). Elior only withstands. Verified by
    `remnant-phaser/scripts/tyrus.mjs`.
  - `game/bosses14.ts`, `bosses14b.ts`, `bosses14c.ts`: Chapter XIV's three. The princes of Meshech and Tubal are one
    encounter with one life and two hittable bodies (`Tubal14` forwards every blow to Meshech's `takeHit`): Meshech's
    shield wall turns a blow from the front aside (behind and heavy blows get through), his charge ends against a wall
    and daze him; Tubal shoots from heights, then comes down (dash, fan, forge fire, leaps); a poise broken on one
    kneels both. The Engine of the North (a tower on wheels): the ram (dodge or parry), the roll (it kneels against the
    wall), pots, volley, the door; it burns, then its deck falls in, then the ground shakes. Gog (`GogPrince`): four
    movements (the chief prince; a cloud that cannot be struck; every man's sword against his brother, where his bands
    fight at the walls and he takes a third more; then no blow takes his last tenth and Elior only withstands the hail
    and fire on marked ground until the sky answers). `Prince14` is their shared humanoid base (marks, ghosts, host).
    The mountain's sky is torn only while `skyState.torn` (render/env14.ts). Verified by
    `remnant-phaser/scripts/ch14-bosses.mjs`.
  - `game/difficulty.ts`: Settings → Game → Boss difficulty (Normal,
    Hard by default, Merciless) scales every boss's health, damage and tempo.
  - `game/curve.ts`: one table per chapter of the level a straight-through
    player arrives at, foe health/damage/XP and the Fallen Crown bosses'
    health and blow. Below the arrival level XP comes faster (catch-up).
    `scripts/curve-onboarding.mjs` fights VII–IX on Hard at those levels.
  - `game/might.ts`: foes and bosses answer the hero in play. Past the level
    a player leaves a chapter with (not in the Trial, which grows by its
    rounds), their health follows
    a balanced build's blow and their damage its toughness (×0.9 in log).
    `xpToNext` (game/data.ts) is the story's curve through level 70, then
    steepens (×46 at 400); the Trial pays by `trialXpUnit`, which grows only
    as the square root of that.
- **Combat:**
  - `game/player.ts`: the player.
  - `game/weapons.ts`: movesets and animation clips.
  - `game/finishers.ts`: randomized slow-motion executions and kill cams.
  - `game/progression.ts`: weapon mastery (ten ranks per family), the armor sets and contracts, and the Bestiary's
    hunter's mark (`huntBonus`: a kind slain 25/100/300 times takes 3/6/10% more, applied in `Enemy.takeHit`).
    Verified by `remnant-phaser/scripts/mastery.mjs`.
  - `game/power.ts`: power tiers by level, weapon elements, and the
    Sovereign form at level 100.
  - `game/mantle.ts`: the Shadow Mantle transformation (from level 25):
    its gauge, the transformation sequence, the form's effects and look.
- **Enemies:**
  - `game/enemies.ts`: the base enemy class and Chapter I foes.
  - `game/tanks.ts`: brute, bulwark and knight.
  - `game/locusts.ts`: drone and soldier.
  - `game/babylon.ts`: Brazen Lion and Chaldean Fire-Priest.
  - `game/feast.ts`: Vessel Wraith and Scribe of the Veil.
  - `game/princes.ts`: Undying Host (rises again unless finished) and Fallen
    Gale (a lightning flier).
  - `game/fallenFoes.ts`: the VII–IX signature foes: Antlered Stalker
    (marked pounce, parryable two-hit rake), Swarm Carrier (drifting swarm
    clouds, spore burst on death) and Slag Golem (armoured front, slam with a
    jumpable fire wave, exposed core). Verified by `scripts/fallen-foes.mjs`.
  - `game/hostFoes.ts`: Chapter XIV's host: Rider (rears, then charges), Standard-Bearer (rallies the foes near it;
    its fall unsteadies them) and Sapper (an archer that lobs pots of fire). Verified by
    `remnant-phaser/scripts/ch14-setpieces.mjs`.
- **Echoes** (purified allies): `game/echoes.ts` holds the kits, `game/data.ts`
  the species.
  - **Squad control:** the command wheel (`ui/ui.ts`, `openWheel`) has a
    Summon page (One / Two / Squad / All, `World.setSummon` and
    `summonList`; save fields `summonPreset`, `squadPick`) and an Orders page
    (Guard / Hunt / Flank / Hold / Focus for every Echo out, or "Each Echo…"
    for one at a time and the squad picks). Orders live on `EchoInst.order`
    and drive targeting and movement in `EchoUnit.chooseTarget` / `standX`:
    each order is a row of weights over scored foes (`ORDER_WEIGHTS`, `scoreFoe`,
    `game/utility.ts`, `World.bestEnemy`), with a bonus for the foe it is on so
    near-ties do not flip it (POLISH_PLAN §19 phase 4).
    Flank blows to a foe's back hit harder; guards earn XP from blows taken.
  - **Called, never automatic:** Echoes appear only when called (the wheel,
    the ECHOES button, a summon preset); `flags.army_out === true` then keeps
    them along through doors until dismissed. Story beats, purifications and
    level-ups never call them out on their own. Foes slain in the Shadow Mantle
    or the Sovereign form rise as shadow allies only with Settings → Shadow
    allies on (`settings.shadowAllies`, off by default; `riseAsShadow`).
  - **The AI partner** (Phaser build, `remnant-phaser/src/game/partner.ts`):
    the hero you are not playing, called from the wheel, fights beside you as
    an Echo underneath (`EchoUnit.power` / `maxHealth` hooks carry its own
    numbers). The partner or the Echoes, never both.
  - **Choosing and the bond:** `leadEcho` (game/state.ts) puts one Echo at
    the head of the lineup and calls it out alone: the Echoes page's "Fight
    beside me", and in the Phaser build the wheel's Summon → Choose one….
    `echoBond` gives one Echo alone +80% attack and +50% health; as one of
    two, half that; in a larger line, none. `setSummon` refreshes the Echoes'
    stats so the bond follows the preset.
  - **Swap:** `World.switchSupport` trades places with `World.swapPick`
    (nearest Echo in the aimed direction, marked by a gold chevron). The Echo
    takes over Elior's foe (`EchoUnit.takeOver`) and Elior's next blow within
    0.9 s lands harder (`Player.swapStrikeT`).
- **Saves:**
  - `game/save.ts` keeps three local slots.
  - `game/cloud.ts` mirrors saves to a private cloud copy when the game runs
    inside a claude.ai preview.
  - There is autosave every 30 seconds and whenever the app is hidden.
  - Death respawns the player at the doorway of the current room.
- **Swimming:** `game/water.ts` marks deep water, currents and air bells
  (`prepareWater` on room load), `game/swim.ts` is the swim state (breath
  ring, dives, muffled sound) and `render/underwater.ts` draws it. Chapter X's
  Sunken Temple and Drowned Library are flooded; eels live there.
- **Remnant's Rest** (`remnant_rest`): the survivor settlement grows by tier
  from people rescued and chapters finished (`game/settlement.ts`,
  `game/restRoom.ts`, `render/envRest.ts`, `ui/settlement.ts`).
- **Store and economy:** `game/economy.ts` is Ilan's store and salvage.
  - Selling pays silver and materials, and Epic gear and up also pays Relic Shards (`relic_dust`). Dov dismantles for double materials. Locks are `SaveData.locked`. Choose junk and session-only buyback are there too.
  - The stock turns over each local day: three featured `curio_*` items scaled to the chapter, supplies, Balm vials, elixirs, the classic gear, tomes once per chapter, dyed capes and the Sealed Satchel. Purchases are recorded in `SaveData.store`.
  - Elixirs are timed buffs on the playtime clock (`game/elixirs.ts`, `SaveData.elixir`, folded in by `derive`).
  - Elixirs, Balm vials, tomes and the Sealed Satchel go into the pack when bought or brewed (`SaveData.pack`, `PACK`, `stow` and `usePack` in `game/economy.ts`). They are used from the pause menu's Pack → Items; a tome can be read by any of the four heroes for that hero's own points (`readers`, `readerHooks` in `state.ts`). Pack → Gear lists each hero's gear with Equip, opening on the hero in play.
  - The curios add four mods: `barter`, `salvage`, `mantleGain` and `parryHeal`.
  - The screens: `ui/trade.ts` (Buy, Sell, Buy back and Dov's Dismantle: pieces are ticked and go together; a sale with a Rare piece or better, or of more than buy back holds, asks twice, and dismantling always does), `ui/forge.ts` (Temper, Imprint, Reforge), `ui/crafting.ts`, `ui/pack.ts`. Pack → Store is closed during fights; locks are set in Pack → Gear or on Equipment.
  - Capes show on Elior in the Phaser build: `fighterRig.ts` dyes the cape when it bakes the sprite sheet.
  - Tirzah's gear (bows, quivers, daggers, hoods, garbs, amulets, charms) lives in the same `ITEMS` table with her own `ArcherSlot`s; Elior's `SLOTS` never take it. Her level, points, tree and gear are the optional `SaveData.archer`, used only by the Phaser build (`remnant-phaser/src/game/archer.ts`); `isWorn` covers both heroes.
  - Dov's Reforge tab (`game/reforge.ts`): re-rolls one rolled line of a piece within its own range for silver and Relic Shards, shows where the line sits and the chance of a better roll, and never makes a line worse. Verified by `remnant-phaser/scripts/reforge.mjs`.
  - Verified by `remnant-phaser/scripts/economy.mjs`.
- **Legendary Powers:** `game/legendary.ts` holds seventeen powers carried one per gear piece (`ItemInst.legend`):
  seven for Elior, five for Tirzah, two each for Uri and Barak (Phaser build: Coals of Juniper, Kindled Heart; the
  Returning Bolt, the Field of Static), Brimstone for any hero. Uri and Barak wear Elior's kinds of gear (their own
  pieces, `PhaserSave.kits`), and his powers act for them too where their blows reach the same hooks
  (`legendActsFor`). Only the hero in play's worn gear counts. Bosses always drop a legendary piece, elites often,
  chests sometimes, foes rarely; the Horde's monarchs and every fifth Trial wave too; a drop of Elior's kinds rolls
  Uri's or Barak's powers while he fights (`setLegendWearer`, `dropHero`), and the Chronicle's piece rolls for a hero
  the player uses (`giveLegend` in `day.ts`). Breaking one down writes its power into the Codex (`SaveData.codex`);
  Dov's Imprint tab puts a learned power on other gear. The effects are the Phaser build's
  (`remnant-phaser/src/game/legends.ts`). Ranks (`game/legendRanks.ts`, `SaveData.codexRank`): each further piece of a
  learned power broken down deepens it, to rank III, on every piece that carries it: rank II ×1.15 damage, rank III
  ×1.3 or a change in how it works (`RANK_III_CHANGE`; the Chariot's road slows, the swords cut arrows). A piece
  teaches once (`ItemInst.taught`: sold and bought back, or imprinted, it deepens nothing). Drops lean to powers not
  yet learned, then to ones below rank III. The Phaser build shows them all in Collection → Codex
  (`codexMenu.ts`). Verified by `remnant-phaser/scripts/legends.mjs`.
- **Gear that keeps pace:** `game/loot.ts` (`rollGear(minBoost, at?)`): with a depth (`GearDepth`: the hero in play's
  level and the chapter) a drop's Power is `gearPower` (Tirzah's `archerLootPower` is the same numbers), the pool widens
  with the chapter (plain pieces only, never a keepsake), rarity rises a step at VI and XI and reaches Covenant from VII.
  Without one it is the original's roll. The Phaser build passes `World.gearDepth()` (the room's chapter; the Trial's
  arena counts five rounds a chapter, the Wilderness the furthest chapter reached) and the Horde's stage + 1; the
  shared Trial's round prize does too. Uri's and Barak's own levels set what falls for them. Hero lines
  (`game/perks.ts`, `ItemInst.perk`, optional): an Epic or better drop sometimes carries one that only one kit reads
  (`remnant-phaser/src/game/gearPerks.ts`: Forked, Chain Lightning leaps once more, two at most; Banked, Uri's Heat
  cools a fifth slower; Keen, Tirzah's piercing shot passes one more foe). Ilan's store stocks to XIV (prices never
  fall past X). Verified by `remnant-phaser/scripts/gear-pace.mjs`.
- **Trials of Valor and the daily challenge:** `game/valor.ts` holds the
  trophies (a boss trophy and a flawless title/cape per boss) and
  `game/daily.ts` one seeded ten-wave Trial run per day with its own board.
  Valor is in the pause menu's Collection section; the daily challenge is in
  Journey → Modes (`ui/modes.ts`; its board and result card `ui/daily.ts`).
- **Smoothness:** `game/roomPrep.ts` bakes the rooms behind the doors in idle
  time so doors are instant; `core/frameBudget.ts` steps quality down only on
  sustained load. Touch controls can be moved and resized
  (`ui/touchEditor.ts`); `core/haptics.ts` handles vibration.
- **Music and staging:** `audio/music.ts` scores every chapter; bosses call
  `music.bossPhase(n)` to layer their tracks. `game/cinema.ts` is the
  awaitable cutscene toolkit (camera pans, letterbox bars, title cards),
  `render/portraits.ts` draws dialogue busts and `game/recap.ts` shows a
  "Previously…" card on resume. Verified by `scripts/audio-cinema.mjs`.
- **Songs:** chapter songs made in Suno play over the generated score
  (`audio/songs.ts`). The plan, with every song's Suno style, lyrics and the
  music keys it covers, is `soundtrack/songs.json`; `SOUNDTRACK.md` is
  generated from it (`node scripts/soundtrack-doc.mjs`). Files go in
  `public/music/<id>.mp3` through `node scripts/add-songs.mjs <downloads>`,
  which matches Suno's file names and levels the loudness (needs ffmpeg), or
  `node scripts/suno-links.mjs <notes>` for Suno share links (needs network
  access to suno.com and *.suno.ai). Every song has a code (R01–R24) that its
  Suno title ends in, so a link or a file names its song. A
  chapter's vocal song plays once per session where it is mapped, then its
  instrumental loops; bosses keep the adaptive score; a missing file falls back
  to the score. The service worker keeps songs in a `remnant-music` cache that
  updates leave alone. Settings → Sound → Soundtrack (Songs / Score only) and
  Sung songs. Verified by `scripts/soundtrack.mjs` and
  `scripts/soundtrack.test.mjs`.
- **Menus and first-time flow:** the pause menu (`ui/menus.ts`, whose head says which file holds which page) has six
  sections with tabs: Journey, Heroes, Echoes, Pack, Collection, Settings; the stalls are `ui/stall.ts`, the altar
  `ui/altar.ts`. Most pages are a list and its dock (`listPage`, `dock` in `ui/page.ts`). Heroes has one set of pages for every hero (`ui/heroPages.ts`, drawn from a `HeroDef`:
  Elior's is `ui/eliorHero.ts`; the Phaser build adds the other three with `addHero` in
  `remnant-phaser/src/game/heroMenus.ts`), with a hero switcher when there is more than one. Page ids (`equipment`,
  `tz_equipment`, `psalms`, `progression`) are what `openMenu` takes. Build pages from `ui/kit.ts` and `kit.css`, write
  every number with `core/fmt.ts`, draw icons from `ui/iconPaths.ts`, and take colours and sizes from `ui/tokens.css`. See
  PORTING.md, "The menus". Verified by `remnant-phaser/scripts/menu-fit.mjs`, `menu-care.mjs`, `menu-pad.mjs` and `hero-gear.mjs`.
  Menus are layers (`pushLayer`, `ui/dom.ts`) that a controller or the keys work: a
  focused control, the d-pad, ✕/○; a layer may name its own controls (`nav`). A page scrolls by the focus moving, so
  rows that only say something carry `data-nav` and `tabindex` too. The
  Phaser build's home screen and Watch are layers too, and Settings → Text size
  scales their text (`--fs-k`; Normal, Large, Extra large, Largest ×1.5; POLISH_PLAN §19 phases 5 and 8,
  `scripts/pad-menus.mjs`, `scripts/text-size.mjs`: every page must fit an iPhone SE at Largest).
  `ui/coach.ts` shows optional one-time coaching cards (`SaveData.coached`)
  and `ui/statTips.ts` explains every stat on hover or long-press.
- **Outside the menus:** `ui/runPage.ts` with `cards.css` builds what stands over the game on the menus' own parts: a full
  page or a card with a head and foot that stay (`sheet`), a thing at a price (`offer`), a tick (`tickRow`), a question
  (`ask`) and the end of a run (`resultPage`). The well, the camp, level-ups, blessings, the fall, chapter ends and every
  result use them; a new one should too. One that opens by itself (a level, a blessing, Take heart, the end of a run) is
  `sudden`: it lets the fight's own presses by until the hands settle, since jump is confirm and dodge is back. Toasts, banners, hints and captions are `ui/ui.ts`'s for both editions; news
  never covers what a page asks, and what goes for good is pressed twice (`twice`; PORTING.md, "The menus").
  Verified by `remnant-phaser/scripts/sudden.mjs`.
- **The HUD (Phaser build):** `remnant-phaser/src/scenes/Hud.ts` with `src/game/hud/` (`kit.ts` plates, colours, faces;
  `touchPlan.ts` the buttons' places and the upright control deck; `wheel.ts` the command wheel). Show only what matters
  now; redraw only when a value changes. A button's look is decided in one place (`drawButtons`). `settings.touchPlan`:
  a player who had moved a button keeps the old places (`'classic'`). Heights are the camera's, never the window's:
  upright the world ends where the deck begins (`hudBoxes.deck`). Verified by `scripts/hud-layout.mjs`.
- **Nothing is drawn behind a menu (Phaser build):** `remnant-phaser/src/game/still.ts` holds the last picture while a page
  or a dimmed card is the top layer. A new screen gets this by being a layer (`pushLayer`) with the class `full`, `menu`
  or `dim`. Verified by `scripts/menu-cost.mjs`.
- **Guidance:** `game/guide.ts` maps quest stages to targets and draws the
  golden objective marker. Chapters register their objectives with
  `registerGuide(objective, journey)`; the "journey on" altar hints are
  checked only after every chapter's objective, so a finished chapter never
  hides the one under way. In VII–X the marker leads to each of the two
  objectives that unseal the throne (with a count), then to the boss; the
  ridge says what is left when the throne is still sealed.
  The Phaser build adds a trail of light toward the goal, an edge arrow when
  it is off screen, and an objective chip that opens a "what now?" card (O on
  a keyboard) with the steps to the boss (POLISH_PLAN §12e).
- **Pixel art:** Settings → Art style (default Pixel) draws the world at one
  pixel per world unit and scales it up hard-edged (`Renderer.world`,
  `Renderer.present`). Characters come from two sources:
  - Elior and the foes and Echoes that have sheets use the PNG sprite atlases
    (`render/heroSprites.ts`, `render/creatureSprites.ts`; see
    `SPRITE_ART.md` and `ELIOR_UPGRADE.md`).
  - Every other humanoid that reaches `drawHumanoid` (NPCs, Echoes and foes
    without a sheet, human-sized bosses, Elior when his atlas cannot show his
    gear) is painted pixel by pixel from its skeleton by
    `render/pixelHero.ts`. See `PIXEL_ART.md`.
  World drawing must use `r.bw`/`r.bh` (the world target); the HUD uses
  `r.px` and CSS pixels; `r.cw`/`r.ch` is the screen canvas.
- **UI:** `ui/` holds the HUD, menus, touch controls, dialogue and title
  screen.
  - In a boss (or elite) fight on a phone, `ui/hud.ts` (the original
    edition's HUD) puts the boss bar in its own lane between Elior's column
    and the minimap and hides the room name and objective; `hudBoxes` records
    the boxes for `remnant/scripts/hud-layout.mjs`.
  - `ui/island.ts` draws game status around the Dynamic Island in landscape
    (add `?island=left`, or `?island=compact` / `?island=classic`, to the URL
    to preview it on a desktop). Settings → Island size fits it to the iPhone
    18 Pro's smaller island (default) or the 14–17 Pro's, with a length
    slider; on the small island the Echo count and Mantle gauge bud off as
    pods, a boss's life rings the island, and big moments send a ripple.

## Rules to keep

- **Scripture:** quote the King James Version word for word, and always cite
  the reference (for example "Ezekiel 37:10 (KJV)"). Song lyrics follow the same
  rule: any scripture they sing is KJV word for word, listed under the song's
  `scripture` in `soundtrack/songs.json`. Everything else is
  original fiction. Elior stays human, and Echoes are cleansed battle-imprints,
  not souls.
- **Saves:** players have real progress.
  - Never break `SaveData` compatibility.
  - Add new fields as optional and fill them in `migrateSave` (`game/state.ts`)
    or `migrate` (`game/save.ts`).
  - Phaser build: every way a journey comes into play (the home screen, a slot or a code from the menu) goes through
    `settle` in `remnant-phaser/src/game/save.ts`; put a new repair there.
  - Phaser build: every write keeps the save it replaces under `<key>.bak`, and a save that will not read is
    replaced by it on load (`remnant-phaser/src/game/saveGuard.ts`); damaged amounts are repaired, never refused
    (`settle` in `src/game/save.ts`, `migrateWatch`).
  - Phaser build: a player can take everything off the device and bring it back (`src/game/backup.ts`,
    `backupUi.ts`): Settings → Save → Back up my journey / Restore from a backup (also on the home screen) / Undo the
    last restore. A new storage key that holds progress must be covered by `collect` (its own keys begin
    `remnant-phaser.`; the boards are `remnant.<name>.v1`). Verified by `scripts/backup.mjs`.
- **Volume sliders** (settings v5): the mixer squares each slider (`applyVolumes` in `audio/audio.ts`) so its travel
  sounds even; v5 moved saved sliders to their square roots once, keeping everyone's loudness. Change both settings
  files together (`remnant/src/core/settings.ts` and the Phaser build's `src/classic/shim/settings.ts`).
- **Feel (Phaser build):** `remnant-phaser/src/game/feel.ts` gives each scene's camera a smooth trauma shake (call
  `camera.shake(ms, intensity)` as before), a follow that blends the same at 60 and 120 Hz, and shared blow
  weights (`TIERS`, `impact`) for the Watch and the Horde. The main game keeps its steady camera: ordinary blows
  never shake it (`World.shake`). Verified by `scripts/feel.mjs`.
- **Motion (Phaser build):** the bodies step a whole number of times a frame at 60 and 120 Hz (`PHYS_FPS` in
  `scenes/World.ts`: 120 real steps a second at the game's pace; at 96 one frame in five of a 120 Hz phone stood
  still). The fighter atlases carry link frames (`a>b:i` in `game/actionArt.ts`) so a chained cut, the first stride, a
  stop and a turn at speed (`skid`) flow instead of snapping to the stance; a new chain or branch adds its pair to
  `linkPairs`. See PORTING.md, "Motion that flows". Verified by `scripts/animation-motion.mjs`.
- **Swift (Phaser build):** the fast roguelite overhaul (`remnant-phaser/POLISH_PLAN.md` §22). Phase 1, the feel, in
  every mode and for every hero (`remnant-phaser/src/game/swift.ts`, `SWIFT`): full run in a few frames on the ground
  and in the air (top speed and jump height unchanged, so the gated ledges stay gated), a roll that cancels any blow
  from its first frame (the parry still waits for the cancel point) and rolls on into another after 0.2 s, the vault
  onto a ledge within 13 px of the feet (`Player.vault`), and the rally (`Rally`, `Player.rallyHit`): a foe's blow
  shows as a warm band on the health bar that every blow landed through `World.heroHit` wins back in part; it holds
  1 s, then drains over 3 s; hazards and guarded blows leave none. The honest roll (`RollChain` in swift.ts): a roll
  begun within 0.6 s of the last one's end is untouchable only for 0.12 s, a third for 0.06 s (the first keeps 0.28 s);
  the Flame Dash and the Lightning Step chain the same way; Settings → Access → Forgiving rolls
  (`settings.forgivingRolls`, both settings files) keeps every roll whole. Verified by `scripts/swift.mjs`. Style that pays
  (§22): a foe's blow through a roll's untouchable frames (the air dash, Uri's Flame Dash and the Lightning Step too)
  is a Close Call (`Player.evaded`, `CLOSE_CALL`): a short slow-down (none with Reduce motion or Screen shake off), the
  Rally band refilled and the next blow within 0.8 s ×1.5. Each style rank (`style.ts`, `STYLE_PAY`) wins back more
  of the Rally and fills the form's gauge faster (×1.6 and ×1.36 at SSS); Uri's casts and Barak's storm moves each
  count as their own move. Verified by `scripts/style-pays.mjs`.
- **Standing out (Phaser build):** the hero and every foe have a thin light from behind, stronger in dark rooms, and a
  shadow under standing feet (`remnant-phaser/src/game/standOut.ts`, the shared `render/stand.ts`; Settings → Backlight). A
  foe's strike picture is up exactly while its blow is live (`LANDS` in `render/spriteMotion.ts`; a new blow needs its row).
  `scripts/shots.mjs` photographs all 130 rooms and measures how well figures stand out; run it before and after a change
  to how rooms look. Verified by `scripts/foe-motion.mjs`.
- **Recorded sound (Phaser build):** CC0 clips over the generated effects (`remnant-phaser/src/game/recorded.ts`; Settings →
  Audio → Effects: Recorded or Classic); credits in `art/incoming/cc0/sound/CREDITS.md`. Verified by
  `scripts/recorded-sound.mjs`.
- **Readable crowds:** at most three foes wind up or strike at the hero at once (two on Normal; the shared
  `remnant/src/game/foeTokens.ts`, run by the `Enemy` base in `game/enemies.ts`, so the original edition too); the rest
  hold their swing (`waiting`) and keep a short distance. Bosses and their adds are exempt (`foeTokens.exempt`, set by
  the Phaser World). In the Phaser build a ranged foe winding up out of view (`Enemy.aiming()`) shows a red wedge at
  the screen's edge (`Hud.drawThreatPips`). New tells take their colours from `src/game/tells.ts`. Verified by
  `scripts/crowds.mjs`.
- **Marks:** visible traits on elites (`remnant/src/game/affixes.ts`; `markFoe`, `markElite`, `markRoom`, `rollMark(random,
  kind?)`, one draw of the function given), each a pip of its own shape and named once (`SaveData.coached`). Warded turns
  aside shots and casts struck from further than `WARD_GAP` (`fromRange` says how that is decided; Uri's Geyser and
  Pillar come up under it); Stone-skinned takes a quarter of a quick blow until a heavy one or a chain's last cracks it
  (`HitInfo.cracks`: a new move that its hero counts as heavy must set it); Kindled's swing leaves a pooled line of fire;
  Rallying is the Standard-Bearer's `Rally`. Refused by bosses, foes that leave an Echo and foes with a story name. Used
  by Extreme Survival's elites from round 6 (`marksHost.extreme`, set by the Phaser build only), the Fire's Elites
  Marked and the Wilderness (`rollEliteMarks`); `?debug`: `__remnant.marks.spawn('warded', 'soldier')`. Verified by `remnant-phaser/scripts/marks.mjs`.
- **Performance (Phaser build):** measure before changing anything (POLISH_PLAN §19 phase 6): `scripts/perf.mjs`
  profiles the busiest scenes headless, and Settings → Show frame rate (`src/game/perfMeter.ts`) reads the frame and
  the script's share of it on the iPhone itself (headless Chromium's GPU is software, so only the device can say
  what its GPU costs).
- **One bad frame (Phaser build):** `remnant-phaser/src/game/frameGuard.ts` catches an error thrown in a scene's step
  or in the frame (the undrawn one behind a menu, `still.ts`, too), reports it once as an uncaught one and lets the
  next frame come: Phaser asks for the next frame only after this one returns, so one error used to freeze the game
  for good. Verified by `scripts/frame-guard.mjs`.
- **First screen (Phaser build):** `main.ts` registers only Boot and Title; the journey (World with its Hud), the Horde
  and the Watch are their own chunks, loaded by `src/game/scenes.ts` (`startScene`, never `scene.start` for those) and
  warmed while the home screen idles so they are cached offline. Phaser (4.3) is compiled from its own source without World3D or Matter (`leanPhaser` in `vite.config.ts`, POLISH_PLAN §21): import it only as `import Phaser from 'phaser'`, and use no 3D or Matter. Keep the first screen's imports light: a helper the
  home screen needs goes in a small module (`ui/textSize.ts`, `game/rushKeys.ts`, `game/bossFrames.ts`), not in
  menus or boss code, and what it asks of the rooms goes through `game/roomFacts.ts` (`node scripts/room-index.mjs --write`
  after a room is added or renamed). Only `ui/tokens.css` is loaded there; the menus' styles come with the journey.
  `scripts/first-screen.mjs` fails past 2.28 MB, styles counted (Phaser alone is 1.37 MB).
- **Colour vision:** Settings → Access → Colour vision (`settings.colorVision`: Off, Protanopia, Deuteranopia,
  Tritanopia) corrects the colours each kind of colour blindness confuses, one 3×3 matrix (`ui/colorVision.ts`). The
  Phaser build makes it the last camera filter of every running scene (`remnant-phaser/src/game/colorVision.ts`) and an
  SVG filter on the menus; the original filters its page. Verified by `scripts/color-vision.mjs`.
- **Lighting:** Settings → Lighting (`settings.lighting`, dramatic by
  default) scales a dim room's darkness in `render/lighting.ts`
  (`lightingLevel`); daylight is untouched.
- **Weather (Phaser build):** `remnant-phaser/src/game/atmosphere.ts` adds
  storms with lightning, fog, ash and ember gusts, and light shafts with motes
  by biome over the original's particle weather. Presentation only; see PORTING.md.
  `screenFx.ts` adds bloom, a colour grade per place, an underwater cast and
  cinematic grain under the letterbox (camera filters, WebGL only). Last of the passes is the lens
  (`src/game/lensFx.ts`, the game's own Phaser 4 filter: a `Controller` and a `BaseFilterShader` render node): a film
  S-curve, light sharpening, chromatic aberration at the frame's edges and a punch on every finisher
  (`World.finale` → `ScreenFx.punch`), a tint for each hero's form, and the wound (low health drains the colour and
  reddens the edges with a heartbeat; a hard blow flashes it). Settings → Display → Post-processing
  (`settings.postFx`: Cinematic, always at High quality; Moments, only for those events; Off). Verified by
  `scripts/lens-fx.mjs`.
- **The forms (Phaser build):** every hero has a second form and a third (POLISH_PLAN §26). `src/game/forms.ts` is their data
  (names, flags, light, the awakening's verse). `Player.mantleT` is the second's seconds, `formT` the third's; ask
  `p.formKey` (which), `p.formed` (what a second form gives; true in Tirzah's, Uri's and Barak's third as well),
  `p.unshorn` (Elior's third) or `p.risen` (the others'), never `formT > 0` for the Unshorn. The awakening is `wake()` in
  `classic/hero.ts`: from the hero's own level 40, the second form running out with a foe standing; flags `third_tirzah`,
  `third_uri`, `third_barak` (kept in New Game+). The third bodies are `risenAtlas` (actionArt.ts, parts C24–C26).
  Transformed, `skillSlots` gives the form's three abilities (`FORM_SKILLS` in abilities.ts, played by
  `src/game/formArts.ts` from `src/assets/arts-*.webp`), and Super alone its own film (`FORM_ULTIMATE` in superChoice.ts).
  Not in the Horde or the Watch. Verified by `scripts/third-forms.mjs`.
- **The ultimates (Phaser build):** sixteen, four a hero, and eight more for the forms, by how the stick is held with Super (POLISH_PLAN §23, §25): `src/game/ultimates.ts` runs one (`UltimateMove`,
  `HeroPowers.ult`: gather, dash, strike, film, after), `ultimateFilm.ts` plays its film as a layer over the held world
  (the struck foe drawn in live by `ClassicLayer.shapeOf`), `ultimateData.ts` holds names, damage and files,
  `superChoice.ts` which super each hero has on the button (`PhaserSave.supers`; Super is that one; Down, Up and Forward +
  Super are his other ultimates, `superWays`; AUTO takes the four in turn; the four older supers and Skybreaker stay choices on the Abilities page; `G.save.equippedSuper` is the
  original's). The films (`src/assets/ultimates/*.ult`, 2 to 4 MB each) are anime drawings on twos and threes from
  OpenAI's image model, always with the hero's model sheet (`art/tools/ultimates/`, README there); the camera, shake,
  light and foe are played live over them. They are fetched when the gauge passes a quarter, never with the app, and are kept in the service
  worker's own cache (`remnant-phaser-ultimates`). Settings → Ultimate films (`settings.films`). Verified by
  `scripts/ultimates.mjs`.
- **Ordinary blows in ink (Phaser build):** `src/game/inkBlows.ts` (POLISH_PLAN §24): `InkImage` is a stroke's light with
  its ink beneath (hide, move and destroy them as one, through it), `STROKES` says how each move is drawn, `InkBlows` is a
  pool of marks (`Visuals.ink`), `CutIn` the finisher's eyes (`Hud.cutIn`, `World.cutIn`). A blow's colour is `blowTint`. The art
  (`src/assets/ink-blows.webp`, `ink-cutins.webp`) is made by `art/tools/ultimates/blows.py` (painted) and `cutins.py` (the model sheets' eyes). Verified by
  `scripts/ink-blows.mjs`.
- **Phone (Phaser build):** Smart buttons (`settings.smartButtons`) show touch
  buttons only when they apply; Camera look-ahead (`settings.lookAhead`) leads
  the way the hero faces. See POLISH_PLAN §12 for the design review's plan
  (death stakes, a Chapter I metroidvania pilot, Psalms).
- **Death (Phaser build):** a fall leaves the silver in a shade where it
  happened (`game/shade.ts`, `PhaserSave.shades`; strike it to win it back;
  shades stack) and rises at the last altar rested at in that chapter
  (`PhaserSave.restAt`).
- **Chapter I pilot (Phaser build):** `remnant-phaser/src/game/pilot.ts` patches
  the shared Chapter I rooms as the World loads (Phaser only): the crypt–cistern loop
  behind a bar, and ledges for the Eagle Plume and the air dash. `?fixedstep`
  makes headless tests measure jumps at 60 fps.
- **Waymarks (Phaser build):** traversal objects that answer a hero's own movement. They are rows of data
  (`WAYMARKS`, `addWaymarks` in `remnant-phaser/src/game/waymarkData.ts`, in tiles), made live by
  `src/game/waymarks.ts` when the room loads. A hook-ring lights (star, corner ticks, the CHAINS button on a phone)
  when the Sundered Chains can catch it by a clear way in view, and carries Elior to its footing
  (`Player.startRing`/`updateRing`/`dropRing`); a blow, a door, a switch, Jump or Dodge lets go. A warm vent carries
  Uri up its column while he holds Jump (`UriKit.updateUpdraft`). A cracked wall falls to three blows of any hero
  (`Waymarks.strike`, through `strikeLamps`/`strikeWalls`) on Chapter I's own `T.Cracked` tile and `broken:<room>`
  record, and sets `wm_<id>`; what it `hides` stays stone in the picture, on the map and to the lamps till then.
  Chests marked `secret` wear their own look (`src/classic/secretChest.ts`). See PORTING.md. Verified by
  `scripts/waymarks.mjs`.
- **Hidden rooms (Phaser build):** `remnant-phaser/src/game/secrets.ts` (`SECRETS`; the rooms are cut by `secretRooms.ts` as the World loads): nine
  small rooms `hid_*`, three each in Chapters II, X and XIV, each past a mouth cut in a shared room behind one waymark
  (a ring, a vent, a cracked wall) with a second way in for any hero (the Eagle Plume and an air dash; for the Kiln and
  the Ember Hollow a well-timed air dash alone; the Trumpet) and out of a plain jump's reach. They hold four legendary caches, four keepsakes (the keeping
  stone in Remnant's Rest, `src/game/keepsakes.ts`) and a Psalter Page (`World.secretOpened`). Found ones are
  `PhaserSave.secretsFound` (optional, `settleSecrets`), paid once a cycle, counted on the Chapters page, "Hidden
  rooms found: n of 3" (`chapterReplay.hidden`, set in `World.ts`, drawn by `ui/chapters.ts`; the chapters' own
  "hidden caches" are another count). `RoomDef.secret` keeps a room off the map until entered and out of the explored
  count always; each is a dead end, so the guide never leads to one. Verified by `scripts/waymarks.mjs`.
- **The Bearing Wings (Phaser build):** the third jump (`remnant-phaser/src/game/wings.ts`, `wingsFx.ts`; key item
  `bearing_wings`, Deuteronomy 32:11 (KJV)), lent to all four heroes as any room of Chapter XIV loads, and at once to a
  journey that has been there in any cycle; New Game+ keeps it with the key items. One more jump after the Eagle Plume's
  (or in its place), the Four Winds' on top (`Player.airJumpCount`, `airJump`). No door of I–XIII opens to it
  (`ch14-walls.mjs`); tall story triggers and the arenas' gates reach the ceiling so that it cannot pass over them
  (`World.spawnEnt`, `raiseGates`). See PORTING.md. Verified by `scripts/wings.mjs`.
- **Numbers on screen:** one module writes every number of both editions, `remnant/src/core/fmt.ts`: `int` whole with
  separators, `num` the same to ten million and three figures past it (12.3M), `pct` a share or a multiplier as a percent,
  `dec` one decimal at most, `secs`, `count` ("1 point"), and `calm` for a name written in capitals. Verified by
  `remnant-phaser/scripts/fmt.test.mjs` and `numbers.mjs`.
- **Psalms (Phaser build):** `remnant-phaser/src/game/psalms.ts`: one per boss,
  worn in 3–7 slots (Psalter Pages), changing combat, movement and the
  Echoes; `PhaserSave.psalms`. Every hero wears them: the stat Psalms fold into each hero's numbers (`psalmStats`), the
  blow Psalms ride Tirzah's, Uri's and Barak's blows (`src/game/psalmBlows.ts`), and the Psalms page dims one that does
  nothing for the hero in play (`psalmIdle`; the wells' draft skips it). See PORTING.md.
- **The Unshorn (Phaser build):** Elior's third transformation, after Samson (Judges 16:22, 16:28): a long mane and
  a tail of living fire (he stays human), bare-handed centre-line punches where every blow lands with weight
  (`FISTS` in `game/weapons.ts`; `Player.punchImpact`). It awakens in the King of the North's fight
  (`remnant-phaser/src/game/awakening.ts`); afterwards Transform in the Shadow Mantle ascends, or Transform pressed
  twice goes straight in. No cape in the form; Dodge is the Cloud Step (`Player.cloudStep`: behind the foe, two
  striking clones). Each landing fist throws an impact frame (`Visuals.impactFrame`). No wave rides a strike at any
  level (the Armor of Light and the Psalm of the Swarm hit on contact in this build), and no crescent: the shadow
  element bites with a burst, and the Horde's blade only cuts. His run and swing speed are capped (`MAX_RUN`,
  `MAX_ASPD` in `player.ts`). See POLISH_PLAN §16–17.
- **Uri on the journey (Phaser build):** the third playable hero beside Elior and Tirzah (the switch goes Elior, Tirzah,
  Uri, Barak; `switchHero(to?)`), drawn from his own parts (`art` C08–C10 → `src/assets/fighter-parts-uri*.png`,
  `fighter-parts-shaman.png`; `FighterRig` / `actionAtlas` with `RigHero` `'uri'`/`'shaman'`). His kit is
  `remnant-phaser/src/game/uriKit.ts` (state `'flame'`): every cast finds the nearest foe (`UriKit.target`). Strike a
  fireball (the third in a quick chain a piercing bolt; a foe in reach: an open-hand burst; Up: burning ground; Down
  in the air: Meteor), Heavy a flame wave, Down + Heavy the shaman's Geyser under the three nearest foes. Dodge is the
  Flame Dash (`UriKit.dodge`, from `Player.defence`): through foes, scorching them, leaving a trail of fire. The fire builds on
  itself: every blow that lands raises his Heat (`UriKit.heat`; Warm 35, Hot 70, Blazing 100, each tier stronger; Hot
  fireballs leave burning ground, Blazing makes every second cast a bolt; it cools when he stops, and burning ground
  alone does not keep him warm). Each blow puts a Scorch mark on a foe, and the fourth Combusts it (a blast that
  catches its neighbours; the orc chants at once). Heavy held is the Great Fireball (a tap is still the wave); at
  Blazing, Heavy is the Supernova and spends all his Heat. Strike in or just after the Flame Dash throws the Comet
  Fan; Jump held while falling is the Updraft, a jet of fire that slows the fall and burns what is below. His orc
  orc shaman is called with the Echo button (C, or the ORC touch button) and stays at his side chanting fire until the
  button sends him away (`UriKit.toggleOrc`, `flags.uri_orc`); the Geyser needs him out. Uri has no Echoes and no
  shadows, so that button never opens the wheel for him. His three abilities are his own (`URI_SKILLS` in `game/abilities.ts`:
  Pillar of Flame, Ring of Fire, Firestorm; `skillSlots` gives them while he plays). The transformation is the Fusion of
  Flame: the orc (called if he is not out) runs into him in a spiral of fire (`UriKit.merge`, driven by the transformation in
  `classic/hero.ts`) and he steps out again when the fire fades; the shaman steps into him (`UriKit.dress` draws the shaman's fire-shape inside a larger Uri, C09): twin
  fireballs, the chant from his own hand, burning ground, a longer dash. He calls no Echoes (`Squad.uriAlone`) and
  raises no shadows (`shadowGate` in the shared `game/finishers.ts`). He keeps his
  own kit (below); the AI partner stays Elior or Tirzah. The Horde draws him and the shaman from the same parts, and the Watch puts him on the wall from Watch level
  35 (`src/game/watch/uriWall.ts`, `URI_WALL`) with the shaman behind him chanting his own fire; under the Watch's
  Mantle they are one (larger Uri, twin fireballs). Every journey mode (Chapters, the Trial, Extreme, the Gauntlet, the
  Rush, the Daily Challenge) runs on the journey's World, so Uri keeps his shaman in all of them. Verified by
  `scripts/uri.mjs`.
- **Barak (Phaser build):** the fourth playable hero (the switch goes Elior, Tirzah, Uri, Barak; `switchHero(to?)`), a
  runner of lightning. His art: eight poses (C17 `barak-actions.png`), the Tempest Beast's eight (C18 `barak-beast.png`),
  eight moves of four frames each for both (C19/C21 `barak-moves.png`, `barak-beast-moves.png`: jab, chain, guard,
  Flash Step, Piercing Current, Thunderclap, Forked Spear, Skybreaker) and the shift (C23 `barak-shift.png`), all loaded
  by `lateArt`; `game/barakArt.ts` (`barakPose`) and `Player.barakPose` pick the frame. On the journey, in every mode,
  his moves are data in `BARAK_MOVES` (`game/barak.ts`), run by `Player.startBarak`/`updateBarak` (state
  `'lightning'`): Strike ×3 the Spark String (jab, jab, Arc Burst; a press during a jab is kept), Up + Strike the Rising
  Volt (launches), Dodge then Strike the Flash Jab, in the air the Static Palm (holds him up, three a jump) and Down +
  Strike or Heavy the Thunder Drop (rings out where he lands); Heavy is Chain Lightning (three foes, each leap weaker,
  stopped by walls), held `THUNDERHEAD_T` the Thunderhead (five). Q/E/R are his storm abilities, T Skybreaker, G the
  Tempest Beast (a third harder, longer reach, every jab and chain leaps once more; blue light, no Mantle crown).
  His lightning is drawn live by `game/lightningFx.ts` (`Player.zaps`: pooled jagged arcs that re-strike each frame,
  with glow and forks), from his hand and foe to foe. He teleports as the bolt (`Player.startBolt`, state `'bolt'`,
  `gatherBolt` picks the foes, a trail and afterimages behind him): the Beast's dodge is the Lightning Step, its third
  strike the Storm Chain (every foe near, the world slowed, a bolt from the sky at the end, `finale`), Strike after the
  Arc Burst the Chain Rush (three), and Strike after the Rising Volt the Sky Pursuit (up to the launched foe, then the
  Thunder Drop). Becoming the Beast is the Thunder Descent (`Player.beastDescent`, bolt kind `'descent'`): he goes
  into the bolt and arrives on the foes near him one by one, the world nearly still and letterboxed
  (`WorldApi.cinematic`), a blow and a claw back on each, the sky's bolt on the last; in the Beast a Strike with nothing
  at hand goes as the bolt to the foe ahead. In the Horde the Beast rides each Chain Lightning volley to its last foe
  (`Arsenal.ride`), except from a monarch that stands spent, which the bolt strikes first. He keeps his own kit (below). In the Horde he fights with Chain Lightning (`spark`, evolved with Swift Feet
  into the Lightning of the LORD), STARS (`Arsenal.starfall`), the Flash Step and the Tempest Beast on the same
  sheets; the Trinity there is any three full gauges with the hero in play's. Verified by
  `remnant-phaser/scripts/barak.mjs` and `scripts/horde.mjs`.
- **Uri's and Barak's kits (Phaser build):** `remnant-phaser/src/game/heroKit.ts` (`PhaserSave.kits`, `settleKits`):
  each keeps his own level (begun at the journey's; ×3 XP while behind Elior), stat and skill points, an 18-node tree in
  three branches and gear of his own, on the shared hero pages of the pause menu (`heroMenus.ts`; keys `ur_*`, `bk_*`; the
  menu opens on the hero in play). A piece worn by one hero is never
  worn by another (`wornHooks` in the shared `state.ts`). Their nodes reach their moves (`krank` in `uriKit.ts`,
  `barak.ts`, `player.ts`); `formLevel` opens their forms at the journey's level or their own. The Horde uses the same
  kits. Verified by `remnant-phaser/scripts/hero-kits.mjs`.
- **Learn anew and past the tree (Phaser build):** `remnant-phaser/src/game/respec.ts` (rules), `respecMenu.ts` (the
  altar's page, `setAltarPage`); the lines past the tree are the last branch on the Skills page (`HeroDef.hone`). Any altar gives any
  hero's skill points or stat points back for nothing, on a second press; Elior's reset also takes what the tree gave
  (its abilities and their slots, Steadfast's Balm charge, the Second Banner's place, the Commander): a node that gives
  something new outside `skills` must be undone in `resetSkills`. Once a hero's tree is full (230 points for Elior, 122
  Tirzah, 114 Uri, 110 Barak) points go into four lines of ten steps (`HONE_IDS`, `honed` on `SaveData`,
  `ArcherSave` and `KitSave`, read by the shared `derive`): +10% blows, +10% abilities, +10% health and ×0.904 damage
  taken in all (outside the 90% cap on the rest: `Derived.ward`), then no more. Verified by `scripts/hero-kits.mjs` and `scripts/saves.mjs`.
- **New Game+ (both builds):** `remnant/src/game/newGamePlus.ts` and `remnant-phaser/src/game/newGamePlus.ts` rule on
  everything in the save: the player's (kept whole) or the cycle's (as on a new journey: rooms, altars, quests, chests
  and hidden rooms, bosses, choices, shades, whose silver comes home, a Wilderness run or a replay under way). A new save
  field must be put in `FIELDS` or its build does not compile; one no table knows is kept. A new mark in `flags` must be
  named in `CYCLE_FLAGS`/`PLAYER_FLAGS` (or this build's `RULES`), else `scripts/newgame-plus.mjs`, which reads both source
  trees, fails. Never add a once-only reward whose record is the cycle's. Begun, on a second press, from Settings → Save or an
  altar's card once Chapter I is done.
- **AUTO (Phaser build):** `remnant-phaser/src/game/autoBattle.ts`. In the survival modes (the Trial's arena: the
  Trial, Extreme, the Gauntlet, the Rush, the Daily Challenge) the AUTO chip or P lets the hero in play fight alone:
  `AutoPilot` presses buttons through `Controls.bot` (real input still counts first), reaches, turns, strings blows,
  casts, transforms, spends the super, dodges, drinks Balm and takes the blessing between waves; it stands down outside
  the arena. Its presses belong to the hero they were chosen for (`AutoPilot.sync`), and only a player's own press opens
  the Echo wheel (`Controls.pressedByHand`), which holds the world. In the Horde (`Horde.auto`, P or the AUTO chip by pause) it steers from the crowd to the drops, reads a monarch's marks, spends the
  dash, skill and form, holds a stage's altar, chooses level-up cards and goes on after a cleared stage. Verified by
  `remnant-phaser/scripts/auto-battle.mjs`.
- **The Sundered Chains (Phaser build):** Elior's second weapon (`remnant-phaser/src/game/chains.ts`, POLISH_PLAN
  §20): twin kindled blades on chains, won with Chapter I (the flag `sundered_chains`). The `chain` action (the CHAINS
  touch button, `Y`, or Down + Heavy) lashes foes in reach (lash, lash, slam, cyclone), hooks a far one (a light foe is
  dragged to him; a boss, an elite or a heavy body carries him to it), and wheels in the air. The moves are
  `AttackDef` data run by `player.ts`; the chains are drawn live by `ChainFx` from code-painted textures. A host build's
  own touch control is registered with `addHostControl` (`ui/touch.ts`). After Chapter XIII they are kindled
  (`chains_kindled`: a deeper burn, a longer hook). Verified by `scripts/chains.mjs`.
- **The Horde (Phaser build):** a top-down survival mode in endless stages
  (`remnant-phaser/src/scenes/Horde.ts`, `src/game/horde/`): auto-weapons, a
  1-of-3 upgrade per level, a Fallen Crown monarch per stage, Elior, Tirzah,
  Uri (the flame-caller, with his orc shaman) and Barak switchable,
  upright or sideways. Maxed weapons evolve with a partner passive; a switch
  after a big move is a tag combo, three full gauges (the hero in play's among them) the Trinity; level-ups
  can be rerolled or banished (§13d). A run banks silver, XP and gear into the
  save (`PhaserSave.horde` keeps the best stage). See POLISH_PLAN §13.
  Each monarch has its own fight (`src/game/horde/monarchs.ts` over the shared `boss.ts`; POLISH_PLAN §13e): Varkhos
  bounds along marked lanes, Morvane leaves spore clouds, Azkar sends rings of fire with a gap; phases at half and a
  fifth of health, a last move each, and an opening after every move (×1.25). What they mark on the ground is one pool,
  `hazards.ts`, which AUTO reads too (`steer`). Keep every mark walkable at 96 px/s with no dash: `scripts/horde.mjs`
  measures it. Each stage holds one optional event before its monarch (`src/game/horde/events.ts`, POLISH_PLAN §13f): the
  old altar (a shrine: eight seconds in its ring for a free card), a caravan to guard for a chest of embers and gear, a
  cursed brazier (gems doubled, three cursed elites). `stageEvent(seed, stage)` deals them: the date's seed for Today's
  Horde, the run's own otherwise. AUTO holds the altar and guards the caravan while it is well, opens the caravan's chest,
  and never lights the brazier. A mark never harms outside what is drawn. Three of a kind, over any runs, is a deed (`DEEDS` in board.ts, `HordeSave.events` / `start`) that opens a
  relic to begin a run with. Between runs (`src/game/horde/board.ts`, NEXT_PLAN D1): a run leaves embers; from the second run it opens at the
  camp, where embers buy a permanent board (seven tracks; a full board is about ×1.66), hardships add embers (Iron
  Host, Legion, Thin Mail, from a best stage of 3), and the Long Night is a run with an end (its fifth monarch).
  Today's Horde (`dayHorde` in board.ts) is the camp's third choice: one hardship chosen by the date, embers ×1.25,
  and the day's first run is the ranked one (`HordeSave.dayRun`, `dayBest`; the Day counts `flags.day_horde_runs`).
  `?nocamp` skips the camp in tests. Verified by `scripts/horde-board.mjs`.
  It is the field outside the Rest's gate (`gate.ts`): the Sally is the first kind of run, three lands from the gate to
  the dawn, a choice of two roads between them (`roads.ts`), the people brought in counted (`HordeSave.folk`, `sallies`);
  Endless and the Long Night stay. The host comes in formations (`waves.ts`), each land is furnished (`lands.ts`), lit
  (`light.ts`, a fixed pool of glows) and has one danger that hurts both sides (`dangers.ts`). Monarchs enter and fall
  in state (`fall.ts`), elites have six natures (`elites.ts`), gifts come at levels 6 and 12 (`gifts.ts`), evolved
  weapons look it (`looks.ts`, `cards.ts`), a streak pays at 25, 60, 120 and 250 (`streak.ts`), and each land has three
  standards that open starts and hardships (`standards.ts`, `HordeSave.lands`: bits 1 felled, 2 under a hardship, 4
  never under half health). Today's Horde draws only from the first three hardships: a fourth added there would change
  past days. Verified by `scripts/horde-field.mjs` and `scripts/horde-power.mjs` (their shared rig is `horde-rig.mjs`).
- **The Wilderness (Phaser build):** the run mode of the fast roguelite overhaul (POLISH_PLAN §22 phase 2), a home
  card (`wilds`, opened with the Trial). `src/game/wilderness/gen.ts` makes a run's rooms at its start (`planRun`, seeded):
  three lands (one from each tier of `LANDS`, named for the wildernesses of Exodus and Numbers, on the chapters' own
  biomes and foes), each a fight that ends at two doors, the room chosen (an Elite Den, a Cursed Altar or a Passage:
  `FORK_SLOTS`, `takeDoor`), a guardian (`guardian.ts`) and a well, all stitched from chunks a plain jump can cross
  (steps and pit walls three tiles at most), and the Morning Gate (the Boss Rush's boss, `rushBoss`). The rooms go into
  `ROOMS` as `wild_*` and are removed when the run ends. `src/game/wilderness/run.ts` is the run: foes deeper hit
  harder and pay as the Trial does; they drop manna (`Loot.manna`) and a cleared room its Strand (`Loot.strand`: Zeal,
  Wisdom, Endurance, folded into every hero's numbers by `withStrands` in `World.d`); a well heals, offers one Psalm of
  three for the run only (`runWorn` in `psalms.ts`, never saved) and Strands for manna, and manna kept past it is lost
  (Exodus 16:20). A run never moves `save.room` (a reload wakes where it began), visits no map, lights no lamps, leaves
  no shade; a fall or the boss's fall ends it with a card (Again / Leave), and walking out by any other way ends it
  (`leftWilds`). The boss's fall skips the story and once-only spoils (`ClassicHost.wildBossFell`). Records:
  `flags.wild_runs`, `wild_best`, `wild_wins`. Patterns (phase 3, `src/game/wilderness/patterns.ts`): a land's
  guardian leaves a scroll (a Psalm the wells do not offer yet, or a gift a run can begin with: Water from the Rock, Quails
  at Even, the Serpent of Brass, the Rod That Budded, the Pillar of a Cloud), the gate teaches one; a scroll is learned
  at a well for manna or lost with the run. The wells also sell lasting steps (A Second Jar, A Cord Begun, Another
  Lot). Kept in `PhaserSave.wild` (optional, `wildSave.ts`). Heat (phase 4, `src/game/wilderness/heat.ts`): the mode's
  card offers heats 1–5 (the Refiner's Fire's conditions, each on top of those below), one past the best passed
  (`PhaserSave.wild.heat`); a first pass pays silver, and heats 1, 3 and 5 a cape. Today's Wilderness is the date's
  seed, its day's first run ranked on the `'wilds'` board (`game/board.ts`), and the Day counts rooms, Today's runs and
  gates passed. A run is kept in the save as it changes (`PhaserSave.wild.run`, `stashWild` from `World.persist`; its rooms
  made again from the seed): after the app is closed the card offers Resume run (at the door of the room it was in) or
  Abandon it (ended as a fall would); a ranked run stays ranked only on its own date (`resumeWilds`, `abandonWilds`).
  Each fight room is graded by the best style rank of a blow landed in it: at A or better a card offers
  three Strands in an order from the seed and the room (`strandOffer`), one chosen, two at SSS; below A the room's own
  drops (`scripts/style-pays.mjs`). A Passage has no foes and is graded by its time. An altar's curses (`CURSES`, two a
  run at most) last to the run's end and multiply its manna (`mannaMult`); manna is rolled from the seed, never
  `Math.random`. The doors taken and the curses are kept (`WildRunSave.doors`, `curses`, optional), and the pause menu's
  Map page is the run card. Per-room code asks `isTrial(stop)` and `depthOf(i)`, never a count of fights; a room is won
  only through `cleared()`. Ground is
  stitched from `CHUNKS` (`gen.ts`; keep every rise and gap to three tiles, `scripts/wilderness-ground.mjs` searches 300
  seeds); about one fight room in four hides something behind a cracked wall (`plan.secrets`), one well has a side door
  that shuts by the run's clock (`plan.side`), one fight an accursed chest (`plan.hoard`, `HOARD`), and the second well
  lends a Legendary Power for the run (`powers.ts`, `wildPower`; at its rank in the Codex, and told so). What a run has had is in `WildRunSave.got`, `hex` and
  `power` (optional), so a resume never pays twice (what a foe drops into the lasting save asks `wildSpoils`). A card
  that opens by itself lets the taps of play by (`sudden` on the shared `ui/runPage.ts` sheet). Its look is painted once in code by `art.ts` (`Pix`: whole pixels,
  one a world unit, three stones by land) and set in the rooms by `props.ts` as `wild-*` textures; `icons.ts` puts the
  same Strand, gift and Pattern icons on the cards (`offer`'s `pic`), and a card that names one shows it; the cards' few own
  styles are `run.css`. Words set in a room keep clear of the HUD's column, pause button and objective chip (`World.hudTop`). Verified by
  `scripts/wilderness.mjs`, `wilderness-roads.mjs`, `wilderness-ground.mjs`, `wilderness-depth.mjs` and
  `wilderness-look.mjs`.
- **The first session (Phaser build):** a new journey begins with three husks in the hall before the opening talk
  (`remnant-phaser/src/game/coldOpen.ts`, through `storyHost` in the shared `story.ts`); a scene is skipped by holding a
  finger or a button till a ring fills (`skipScene.ts`; story code waits through `sceneWait` in the shared
  `game/sceneSkip.ts`, so a skipped scene still gives everything); the first time Tirzah, Uri or Barak is taken a short
  hands-on lesson comes on the coaching card (`lessons.ts`), and each has a Moves page (`movesMenu.ts`) made from the
  rows beside the kit's own moves (`moveInfo.ts`: a new move adds its `name`, `how` and `says`). The Horde and the Watch
  open once with three cards (`firstCards.ts`). HEAVY is a touch button in fights (`heavyButtonFor` in `moveInfo.ts`): by
  default for all but Elior, for Tirzah's Recall and Uri's and Barak's Heavy have no other way on a phone; once the player
  sets it (Settings → Controls: Auto, On, Off; `settings.heavyButton`, absent until then; both settings files) his choice
  stands. Seen lessons are
  `SaveData.coached`. One thing is taught at a time: the first fight, the coach's card, the wings' and a reaction's line
  wait for each other (`World.update`). Verified by
  `scripts/first-session.mjs`, which also measures the time from Begin to the first blow. See PORTING.md.
- **One story: the posts of the Rest (Phaser build):** `remnant-phaser/src/game/posts.ts` is the one rule for which modes
  are open, asked by the home screen, the pause menu, the altars, the Day and the Rest. Each mode is a place of Remnant's
  Rest kept by someone: the Watch its wall (Azriel) and the Day Mara's board, both with Chapter I's end; the Horde the
  field outside the gate (Tobiah, the Gatekeeper's fall); the Trial the proving ring (Chapter III begun), with the Daily,
  Rush, Gauntlet and Extreme in the same ring; the Wilderness the way through (Chapter III done). `postState`: `shut`,
  `asked` (open, its scene not yet seen) or `kept`; a scene never stands between a player and an open post. Scenes are in
  `postScenes.ts` (`SCENES`), the places in the room in `restPosts.ts`, their drawing and the signs of what is won in
  `restArt.ts`. Chapter I now ends at the Rest. `PhaserSave.posts` is optional: a save begun before it (`had`) keeps every
  mode it had. A new mode adds a `PostId`, a rule in `met`, a hint and a scene. `?debug&posts` opens every post with no
  scene: use it in any check that presses a mode. The shared hooks (`modeHost`, `storyHost`, `restHost`, `boardHost`,
  `altarHost`) do nothing unset, so the original edition is unchanged. Verified by `scripts/posts.mjs`,
  `scripts/posts-rest.mjs`, `scripts/posts-old.mjs` (saves from before the posts) and `scripts/posts-ways.mjs` (every way
  between the journey and the other modes).
- **Home screen (Phaser build):** `remnant-phaser/src/scenes/Title.ts` and
  `src/game/home.ts` (styles `home.css`): on one side the night, the wordmark and the journey (Continue, or Begin); on
  the other, or under it upright, today's next call and every open place of the Rest as a row that starts it straight away
  (`World.init`'s `mode`), with one hint for the next that is shut; a new player has the night and Begin alone. The far
  castle's lights are the Rest's own. All ten rows are on screen at once on an iPhone 18 Pro either way up.
  All calls and the Chronicle are pages fetched when opened (`homeCards.ts`). The page fades out as a mode starts
  (`Home.leave`). Behind it the night of
  `src/game/homeBackdrop.ts`: sky, stars, the moon and its shafts, a castle with lit windows on the far ridge, two fog
  banks, ash and embers, distant lightning (not with Reduce flashes), the near ridge at the stage's foot where Elior
  stands; painted once into textures, layers leaning with the pointer and scrolling with the page. Verified by
  `scripts/home.mjs`.
- **The Item Crash (Phaser build):** `remnant-phaser/src/game/itemCrash.ts`, from `classic/hero.ts`'s sub-weapon input:
  Up + Sub with `CRASH_COST` (10) hearts spends them on the carried sub-weapon made great, from the shared
  `SubProj`s: Dagger Storm, Axe Wheel, Holy Flood (flasks from the top of the view), Grand Cross (a pillar, crosses out
  at three heights) and the Five Smooth Stones (1 Samuel 17:40, KJV; one stone a foe). Too few hearts: the ordinary
  throw. Verified by `scripts/item-crash.mjs`.
- **Reactions between elements (Phaser build):** `remnant-phaser/src/game/reactions.ts`, one table (`REACTIONS`) that
  `World.heroHit` asks on every blow (`land` before the weapon's element is laid on, `settle` after); each one a hero
  sets off alone. Wet: in water, under falling rain (not under a roof) or struck by holy water, for 6 s. Shatter: a
  chilled foe under a heavy blow, a plunge or a chain's last blow; the chill is spent and its neighbours are caught.
  (The Chariot's rank III road slows with the same `chill` but is fire: `roadSlow`, no Shatter.)
  Steam: fire on a Wet foe makes it reel and dries it. Shock: lightning on a Wet foe holds it a moment; Chain
  Lightning leaps once more from one (`barak.ts`), and frost holds it twice as long. A cooldown each on each foe, one a
  blow, and on a boss (a Wilderness guardian is one) only a little poise, never his last. A blow a Mark undoes sets off
  nothing (a ward turned it, whole stone shrugged it: `stoneWhole`). A kit that knows more of its blow than heavy or light
  passes a `BlowNote`; its `breaks` and the blow's `HitInfo.cracks` must agree (the check compares every hero's blows). Verified by `scripts/reactions.mjs`.
- **Bosses that read a habit (Phaser build):** `remnant-phaser/src/game/counsel.ts`: one tracker of what the hero in play
  has done over the last six seconds, and five bosses that each answer one habit with a move of their own: the Crimson
  Marshal (rolls chained: a held second cut), the Locust King (Balm drunk in his reach: a dive), the Weigher (one blow
  over and over: his count, under your feet), the Prince of the Storm (hanging in the air: a downbeat that spares the
  ground), the Prince of Grecia (staying far off: a charge that comes back). One line of his own the first time, a ring
  each time, never sooner than 13 s (10 on Merciless, 30 on Normal). The bosses ask through the shared
  `remnant/src/game/counsel.ts` (`answers`), which says no unless a host is set (`setCounsel`), so the original edition
  plays as before; the Prince of Tyrus keeps his own reading. Each jump in the air past the first raises what counts as
  hanging (`airShare`), so the Bearing Wings' longer leaps are not read as the habit. A new row is `ROWS`; what the fight itself asks for is not
  counted (`asked`), nor blows that come by themselves (`noteStyle`'s `pressed`); one press is one blow (a form's ability counts its first
  landing, `FormArts.owed`). Verified by `scripts/counsel.mjs`.
- **The Refiner's Fire (Phaser build):** `remnant-phaser/src/game/fire.ts` (NEXT_PLAN C1), `PhaserSave.fire`. Replay on
  the Chapters page first offers conditions worth heat (tougher, fiercer, no Balm, marked elites in every room); with none it is the ordinary
  replay. They reach foes and bosses through `setFire` in the shared `game/might.ts` (1 and 1 unless a replay burns).
  The chapter's last boss (`FINAL_BOSS`) falling under heat seals it (Refined I/II/III at heat 1/3/5); each tier pays
  once. Verified by `scripts/fire.mjs`.
- **Result cards (Phaser build):** `remnant/src/ui/share.ts` (`shareHook`, `shareButton`) puts "Share this run" on the
  Trial's, Gauntlet's, Extreme's, the Rush's and the ranked daily challenge's end cards when a host sets the hook; the
  Phaser build sets it (`remnant-phaser/src/game/shareCard.ts`): a 1080×1350 PNG to the share sheet, else a download.
  The Horde's results offer it too. Verified by `scripts/share.mjs`.
- **The Day (Phaser build):** `remnant-phaser/src/game/day.ts` (NEXT_PLAN B1–B3), `PhaserSave.day`. Up to five calls
  a day drawn from what is open to the player, three for the week, one streak for the whole game (opening it counts;
  one miss a week forgiven; the Watch's streak runs with it), and the Chronicle: thirty steps a calendar month paid in
  marks (10 a call, 20 for all, 40 a weekly). A call pays the moment it is done, wherever the player is (`settleDay`,
  called every few seconds on the journey and when the Horde and the Watch bank). Progress is read from what the modes
  already count plus four counters in `flags` (`boss_falls`, `trial_rounds`, `chain_hooks`, `parries`; `dayCount`).
  The day's boss fallen without a wound wins the day's medal (`dayBossFell`'s `clean`, from Valor). A new mode adds a row to `DAILY`/`WEEKLY` and, if nothing counts it yet, a tally. The home screen shows the next call;
  All calls and the Chronicle are in `homeCards.ts`. Nothing earned is taken back; nothing is sold. Verified by `scripts/day.mjs`.
- **The Watch (Phaser build):** an idle game in portrait (`remnant-phaser/src/scenes/Watch.ts`,
  `src/game/watch/`): a fresh Elior keeps a wall, kills pay coins, coins buy
  eight upgrade tracks; gates end in a boss on a timer; his Watch level opens
  skills, shadows (8–150) and the Mantle (25); the first Ascension comes when gate 2 falls, then at stages 31, 41, 51 and
  60 (`CALLS`), and pays Seals; away, the wall climbs on at half speed for up to 12 hours
  (`src/game/watch/offline.ts`) and a welcome card reports it. The Daily tab (`src/game/watch/daily.ts`): three
  daily quests, two weekly goals, a seven-day streak (one miss a week forgiven) and chests with shown odds and a
  pity, Watch rewards only. The Feats tab (`src/game/watch/feats.ts`): 35 feats, each a small permanent bonus to his
  blows, health or coins and a title to wear; Watch only. The Ascend tab's tree (`src/game/watch/ascension.ts`):
  Seals buy ranks in three branches (Blade, Wall, Wealth) that outlast every Ascension, a spent Seal keeps its
  strength, and the tree clears for free; relics (one per place) drop from gate holders (25%, sure after five
  misses), rank up to 5, and are worn two at a time (more with the Reliquary) from the Hero tab. The next Ascension is
  always in sight on the bar, and it is played out on the wall (`ascendShow.ts`; everything is saved before its first
  frame): a new dawn, a lamp for each up to twelve (`wall.ts`), capes at 1, 3, 5 and 8 (`capes.ts`) and, for the first
  five, a gift each (`GIFTS`: he rises once a gate, held ground goes quickly, the purse buys for itself, Tirzah on the
  tower, the Chains). Elior stays a man; the wings are light behind him. A gate's holder is readable (`holder.ts`): gold
  blows are turned and red ones slipped with a tap in the last 0.35 s, the same at every speed, and left alone the fight
  costs what it always did. His cuts come in four strings (`wallFx.ts`). Five tabs (Shadows is a page of Skills, Feats of
  Hero); a new watch opens Skills at Watch level 5 and Daily at gate 1 (`WatchSave.fresh`). Verified by
  `scripts/watch-rise.mjs`, `watch-tabs.mjs` and `watch-holder.mjs`. `watch/daily.ts` is on the first screen's path: it
  must import `defs.ts` as types only. The Watch keeps its own colours (twilight indigo, lantern amber;
  POLISH_PLAN §18l) on the menus' type, spacing and flat parts (`src/game/watch/watch.css`). Seals compound; `scripts/watch-pace.mjs` holds the pacing to the idle-economy skill's targets. Back to the journey only silver and
  capes. `PhaserSave.watch`. Verified by `scripts/watch.mjs`. See POLISH_PLAN §18.
  Each gate (ten stages) is a new place (`src/game/watch/scenes.ts`: eight
  scenes with their own parallax layers, set pieces, foes and gate boss), and
  the first eight gates each win a blade for the Hero tab's armoury (drawn in
  his hand: `FighterRig`'s sprite blade, `actionAtlas(..., blade)`).
  It moves: even stages are rushes (he runs at them and cuts through,
  stopping only for one that stands), odd ones hold (they come; he steps up
  to meet them). The Skills tab buys and levels seven abilities with coins
  (`D.ABILITIES`), 2–5 taken into the fight (`loadout`), used by themselves
  (AUTO) or tapped on the skill bar; Phantom Step and the Last Watch are
  staged combos (`Watch.startCine`: the world slows, the view darkens and
  draws in). The wall runs at ×1, ×2, or ×3 from Watch level 40 (`speed`).
  Shadows are earned, never given (`src/game/watch/shadows.ts`): gold elite
  foes (the sixth of each stage from stage 3) and gates' holders leave essence
  of one of the main game's nine Echo species (`ESSENCE_OF`, `BOSS_ESSENCE`);
  essence raises and levels each (to 30; its stages II and III at 10 and 20).
  The Shadows tab sets the team (slots by `SHADOW_LEVELS`) and each one's role
  (the main game's `ECHO_ROLES`: guardian, fighter, ninja, ranger, mage,
  healer), which drives its part in the fight (`ShadowBand`). Save fields
  `essence`, `shadows`, `team` (older watches keep the shadows their level gave).
- **The Watch's tower and dungeons (Phaser build):** `remnant-phaser/src/game/watch/tower.ts`, on the Daily tab from
  stage 20: one floor a try, settled by his strength against a holder's time (`fightDps` in offline.ts), a Seal and two
  chests every fifth floor; three keys a day each for coins, essence and a relic's rank (`WatchSave.tower`, `keys`).
  Verified by `scripts/watch-tower.mjs`.
- **CC0 art (Phaser build):** free public-domain packs (Gothicvania by ansimuz,
  Swords and Staffs by SnoopethDuckDuck) live raw in
  `remnant-phaser/art/incoming/cc0/` with `CREDITS.md`; `art/tools/cc0.py`
  builds `src/assets/cc0/` (the `foes-gothic` sheets in the game's four-pose
  foe format, the winged demon, props, scene layers, blades). Fourteen new foes
  in `FOES` (game/horde/defs.ts); the Horde's lands 7–9 use them. Only add
  art whose licence allows a public repo (CC0 preferred); record it in
  `CREDITS.md` and `art/manifest.json`.
- **Dynamic lighting and refraction (Phaser build):** `remnant-phaser/src/game/dynLights.ts` copies the strongest
  lights of the frame's shared light list (the room's lamps, flashes, arrows, the forms, Uri's fire via
  `UriKit.lights`) into a pool of eight Phaser lights, WebGL at Medium or High quality only. The heroes and Uri's shaman
  are lit per pixel through normal maps worked out from their own art (`normalMaps.ts`, once per sheet, about 50 ms);
  a figure drawn flipped wears a twin texture (`key~L`) whose normals are mirrored, since Phaser does not mirror them.
  The room's art (`RoomArt.backImage`) and the classic layer (`ClassicLayer.image`) are lit with flat normals. The
  ambient is full white, so nothing gets darker; lights only add. The distortion map in `visuals.ts` adds heat haze
  over Uri's fire (`UriKit.hazeSources`) and the room's braziers, torches and forges, and shockwaves
  (`WorldApi.shockwave`, from the Supernova and a full Great Fireball) to its water and foundry heat. Verified by
  `remnant-phaser/scripts/dyn-lighting.mjs`.
- **Sheets on a phone (Phaser build):** a hero's sheet is held on the page and on the GPU, and a lit one has normals
  for each side, so keep them small: normals at half size, the twin (`key~L`) on the same GPU picture
  (`normalMaps.ts`), no canvas per frame while baking (`actionArt.ts`, `baking`). The forms' sheets are drawn ahead in
  slices from gauge 60 (`HeroPowers.warmForms`, `warmAtlas`, `DynLights.warm`): a new sheet for a form is added there.
  A sheet that cannot be drawn is stood in for (`safely`), a super whose film will not start still lands. Test with `?fx`:
  headless Chromium turns the lit path off. Verified by `scripts/form-crash.mjs`.
- **3D-to-sprite pipeline (art tools):** `remnant-phaser/art/tools/model3d/` (README there). ComfyUI workflows
  (`comfyui/01-pose.json`, `02-mesh.json`, built from Comfy-Org's MIT templates by `make_workflows.py`) turn a reference
  image into an A/T-pose model with TRELLIS.2 on a GPU machine. Blender 4.5 LTS (`setup-blender.sh`, portable) then
  makes it watertight, retopologises it with QuadriFlow, rigs it (`rig.py`, automatic weights) and renders the game's
  clips, and `pack.py` makes the fighter atlas format (192 px cells, feet at 96,120, `clip:i`) and a matching normal-map
  atlas (`*_n.png`, from the bake's normal pass) for the dynamic lights. `pipeline.sh` runs the
  Blender half. It is tested here on `standin.py`'s mesh; no atlas from it is loaded by the game yet.
- **Physics in WebAssembly (Phaser build):** `remnant-phaser/physics/remnant_phys.c` (README there), built by
  `node scripts/build-phys.mjs` into `src/game/physWasm.ts` (base64, committed; rebuild after changing the C, which
  needs clang's wasm32 target). `src/game/phys.ts` loads it and holds the classic world's grid and the World's grid in
  its own memory (the game's grid arrays are views into it). It is the backend of the shared `game/physics.ts`
  (`setPhysicsBackend`: `moveBody`, `bodyFits`, `los` reproduced exactly, so every shared foe, Echo, prop and classic
  boss moves through it), and the World steps the hero and the native bosses through it on Arcade's `WORLD_STEP`
  (`phys.stepBody`) in place of Arcade's tile collider, which remains only as the fallback if WebAssembly fails to
  load. The original edition installs no backend. Verified by `remnant-phaser/scripts/phys.mjs` (parity on 60 000
  random cases, walls, a 6000 px/s body, one-way ledges, easing out of stone, a Trial round).
- **iPhone performance:** the game targets 120 Hz.
  - Do not use `shadowBlur`.
  - Cache gradients and avoid allocating in per-frame paths.
  - Gate fine detail on the quality tier (`setDetail`).
- **Style:** match the surrounding code. That means short comments that say
  why, no new dependencies without a good reason, and `npx tsc --noEmit -p .`
  clean before committing.
- **Testing:** there is no unit-test suite. Changes are verified by playing
  them in headless Chromium (Playwright) through the `?debug` API, and by a
  production build. The Phaser build's checks are listed in `remnant-phaser/scripts/ci-tests.txt`
  (add a new one there); CI runs them in eight shards (`scripts/ci-shard.mjs`).

## Where the story stands

Chapters I–XIV are implemented, each with a chapter-end screen (XIV, The Day of Gog, is being built in four steps); XII, The Time of Trouble, closes the Daniel arc, and XIII, The Stones of Fire (Ezekiel 26–28), brings home the people its king sold. Chapter X, The
Prince of Grecia, pays off Daniel 10:20 on the storm coast of Chittim. Chapter VI
continues into the original Fallen Crown campaigns: VII, The Crown of the Hunt
(Varkhos), and VIII, The Crown of Pestilence (Morvane). Their room definitions,
quests and story wiring are in game/fallenChapters.ts and game/fallenStory.ts;
the bosses are in game/fallenBosses.ts and use the PNG atlases through
render/fallenArt.ts. IX, The Crown of Cinders (Azkar), continues from VIII into six foundry rooms. Its boss is in game/cinderBoss.ts, with armor-breaking parries, low fire waves and three marked eruptions.
Each VII–IX room's terrain (mounds, pits of stakes, bog, bile or slag, cave
ceilings) and set dressing is hand-authored in the `DRESS` table in
game/fallenChapters.ts; `dress()` keeps grounded things standing on the shaped
floor. Their skies, parallax, tiles and liquids are in render/fallenEnv.ts and
their props in render/fallenProps.ts. The older vector bosses (Idol through
the Ch VI princes) are shaded into pixel art at runtime by
render/bossPixel.ts (`pixelShade`, `pixelBox` on each boss). See
remnant/FALLEN_CHAPTERS.md for mechanics and verification. The Trial of the Remnant
(`trial_arena`) is an endless Zombies-style rounds mode (`game/rounds.ts`) with
a Game Over card and leaderboard (`game/board.ts`, `ui/leaderboard.ts`); it is
also the endless way to level 100 and beyond.
**Extreme Survival** (Journey → Modes, `startExtreme`) is the same Trial made
brutal by the `EXTREME` table in `game/rounds.ts`: deeper and tougher foes,
Elites, more of them, no dropped blessings, harder incoming blows and its own
board (`'extreme'` in `game/board.ts`). Verified by `scripts/extreme-survival.mjs`.
