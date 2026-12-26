# Remnant: Ascension on Phaser

The main game is built on **Phaser 4.3.0** (compiled from Phaser's source without World3D and Matter; `leanPhaser` in `vite.config.ts`, POLISH_PLAN §21). GitHub Pages serves the Phaser
build at https://mrbobb808.github.io/Boatride/ and `/Boatride/phaser/`.
The previous engine remains available at `/Boatride/classic/` as a fallback.
The repository root's Gangway app is unrelated and is not changed.

## Release checkpoint — 25 October 2026

| Part | Implemented behavior |
|---|---|
| 9 · Combat and loadout | Blade, spear and greatsword routes; fourth combo strike, delayed flurry, Storm, Comet, air routes, Phantom Step/Cross; all twelve Covenant abilities and persisted skill selection. |
| 10 · Powers | Shared executions, six weapon elements, power tiers, all five sub-weapons and four supers, Shadow Mantle transformation, pursuit and chain-impact teleport. Trumpet casts open authored cracked walls and seals in both terrain grids and preserve the opening. Native strikes earn mastery and equipment-set effects apply. |
| 11 · Story I | Original Chapters I–V scripts, illustrated dialogue, choices, NPCs, quests, relic and Echo tutorials, objective guide and persistent room changes. |
| 12 · Story II | Chapters VI–X, original cutscenes and boss callbacks, all ten chapter-end screens and the resume recap. |
| 13 · Audio | Shared generated score, effects, phase layers and recorded Suno songs; gesture unlock, settings, pause ducking and underwater muffle. |
| 14 · Menus and coaching | Complete original sixteen-page menu, including crafting, shops, map, quests, lore, bestiary, mastery, settings and remapping; controller navigation and coaching cards. |
| 15 · Swimming | Both flooded Chapter X rooms: directional swimming, currents, breath/drowning, air pockets, stroke, dash, thrust/parry and underwater presentation. |
| 16 · Modes | Shared Trial, Extreme Survival, seeded daily challenge, Gauntlet/Rush, contracts, blessings, rewards and results. Boards are local to the browser/device, as in the original. |
| 17 · Progression | Remnant's Rest, Trials of Valor, New Game+, boss difficulty; native Crowns use the same chapter curve, NG+ scaling and chapter XP catch-up. |
| 18 · Phone | Dynamic Island presentation, movable/resizable touch controls, handedness/opacity settings, live Auto/60 FPS pacing and shared haptics. DOM dialogue touches stay outside Phaser's pointer state. Physical iPhone performance and iOS audio-session behavior still need device validation. |
| 19 · Installed app | Existing main-app identity retained, hashed offline shell, on-demand song cache, build display, update checks on foreground/interval and save/resume at safe transitions. System reports offline readiness only after the controlling worker confirms the current build and scope. |
| 20 · Switch-over | Main Phaser artifact plus preview and isolated original fallback. Three-slot save migration, exact-stat comparison, original-worker upgrade, offline reload and cache-scope isolation are browser tested. |

These are implemented systems, not a claim that every possible campaign branch
or physical phone has been tested. The release checks exercise all authored room
loads, ten chapter openings/end cards, representative scripted sequences,
boss phases, menus, modes, swimming and the installed-app upgrade. An uninterrupted
human playthrough and sustained 120 Hz on a real iPhone remain acceptance work.

## Visual polish

Exploration, swimming, foes and projectiles retain the calmer 80% simulation clock.
Player attack, charge, cast and Phantom choreography advances 1.25 times faster,
restoring brisk combat while walking stays controlled. Attack lunges compensate
for the faster choreography; jump arcs and teleport destinations are retained.
Hit-stop is shorter on light blows and uses real time. Menus, audio, update checks
and active playtime use real time.

Combat feedback (`game/feedback.ts`) uses fixed pools: 28 damage numbers, impact
sparks and gold purification motes, so a hit adds no new objects. Numbers stack
instead of overlapping, crits pop larger with a "!", and heals, hits taken and
notes have their own look. A fallen foe lifts away as gold motes; an elite's fall
adds a light and a short slow-motion beat. Hit-stop goes by weight (light, combo
ender, heavy, crit, parry), and a lighter freeze never shortens a heavier one.
Ordinary hits leave the camera steady. Verified by `scripts/combat-feel.mjs`.

The first art drop's effects ship. Elior's swing plays the generated slash arcs (`assets/vfx-slashes.png`, V01): a light cut, a heavy cut, a rising launcher, or a spin for storm, flurry and cross. Hits, crits and perfect parries play the impact bursts (`assets/vfx-impacts.png`, V02), pooled in `game/visuals.ts`. The Covenant abilities play the drop's ability art (V03/V04, `ABILITY_ART` in `game/visuals.ts`): projectiles carry theirs, Shield of Faith holds while it lasts, and long effects stay dimmer so stacked casts don't blow out. Chain Snare keeps its drawn chain until its row is redone. Raw drops stay in `art/incoming/`. `art/tools/sheet.py` normalises an effect sheet, and `art/tools/parts.py` packs a character-parts sheet for `fighterRig.ts`.

### Playable fighters and action styles

Barak is a fourth playable fighter in every journey mode (Chapters, the Trial, Extreme, the Gauntlet,
the Rush, the Daily Challenge, the Rest). Tag after Uri with N or the bottom hero button.
He shares Elior's progression. Strike is a short Spark Jab, Heavy sends Chain Lightning through
up to three nearby foes with diminishing damage, and Dodge is a quicker ground dash. His eight
full-body poses come from the C17 action sheet (`game/barakArt.ts` picks the pose for a clip; the
sheet loads with the late art, `game/lateArt.ts`). In the Horde he is the fourth hero: Chain
Lightning is his auto-weapon (it evolves with Swift Feet), STARS calls lightning down on seven foes,
the dash is a Flash Step and his form the Storm Mantle. The Trinity there is any three full gauges,
the hero in play's among them. Verified by `scripts/barak.mjs` and `scripts/horde.mjs`.

Elior has three selectable styles: Vanguard permits a jump-cancel after a confirmed
hit (including renewed air routes); Wraith accelerates the dodge and its velocity
together, preserving travel and cooldown; Sentinel improves guarding and extends
the perfect-parry counter window. D–SSS style ranks reward varied landed moves and
parries, decay after idling and drop on damage. The meter grants no damage bonus.

Tirzah is a second playable bow wielder with an image-generated teal-and-gold
ranger sprite, dark braid, large ivory/gold recurve bow and dedicated idle, run,
jump, dodge, hurt, draw and release poses. Both fighters now use an ImageGen
parts sheet bound to the same 2D rig for movement and combat, with sixteen
distinct samples per clip. Sources, pivots and the exact prompt are documented
in `src/assets/FIGHTER_ANIMATION.md`.
Tap Strike for a quick arrow, hold Strike or Heavy for a
charged piercing shot (6 CE), or Up + Strike for a three-arrow spread (10 CE,
2.5 game-second cooldown). Aim assists toward visible foes ahead. Arrows use a
bounded pool and swept collisions against terrain and foes; they work underwater
at a reduced flight speed. Firing recovery accepts a buffered follow-up.

Use the bottom character button (or N) to tag between them, and KIT (or B to
cycle) for styles. Controller users can select Heroes & styles through the Echo
wheel; the wheel opens directly to the kit when there are no Echoes yet. Tags are
blocked during moves, hurt, death and story cinematics. Both fighters share health,
Energy, equipment, progression and story: changing character never heals or resets
cooldowns. Optional `playableHero`, `combatStyle` and `bestStyle` save fields keep
older journeys compatible and persist per slot.

Movement and combat bake the existing skeleton choreography into illustrated
Phaser atlases: breathing, alternating strides, jump/landing, guards, rolls,
swimming, wind-ups, cuts, launchers, spins and air moves. Footsteps follow actual
distance travelled; one-shot poses use local action clocks and repeatable
finisher timing. Bow drawing reaches full extension at the actual charged-shot
threshold; release relaxes the string and arrows start at its grip. Four pooled silhouettes
accent aerial/heavy moves and Wraith dodges; Low quality and Reduce flashes remove
them. Atlas frames and resource pools survive room transitions without growing;
individual fighter/projectile/trail objects dispose on room exit.
The same illustrated body and hand-aligned blade, spear or greatsword stay
visible across locomotion and combat. Logical 192-pixel frames leave room for
rotating polearms; tight packing with transparent gutters and Phaser trim
metadata avoids uploading empty space. Parts, atlases and form variants are
cached once, with no skeleton solving or canvas uploads in the game loop.
Routine damage and parries do not shake the camera. Major impacts use a small,
160 ms maximum shake with at least 900 ms between starts; Reduced/Off still apply.

Phaser's world camera has a small animated displacement map that distorts only
water cells or air just above volcanic hazards. The HUD has its own camera and
stays sharp. Elemental weapons tint their blade arcs, add a soft weapon light
and emit matching impact sparks. Shadow Mantle changes clothing and weapons to
violet while preserving facial features. Bounded smoke pools behind/in front of
the body, rising wisps, a violet crown and a soft backlight form an ethereal
silhouette. Smoke pauses with menus and clears on form end, death and room exit.
Low/Reduce flashes retain the core look while dropping foreground haze and motion
silhouettes. Authored rain, embers, ash and motes use depth layers.

Power tiers (from level 20) and the Mantle read as a soft additive light behind
the hero, never as an outline drawn over him; the Mantle keeps its violet rig,
cape, smoke and crown without the old solid wedge. Elior carries the original's
own light (90 units, 120 once the relic wakes, brighter while charging or in
Armor of Light / Lion's Courage), so dark rooms and arenas no longer swallow
him. Atlas frames are picked the way they were baked: loops wrap at sixteen
steps, one-shot moves land on their last pose. Coasting out of a lunge no longer
flashes a running frame.

The HUD keeps the fight clear: see "The HUD" at the end.

Boss introductions and phase changes receive gentle framing; combat framing
keeps Elior visible and responsive. Shared story pans, finishers and supers take
priority. Screen shake Off disables the extra framing; Reduced softens it.

Low quality removes GPU distortion and sprite filters and reduces particles.
Auto sheds these effects on sustained missed frames. Reduce flashes disables
distortion and softens glows. Canvas fallback retains light sprites and particles
without using GPU filters. Room changes, Trial sectors and returning to the title
dispose their effects and reset boss framing.

## Facing and finishers

- **Facing:**
  - Both heroes turn with the stick on every swing and shot, and during a bow's follow-through.
  - A held direction past an attack's cancel point leaves the swing, so turning and running never wait on a recovery.
  - With no direction held, a swing or shot turns to the nearest foe behind when there is none ahead (`Player.swingFacing`).
  - Verified by `scripts/facing.mjs`.
- **Finishers:** `World.finale` is for big moments only: a real shake, a slow-motion beat and a push in on the blow. Ordinary hits still never shake. It plays for:
  - Judgment Cross and the third Phantom strike;
  - a combo finisher that fells its foe;
  - an execution;
  - Tirzah's finishing back arrow.
- **Tirzah's crits:**
  - Her arrows crit like Elior's blows.
  - Under the Wings, a critical arrow carries her behind the foe on her own (a 1.2 s cooldown). Her finishing arrow there fells any non-boss foe below 40% health.
  - Verified by `scripts/combat-feel.mjs` and `scripts/archer.mjs`.

## Effects as art

The classic effects' shapes are drawn from the art drop instead of lines and circles:
- **Classic primitives** (`src/game/artFx.ts`, installed by the classic layer): every `fx.ring` is V02's ring of light, `fx.column` V03's pillar, `fx.slash` V01's arc, and `fx.streak` a baked trail of light. Each is tinted to the colour asked for (dark colours draw normally, bright ones add light), from a pool of 40.
- **Status overlays:** burning, frozen and bleeding foes wear V07's looping overlays (`ArtFx.statuses`; off on Low quality).
- **Arrows:** Tirzah's arrows are C06 sprites, by kind and weapon element, and stay a moment where they strike a wall.
- **Elior's glows:** charge, guard, parry, armour, Lion and mending glows use V02 frames (`Player.glow`). The Shield of Faith's own art holds while it lasts.
- **Fallen Crown telegraphs:** glints, closing floor rings, eruption and spore pillars and Azkar's sweep and armour are art (`Boss.telegraph`, `Boss.pillar`). His fire waves are V07's flames.

## Tirzah's Wings of the Morning

When Tirzah is the active hero, the transformation gauge and button give her **Wings of the Morning** (Psalm 139:9) instead of the Shadow Mantle. It's the same gauge, button and timer (`Player.mantleT`).
- **Look:** she takes a dawn palette (`fighterRig.ts`) and wears wings of light (V06), and her transformation plays its own forming art.
- **Dawnstep** (`game/dawn.ts`):
  - Any arrow that lands arms its foe for 0.6 s.
  - Dodge then blinks her behind the foe, but only onto floor she can stand on, with a line of sight; otherwise she stays put. She looses a guard-breaking back arrow.
  - Three in a chain (within 2.4 s each) end in Morning Star, a ring of twelve light arrows.
- **While transformed:** holding Jump glides, charged shots are free, and her arrows leave dawn trails. Her blows add the light element instead of shadow.
- **When the form ends,** light falls on every foe she struck during it.
- **Elior's Shadow Mantle is unchanged.**
- **Verified by** `scripts/archer.mjs`.

## Tirzah's craft

Her own way to fight (POLISH_PLAN §5c), all in `src/game/bow.ts`:
- **True Aim:** shots that land 110–230 px out deal ×1.25. A tick marks the sweet spot while she draws.
- **Embedded arrows and Recall:** an arrow that stops in a foe stays there (up to eight, C06 art). Down + Heavy tears them all back out through their foes and home, hitting what's in the way; more arrows rip harder.
- **Precision:** holding Up while drawing aims at the head. A head shot from range always crits and staggers a little more.
- **Shooting things down:** her arrows destroy enemy arrows, orbs, drops, flames, bolts and debris (`World.enemyShots`). An arrow into a foe's wind-up (its telegraph glint, or a sprite foe's anticipation frame) interrupts the attack: her version of a parry.
- **Evasive shots:**
  - Dodge then Strike: a backflip shot.
  - Down + Strike in the air: a diving arrow that spikes foes down and hops her up.
  - Drawing in the air slows her fall to 110 px/s.
- **Bow-bash:** Strike with a foe at arm's length bashes it back, and the next shot lands point-blank (×1.4).
- **Pinning:** a charged arrow that drives a foe into a wall pins it for about a second.
- Verified by `scripts/archer-craft.mjs`.

## Tirzah's abilities and arrows

- **Her own loadout:** while she fights, the three skill buttons are hers (`skillSlots` reads `archerSkills`). She equips them from the Echo wheel → Heroes → "Tirzah's abilities"; when all three are full, a new one takes the third slot.
- **Unlocks:** each ability opens at a level of the shared journey. `syncArcher` (run from `World.refreshStats`) puts newly reached ones into empty slots and records them in `archerKnown`.
- **The six** (catalog in `abilities.ts`, effects in `archerKit.ts`):

  | Ability | Level | What it does |
  |---|---|---|
  | Arrow of Deliverance (2 Kings 13:17) | 1 | Pierces the whole line, knocks foes down, breaks guards. |
  | Jonathan's Volley (1 Samuel 20:20) | 6 | Three arrows plant past the foes and burst back from behind. |
  | Hunter's Mark | 10 | 8 s: her arrows curve to the foe, it takes ×1.25 from her, and the Echoes turn on it. |
  | Rain of Arrows | 16 | Arrows fall over the ground ahead for 2.5 s. |
  | Watchman's Eye (Ezekiel 33:7) | 22 | 2 s of slowed time, glowing weak points, and three precision shots. |
  | Quiver of the Mighty (Psalm 127:4) | 30 | 10 s of every shot splitting in three. |
- **Arrow types:** standard, then fire (level 8), frost (12), storm (18) and holy (24) join the quiver (`quiver`). Down + Sub, or the wheel's "Arrows" item, nocks the next one (`arrowType`). A nocked type replaces the weapon's element on her hits and picks its C06 art.
- **Save fields:** `archerSkills`, `archerKnown`, `quiver` and `arrowType` are all optional and are checked on load.
- Verified by `scripts/archer-kit.mjs`.

## Arrows, icons, the Wings jab and the Perfect Draw

- **Arrows in flight** (`Bow.drawArrow`):
  - each flexes as it leaves the string;
  - charged, perfect and ability arrows pulse;
  - a streak of the arrow's colour trails it, and sparks shed from the fletching (embers rise from fire, frost drifts);
  - releases flash in the arrow's colour, and impacts spark in it too.
- **Struck arrows:** arrows stuck in foes or walls quiver a moment before they settle.
- **Ability icons:** every ability, Elior's twelve and Tirzah's six, has its own 16x16 pixel icon (`src/game/abilityIcons.ts`), shown on the touch buttons and on the keyboard and pad skill bar.
- **The Wings jab:** under the Wings, her arrows crit 20% more often (`Bow.wingsCrit`). A critical arrow carries her behind the foe, where she drives her dagger into its back (`Dawn.stepJab`). The stab:
  - is a guard-breaking critical hit;
  - fells non-boss foes below 40% health;
  - comes with the finisher's shake, slow motion and push in.
- **Perfect Draw:** releasing a held draw between 0.62 and 0.8 s (a gold glint marks the window) looses a perfect shot. It is free, 25% faster and always a crit, so under the Wings it also brings the jab.

## Tirzah's own progression

Tirzah levels, spends points and wears gear of her own (`src/game/archer.ts`, saved in the shared optional `SaveData.archer`, an `ArcherSave`).

- **Level and experience:** the hero fighting earns full experience and the one waiting half (`World.giveXp`). Each of her levels brings 3 stat points and a skill point, as Elior's do. Her abilities (1/6/10/16/22/30), arrow types and the Wings (25) open at her level; the HUD's level badge (edged green) and experience bar show the fighter's.
- **Her numbers:** `archerStats` runs the original's `derive()` over her level, stats and gear, with no weapon mastery and none of Elior's tree, then applies her own tree. Echo slots and strength, Super charge and prices stay Elior's. `World.eliorD` holds his stats (the original's modules read and replace them as `G.d`); `World.d` is the fighting hero's, worked out again whenever his change. A switch keeps the share of health left.
- **Her gear:** seven slots of her own (`ARCHER_SLOTS` in the shared `data.ts`): bow, quiver, dagger, hood, garb, amulet, charm. Her items share the inventory but only her slots take them; the store treats what she wears as equipped (`isWorn`). Her bow's element is her arrows' unless she has nocked another type. There are 27 items. Two are keepsakes, won once and never dropped: Ehud's Blade (Judges 3:16) from the Crimson Marshal and the Bow of Jonathan (1 Samuel 18:4) from the prince of Persia (`ARCHER_KEEPSAKES`). The Quiver of the Mighty carries Psalm 127:4-5.
- **Drops:** 30% of a foe's or elite's gear is hers while Elior fights, and 55% while she does (`World.gearDrop`). Every boss leaves her a piece two rarities above the chapter (`bossSpoils`). Her drops carry a Power that grows with her level (`archerLootPower`, the shared `gearPower`), so a bow found late keeps up. Elior's, Uri's and Barak's drops scale the same way (see "Gear that keeps pace").
- **Under way:** a journey saved before this gets Tirzah at Elior's level, with his stats as allocated, his unspent points, a skill point for every level and a kit whose main stats match what he wears (the Power found for each piece). A new journey starts her at level 1 with a plain kit.
- **Her skill tree** (19 nodes, three branches, capstones need both roots):

| Branch | Nodes |
|---|---|
| Marksman | Steady Draw (+8% damage a rank), Long Sight (True Aim 90–270 px, ×1.45), Hawk's Eye (crit), Patient String (wider Perfect window, +1 pierce), Headhunter (head shots +35%), Twin String (a full draw looses a second arrow) |
| Huntress | Keen Dagger (dagger and bash +10% a rank), Fleet-Footed (speed), Dawn Wings (+1.5 s a rank), Shadowstep (a shot just after a dodge crits), Dawn Jab (×1.4, fells below 55%), Night Huntress (Wings crit +15%, a jab kill returns 15% of the gauge) |
| Warden | Vigor (health), Tanned Hide (damage taken), Swift Recall (+60%, mends 1% an arrow), Quiet Focus (ability power and energy), Deep Quiver (abilities recharge 15% faster), Elemental Fletching (+25%), Covenant Archer (abilities cost 25% less, their arrows +30%) |

- **The pause menu** shows her pages (Character, Equipment, Skills, Abilities, Moves) under Heroes, beside the other three (see "The menus").

Verified by `scripts/tirzah-progression.mjs`.

## Tirzah's dagger, the back-stab, motion and the button art

- **The dagger** (`Bow.stepDagger`): Strike with a foe at arm's length draws her dagger instead of the bow. Strike again before each blow ends for the next:
  - two quick cuts (`dagger1`, `dagger2`), each stepping in without passing through the foe;
  - a kick (`dagger3`) that knocks it back into bow range and makes the next shot point-blank (×1.4).
  - Strike during the kick goes straight into a draw. From range, Strike still shoots.
  - Her tree's Keen Dagger strengthens all three. The bow rides on her back while the dagger works (`FighterRig.draw`).
- **The Wings' back-stab** (`Dawn.stepJab`): a critical arrow under the Wings carries her behind the foe. Her dagger goes into its back (the guard-breaking, finishing blow described above, now with her dagger pose and a V01 cut), then she looses an arrow on through it (`Bow.backShot`) and carries on.
- **Motion, both heroes** (`Player.draw`): a spring of squash and stretch (stretch on take-off, squash on landing scaled by the fall, a stretch into a dodge or dash), a lean into ground speed, and a slight tip with the rise and fall. All of it is per-frame arithmetic, with no allocation.
- **Button art:** moves wear the line icons of `ui/iconPaths.ts` (Strike by who fights, the transformation by whose it is), abilities their own pixel pictures (`src/game/abilityIcons.ts`); `src/game/actionIcons.ts` paints the Horde's skills.

Verified by `scripts/tirzah-dagger.mjs`.

## Motion that flows (17 December 2026)

Found by filming each hero frame by frame at 60 and 120 Hz (`scripts/animation-motion.mjs` now checks all of it):

- **Even steps** (`World.create`, `PHYS_FPS`): the bodies stepped 120 times a second of game time, which at the game's
  pace (0.8) is 96 real steps. A 120 Hz phone moved nothing one frame in five (and showed the idle pose on it); a 60 Hz
  one moved one step, then two. The clock is now 150 (120 real steps): one step a frame at 120 Hz, two at 60, and a
  frame within a hair of a whole number of steps is counted as exactly that many. Do not set it back to 120.
- **Link frames** (`actionArt.ts`, `LINK_STEPS`): `a>b:i` stands in for `b:i` over b's first samples when b was
  entered out of a. A chained cut grows out of the last one's follow-through (`linkPairs`: the combo, its branches, the
  air chain, the charged cut), the first stride out of the stance (`idle>run`), and a stride settles into the stance
  (`run<q>>idle`, four stride phases). They never reach into a blow's active window. Baked once with the atlas (about
  a sixth more frames); the loop still only picks a frame (`Player.linkFrom`, `settleFrame`).
- **The turn** (`skid`, `SKID_T`): reversing at speed plants a foot for 0.14 s instead of running backwards.
- **Barak** (`barakFrame`): his two stride poses now alternate twice a cycle (they were held half a cycle each and read
  as a slide), and his one standing pose breathes by a hair of height. A real run needs art: see `art/REQUESTS.md`.

## Swift: the feel (21 December 2026)

Phase 1 of the fast roguelite overhaul (POLISH_PLAN §22), for every hero in every mode. The numbers are `SWIFT` in
`src/game/swift.ts`; `scripts/swift.mjs` checks them frame by frame at 60 fps.

- **Control:** run acceleration 4500 on the ground and 2600 in the air (it was 1400 and 900): about 90% of a run in a
  tenth of a second, and a turn as quick. `RUN` and `JUMP_V` are untouched; the Chapter I pilot's gates depend on them.
  The turn's planted foot (`skid`) is now read in the free state from the speed before the turn, since the turn is
  over in a frame or two.
- **The roll:** any swing (and Barak's moves, not the Thunder Drop) rolls away from its first frame
  (`updateAttack`, `updateBarak`); the parry still waits for the cancel point. A roll rolls on into another after 0.2 s.
- **The honest roll** (`RollChain`, `Player.beginRoll`, `rollSafeT`): a roll begun within `SWIFT.rollChain` (0.6 s)
  of the last one's end is untouchable only for `rollSafe[1]` (0.12 s), a third for `rollSafe[2]` (0.06 s); a fresh
  one keeps 0.28 s. The Flame Dash (`UriKit.dodge`) and the Lightning Step (`startBolt('step')`) take their invuln
  from the same chain. `settings.forgivingRolls` (both settings files; Accessibility, Phaser build only) keeps them all.
- **Attack tokens** (shared `remnant/src/game/foeTokens.ts`): the `Enemy` base gates a foe whose `attackCd` has run
  out and whose target is the hero: `askToken` gives it one of three (two on Normal), or holds its cooldown a little
  and sets `waiting`, which `walkToward` turns into a short, shifting stand-off. A token goes back when the cooldown
  starts again, on a stagger or a fall, or 1.2 s after it was taken if no swing began (a nearer foe can take a
  farther one's). `foeTokens.exempt` is set by `World` (a native or classic boss being fought). It changes the
  original edition too.
- **Threat pips** (`Hud.drawThreatPips`): a foe whose `aiming()` is true (the archer's and Sapper's draw, the
  Fire-Priest's cast and chant, the Scribe's line, the Carrier's swell, the Wisp's orb) and whose centre is out of
  view gets a red wedge with a light bar at the edge toward it (`toEdge`, shared with the guide arrow); at most six,
  drawn into one Graphics. New tells take their colours from `src/game/tells.ts` (gold parry, red dodge).
  `scripts/crowds.mjs` checks the tokens and a pip.
- **The vault** (`Player.vault`): in the air, pressed into a wall whose top is within 13 px of the feet and not rising
  fast, he is placed on top. A four-tile wall is a vault; a five-tile one (the pilot's loft) is not.
- **The rally** (`Rally`, `Player.rallyHit`): `hurt` adds what a foe's blow took (not a hazard's, not a guarded one);
  `World.heroHit` gives back the larger of 30% of the blow's damage and 4% of the health, from the pool. It holds 1 s,
  then drains over 3 s; death and `heal` clear it. The Hud draws it as a warm band after the health.
- **Style that pays** (POLISH_PLAN §22): `Player.evading` (a roll's, the air dash's, the Flame Dash's or the Lightning
  Step's untouchable frames) turns a foe's blow refused by `hurt` or the classic `PlayerView.takeHit` into a Close Call
  (`Player.evaded`, `CLOSE_CALL`): `slowTime(0.25, 0.4)` unless Reduce motion (the media query) or Screen shake is off,
  `Rally.refill`, and `closeCallT` (the counter: `counterMult` in `power()` and `UriKit.power`, spent in `rallyHit`).
  `rallyHit` scales the win by `rallyPay(rank)`; `HeroPowers.onHit` scales `mantleGain` by `gaugePay(rank)`. `UriKit`
  notes each cast as its own move (`move`, `SHOT_MOVE`); `stormHit` notes Barak's storm moves. Verified by
  `scripts/style-pays.mjs`.

## Marks on elites (21 December 2026)

The shared `remnant/src/game/affixes.ts`; what each Mark does is in AGENTS.md and POLISH_PLAN §22 phase 5.

- **Hooks** in the `Enemy` base: `tickMark` in `update`, `markHit` in `takeHit` (after burns, before the guard: null is
  "turned aside" and the blow has not landed, so it wins back no Rally, gauge, Heat or style), `markFalls` in `die`,
  `drawMark` in `drawOverlay`. State is `Enemy.mark`; `FoeLike.mark` shows its id to the heroes and to AUTO.
- **From range** (`fromRange`): a blade in the hand never is; anything thrown or cast is, when its striker stands more than
  `WARD_GAP` from the foe's body. `HitInfo.tag` helps: `bolt` (Barak's lightning, struck as a blow but thrown), `under`
  (Uri's Geyser and Pillar), `ember` (burning ground: turned without a glint).
- **`HitInfo.cracks`** is what cracks stone, beside `heavy` and `guardBreak`: Elior's heavies, finishers and third blow,
  the hook; Tirzah's kick, charged, back and knocking arrows; Uri's heavy fire (`strike`'s `heavy`: bolt, wave, open hand,
  blasts); Barak's Arc Burst, Rising Volt, Thunder Drop, chains and bolts.
- **The line of fire** waits for the foe's own swing to end (its `attackCd` leaps up), so the attack tokens limit it. Five
  pooled `FireLine`s; `kind: 'proj'`, so a roll's untouchable frames pass and a Close Call counts.
- **AUTO** goes to arm's length for a warded foe, and Tirzah for a stone one.
- `scripts/marks.mjs` checks each hero against each Mark, the rules, the pips, Extreme with AUTO and the Fire.

## Dramatic lighting

POLISH_PLAN §11b; the owner chose dramatic.

- **Settings → Lighting** (shared `settings.lighting`: dramatic by default, balanced, subtle) changes how dark a dim room goes, through `lightingLevel` in the shared `render/lighting.ts`. Dramatic deepens rooms that are already dim (×1.45 + 0.06, at most 0.92). Daylight (darkness under 0.15) is left alone.
- **More lights, gathered each frame** (`World.gatherLights`, called by the classic layer after the room's lights and Elior's own):
  - Tirzah's own light;
  - the Mantle (violet) and the Wings (gold), wide;
  - every arrow in flight, in its element's colour;
  - the partner and the Echoes;
  - a faint dull glow on every foe, so threats stay readable in the dark;
  - short flashes (`World.flashLight`) on crits and heavy blows, ability casts and finishers.

Verified by `scripts/lighting.mjs`, which reads the darkness layer's pixels.

## Weather and ambience

POLISH_PLAN §11c. `src/game/atmosphere.ts` adds each place's mood on top of the original's particle weather (`Visuals.applyQuality`). It is presentation only: `Visuals` owns it, rebuilds it with the quality tier, steps it and holds it still while a menu is open. `moods(room)` picks the layers from the room's biome and weather:

- **Storm** (rooms with `weather: 'rain'`: the storm ziggurat and the Chittim coast): rain splashes on whatever floor is in view, and lightning every 4–11 s. A bolt is drawn into the room's back canvas between the sky and the far silhouettes (`Atmosphere.sky`, called from `RoomArt.render`), the sky flashes, the room's darkness lifts (`Atmosphere.lights`, gathered with the others) and the thunder follows after a delay. Reduce flashes dims all of it.
- **Ash** (the Ashen Village and Cinders): tumbling flakes behind and in front of the fight.
- **Embers** (the village, the sanctuary, the furnace and Cinders): gusts blown across the view from the windward side, and strays between them.
- **Fog** (the Valley of Bones, the Hunt and the Pestilence, tinted for each): two banks of a baked fog band, one behind the fight and one low in front, drifting with the wind and sinking away as the view climbs.
- **Light shafts** (temple, sanctum, tower, palace, Shushan and sanctuary interiors, and the Rest): two to five slanted shafts from the ceiling (or the sky) to the floor, with motes drifting through them and a pool of light where each lands.

The textures (`atmo-fog`, `atmo-beam`, `atmo-flake`) are baked once. Low quality keeps fewer particles and no front fog or motes. Verified by `scripts/atmosphere.mjs`.

## Screen effects

POLISH_PLAN §11d. `src/game/screenFx.ts` puts Phaser 4 filters on the main camera (external list, after the heat and water displacement); `Visuals` owns and steps it.

- **Bloom** (`Phaser.Actions.AddEffectBloom`) is a full-screen blur, so it runs only in bright moments, and only at the top quality tier: while the Mantle or the Wings are on, and briefly on lightning and big flashes (`World.flashLight` with a radius of 160 or more). At rest and in scripted scenes it is off.
- **A colour grade per place** (`GRADES`, by biome, worked out once as the room loads). The place's grade, the cinema and the water are one colour-matrix pass: three matrices built as the room loads (with a true contrast about middle grey; Phaser's own `contrast` divides its offset away) and blended without allocating. The grades are gentle: the cold of the Hunt's snow, the heat of the furnace and Cinders, the teal of the storm coast, the pale bone of the valley, and so on.
- **Underwater**, a blue-green cast and a closing vignette ease in while the hero is submerged. The vignette runs only then and under the letterbox, so the resting frame costs one extra pass. The existing water and heat displacement still ripple and shimmer.
- **Cinematic moments:** while the letterbox is in (`Hud.letterbox`: a boss's entrance, a Super) or a boss intro holds the camera, the effects add a harder grade, a deeper vignette and film grain (a baked noise tile at depth 19.6), easing back out after.

Reduce flashes softens the bloom and the grain. Without WebGL only the grain remains. A software renderer (SwiftShader, llvmpipe: no GPU) keeps none of it, because full-screen passes are what such a renderer cannot afford; `?fx` in the URL keeps them on, which `scripts/screen-fx.mjs` uses. Verified by `scripts/screen-fx.mjs`.

## The AI partner hero

The hero you are not playing can fight beside you (`src/game/partner.ts`, POLISH_PLAN §11a).

- **Calling it:** the command wheel's "Call Tirzah" / "Call Elior", or Heroes → Partner. It is off by default, and `save.partnerOut` remembers it across doors and reloads.
- **What it is:** a `PartnerUnit` is an Echo underneath, so footing, chasing, being struck and falling come from `EchoUnit`.
  - It uses the partner hero's own numbers through the shared `power()` and `maxHealth()` hooks: Elior's derived stats, or Tirzah's from her level, gear and tree.
  - It fights aggressively whatever stance the Echoes keep.
  - It is drawn as that hero from the player's own action atlases: Tirzah draws and looses, Elior swings, both run and jump. A slim health bar in its colour sits above it.
- **The partner or the Echoes:** calling one sends the other back.
- **Switching heroes** swaps who the partner is, where it stood.
- **Falling:** it returns after 20 s. Once a room it pulls you up at 35% health instead of letting you fall (`WorldApi.partnerRevive`, `Player.die`).
- **Joint finisher:** your finisher on a foe within reach brings it beside you to strike the same foe ("TOGETHER").
- **Banter:** playful rivalry over kills now and then.
- **XP:** the partner keeps its own level and gear and earns the waiting hero's half of the experience.

Verified by `scripts/partner.mjs`.

## Fixes after the owner's play

- **No uncalled shadow Echoes:** kills in the Shadow Mantle or the Sovereign form, and the Arise finisher, raised slain foes as 30-second shadow Echoes. `riseAsShadow` now does that only with Settings → Shadow allies on (`settings.shadowAllies`, off by default).
- **The dagger, reliably:** a Strike pressed during a shot's follow-through used to queue another arrow even with a foe at arm's length. Now it draws the dagger. The dagger reaches 40 px past a foe's edge (`REACH`), with a quicker step in, and its blows land over the same reach.
- **Version:** `postbuild.mjs` stamps a readable version (UTC build time, YYYY.MM.DD.HHMM) beside the build id, in the page and in `version.json`. The title screen shows it and checks the site: up to date, offline, or the newer version ready under Settings → Check for updates. Settings → Game shows it above the build id.

Verified by `scripts/tirzah-dagger.mjs` (the queued and longer-reach dagger).

## The pack

Whatever Ilan's store sells to be used later now waits in the pack (`SaveData.pack`, the shared `game/economy.ts` `PACK`, `stow` and `usePack`). That covers elixirs, Balm vials, tomes and the Sealed Satchel. Brewed elixirs go there too.

- **Pack → Items** drinks, uses, reads or opens them. A tome can be read by any of the four heroes, for that hero's own points (`readers`; Uri and Barak join through `readerHooks`). Materials and keepsakes are listed below.
- **Pack → Gear** lists every piece for Elior or Tirzah, with Equip; it opens on the hero in play.
- **Opening the menu** shows the hero in play, on the kind of page last open (`setHeroInPlay`, `openMenu()` with no page named).
- **The Balm cap** counts vials waiting in the pack, and so does the next vial's price.

Verified by `scripts/economy.mjs` and `scripts/tirzah-progression.mjs`.

## Choosing an Echo, and the bond

- **Called, never automatic:** Echoes appear only when called. Once out (`flags.army_out === true`) they follow through doors until dismissed. A new purification, a story banner or a level-up never summons them.
- **Choosing:** the command wheel's Summon page has Choose one… (`Hud.openWheel('choose')`): every Echo, strongest first, with its face. The Echoes page has Fight beside me. Either one calls `leadEcho` (shared `game/state.ts`): the chosen Echo heads the lineup and the "One" summon calls it out alone (`Squad.choose`).
- **The bond** (`echoBond`): one Echo alone fights with the covenant's whole bond, +80% attack and +50% health. As one of two it has half that; in a larger line, none. The Echo page shows it.
- **Stronger Echoes overall** (`echoAtk`, `echoMaxHp`, shared): more of the hero's attack carries over, they grow more per level and per stage, and their base health and damage are higher. `scripts/power-walls.test.mjs` still holds.

Verified by `scripts/echo-bond.mjs`.

## The archer's sounds

All generated in code, in the shared `remnant/src/audio/audio.ts` (new effects only; existing ones are unchanged). `WorldApi.playEffect(name, { x, vol, pitch })` pans each by where it happens on screen.

| Moment | Sound |
|---|---|
| Drawing | `bowCreak`: the string creaks every 0.17 s, its pitch and volume rising with the pull. |
| Perfect Draw window | `perfectChime`: a bright chime. |
| Release | `bowRelease`, its pitch varied so repeats differ. A charged or perfect shot adds `bowCrack` and an `arrowWhistle`. |
| Impacts | `arrowPierce` through a foe (louder on a crit); `arrowThunk` into a wall. |
| Recall | `arrowRecall`: a reversed rush. |
| The Wings jab | `dawnJab`: a rushing blink and a bell of light. |
| The Wings forming | `wingsForm`: a rising chord. Elior's Mantle keeps `transform`. |

Her six abilities each have a signature sound:

| Ability | Sound |
|---|---|
| Arrow of Deliverance | `deliverance` |
| Jonathan's Volley | `volleyPlant` |
| Hunter's Mark | `markLock` |
| Rain of Arrows | `arrowRain`, renewed while it falls |
| Watchman's Eye | `watchEye` |
| Quiver of the Mighty | `quiverMight` |

Verified by `scripts/sound-pass.mjs`, which records every effect asked of the engine.

## Store and economy

The store is the original's own shop, rebuilt in shared code (`remnant/src/game/economy.ts`, `game/elixirs.ts` and the shop screens in `ui/stall.ts`, `ui/trade.ts` and `ui/forge.ts`), so both editions have it.

- **Where:** Ilan's stall, plus the pause menu's Pack → Store. The tab works anywhere except mid-fight, during a boss, a cutscene or the Trial.
- **What's for sale:** the stock turns over at local midnight.
  - Three featured curios, bought with silver plus Relic Shards and scaled to the chapter.
  - Supplies and Balm vials (up to six).
  - Five elixirs, each lasting five minutes of play.
  - The classic gear, and the Rest's caravans when you're at the Rest.
  - The Tome of Insight and the Codex of Discipline, once per chapter each.
  - Five dyed capes.
  - The Sealed Satchel.
- **Selling:**
  - Every sale pays silver and salvage. Rare gear and up needs a second press, and Epic gear and up also yields Relic Shards.
  - Locked items, equipped gear and keepsakes are never offered for sale.
  - Sell all junk and buyback of the last ten sales are on the Sell page.
- **Dov:** dismantles gear for double salvage and no silver. He also fuses Relic Shards and brews elixirs from salvage.
- **Capes:** the cape colour worn from Valor is dyed into Elior's sprite sheet when it is baked, once per colour (`fighterRig.ts`, `dyeCape`).
- **Saves:** the new fields `locked`, `store` and `elixir` are optional.
- **Verified by** `scripts/economy.mjs`.

## Architecture

Phaser owns application scenes, timing, input integration, camera, native player,
Arcade terrain collision, Crown bosses, HUD and texture presentation. The original
story, quests, foes, Echoes, older bosses and many effects remain shared modules,
with `src/classic` adapting their engine services to the Phaser world. They do not
run a second application loop. Authored biome art, props, lighting and shared
actors render into Phaser CanvasTextures; the native player and Crowns use
Phaser sprites. This is a Phaser application with reused gameplay/rendering
modules, not a claim that every actor has been rewritten as an Arcade body.

Vite aliases redirect the shared modules' context, input, settings, save, app,
audio, music, update and boss-HUD services. `RoomArt` renders cached original room
layers; edits invalidate those layers and update the native collision grid.
Shared `G.d` assignments update the native hero's stat limits immediately.

## Saves and fallback

- Original keys `remnant-save-0` through `remnant-save-2` are never modified by
  Phaser. On the main URL only, the one-time `remnant-phaser.main-cutover.v1`
  migration copies valid original slots, last-slot selection and preferences.
- Phaser slot zero retains `remnant-phaser.save.v2`; slots one/two use
  `remnant-phaser.save.slot1` / `slot2`. All contain compatible V1 SaveData.
- A displaced preview journey is saved under
  `remnant-phaser.before-cutover.slotN`. System → Earlier Phaser journeys can
  restore it, backing up the displaced current slot under
  `remnant-phaser.before-preview-restore.slotN` first.
- The preview and main share Phaser progress on the same origin. The original
  fallback keeps its separate original progress; new Phaser progress does not
  automatically synchronize back. Portable save codes remain available.
- Main, preview and fallback workers have separate shell scopes/cache prefixes.
  Offline navigation reads only its own shell. Visiting one edition cannot
  evict or substitute another edition's cached document.
- Phaser shell installation and navigation caching reject a document without
  the Phaser build marker. Cached-file presence alone does not establish
  offline readiness; System waits for the controlling worker's acknowledgment.
  Startup explicitly checks the worker for updates, including immediately
  after the original edition's worker was registered.
- Previously cached main-app recordings are reused on upgrade. Recorded songs
  cache as heard; an unheard song needs network access and falls
  back to the generated score when unavailable. This is not an all-song download.

## Build and verification

Run `npm ci && npm run build` in both `remnant` and `remnant-phaser`. Builds
include TypeScript checks. Run Phaser browser scripts from `remnant-phaser`:

| Scripts | Checks |
|---|---|
| `smoke`, `combat`, `combat-moves`, `powers` | All room loads/exits, native movement, strikes, defense, weapon routes, twelve skills, powers and mastery. |
| `foes`, `echoes`, `bosses`, `classic-bosses` | Foe types, squad actions, native Crown phases and the original boss encounters. |
| `saves`, `menu` | Compatible saves, gear/stats, imports, complete menu actions and phone input. |
| `journey`, `story-flow` | Ten chapter openings, menu pages, collapse, relic, purification, end cards, Crown rewards, Rest and recap. |
| `modes-water`, `phone-progress` | Flooded rooms, mode entry/results/boards, contract restrictions, Island/editor/haptics, slots, NG+ and scaling. |
| `pacing`, `action-kit` | 60/120 Hz movement and shared timing, steady ordinary-hit camera, animated melee/jump-cancel, real ranged damage, shot costs, wall blocking, saved fighter/styles, phone tag and rotation. |
| `visuals` | Six elemental weapons, Mantle glow, animated water/heat distortion, quality/accessibility controls, weather layers, camera hand-off, Trial/room cleanup, title/Continue and Canvas fallback. |
| `animation-motion` | Actual 60/120 Hz playback for both heroes, distinct stride poses, stable foot origins, idle, jump/landing, full dodge, guard, bow charge/release, local clocks, repeated finishers and paused animation. |
| `equipment-visuals` | Actual weapon pixels across 112 poses per family; movement/facing, combat margin, real purple transformation, smoke/crown, tagged archer, pause/quality/reduced flashes, death/room cleanup and Canvas fallback. |
| `install-audio` | Audio decks, settings, offline shell and update recovery; run alone because it temporarily changes the served version probe. |
| `cutover` | Original installed worker upgrade, three slots and exact derived stats, cache isolation, offline persistence and preview recovery. Requires assembled Pages artifact. |

Each name above is `node scripts/NAME.mjs`; install Playwright Chromium first.
After both builds, run `node remnant-phaser/scripts/assemble-pages.mjs` from the
repository root. It creates `remnant/dist-pages` without mutating either source
build; then run `cutover` from `remnant-phaser`. CI runs both editions' checks
in parallel, then verifies the assembled upgrade and deploys that artifact from the default branch only.

Keep the original SaveData shape, KJV quotations, authored story and performance
rules in `../AGENTS.md`. Avoid per-frame allocations and `shadowBlur`. Shared
module edits affect both builds, so verify both. CI failure blocks deployment;
check Pages' actual version after a successful run before calling a release live.

## Phone controls and camera

POLISH_PLAN §12a.

- **Smart buttons** (`settings.smartButtons`, on by default; Settings → Controls). `Hud.updateInteractBtn` decides each frame which touch buttons apply:
  - strike, jump and dodge always;
  - parry, the skills, Switch and Sub during a fight and for 3 s after (`Hud.fighting`: a boss, a foe within three quarters of a screen, or a recent blow);
  - Balm when hurt and carried;
  - the Mantle and Super when ready, and while they fill in a fight;
  - Echoes once there are Echoes;
  - interact when there is something to use.

  Buttons fade in and out where they stand (`Btn.fade`); only `live` ones take touches, and a held button stays until let go. A button with a foe or the hero behind it turns see-through (`Btn.behind`). With the setting off, every button shows as before.
- **Look-ahead** (`settings.lookAhead`, on by default; Settings → Display). `World.leadCamera` sets the follow offset to lead the way the hero faces, by up to 72 world px (16% of the view), easing at 2.4/s. It switches sides only after the facing has held for 0.22 s, and it is off in story shots and boss framing. A new room starts already leading.
- **HEAVY** (`heavyButtonFor(hero)` in `moveInfo.ts`; Settings → Controls → Heavy button: Auto, On, Off). `settings.heavyButton` is absent until the player chooses: Auto shows it for all but Elior, and a choice of On or Off holds for all four. Elior's Heavy moves can be made with a held Strike and CHAINS, and Tirzah's draw with a held Strike, but on a phone the button is the one way to her Recall, to Uri's Flame Wave, Great Fireball, Supernova and Geyser, and to Barak's Chain Lightning and Thunderhead. It follows the rules for Parry (fights only, with Smart buttons on) and sits between Parry, Dodge and Balm, clear of every control at every size on an iPhone SE and an 18 Pro. It is a host control with a `when` (`addHostControl`): the layout editor shows it unless it is off.
- **Zoom:** on touch, the normal camera distance shows 270 world px of height instead of 300, sideways and upright alike: upright that is above the deck, so the same things are in view (a hook-ring lights only where it can be seen) and half as much again of the way ahead.

Verified by `scripts/phone-controls.mjs`, and the Heavy button by `scripts/first-session.mjs`.

## The first session

Measured by `scripts/first-session.mjs`, reading the talk at 200 words a minute: from Begin to the first landed blow took
55.9 s (44 s of it nine lines of talk) and takes about 1.5 s of play now.

- **Three husks first** (`src/game/coldOpen.ts`). A new journey begins in play: three light husks come down through the
  sanctuary's roof, a hint names Strike as the device has it, and when the last is down the opening talk goes on word for
  word. The fight belongs to the hero that began it: the hall loaded again (another slot from the menu) ends it. The hook is `storyHost.beforeOpening` in the shared `story.ts`, which only this build sets. Elior cannot fall to
  them and the hall's door waits. `flags.cold_open` is set as it begins: a journey left half way opens on the talk, and
  New Game+ and a journey from before never see it.
- **Hold to skip** (`src/game/skipScene.ts`; the shared `game/sceneSkip.ts`). A finger, or any button that moves the talk
  on, held 0.9 s in a scene fills a ring. The scene is not cut: it runs to its own end with its waits (`sceneWait`, which
  every story file uses) and camera moves (`cinema.ts`) cut short and its talk passed over, so it gives everything it
  gives. A line with choices is still asked. New story code must wait through `sceneWait`, never its own timer.
  A scripted walk now hops a one-tile step (`Player.scriptWalk`): at the relic's dais he used to stand against it till
  the scene's ten-second limit, twice.
- **A lesson for each hero** (`src/game/lessons.ts`), the first time Tirzah, Uri or Barak is taken: three or four prompts
  on the coaching card, one at a time, each cleared by the move itself (`Lesson.prompts` in the shared `ui/coach.ts`).
  With the Heavy button switched off none asks for Heavy; his Moves page then offers it back (which returns it to Auto). The card lets touches through but for Skip, and on a small
  screen names only the step under way, so it stands above the buttons it asks for at every text size. Leaving the hero before trying anything keeps it for next time.
- **Moves pages** (`src/game/movesMenu.ts`) for Tirzah, Uri and Barak, made from rows kept beside each kit's own moves
  (`BOW_MOVES`, `URI_MOVES`, `BARAK_MOVES`; the shape and the names of controls in `moveInfo.ts`) and their ability
  catalogs. They show the key, pad button or touch button in use, moved bindings included. All four are drawn by the
  shared `movesPage`; Elior's rows are in `ui/eliorHero.ts` with this build's own added (`addTechniques`).
- **First cards** (`src/game/firstCards.ts`): three for the Horde and three for the Watch (what you do, what grows, what
  ends it), put away by a tap, a key or a pad button, before the first foe. On a short screen they lie wide, and words
  that still run past the card are read on by the next press.
- What has been seen is `SaveData.coached`; `settleLessons` in `save.ts` marks what an older journey has already played,
  once (`flags.lessons_v1`). Coaching tips off turns the lessons and cards off, Replay tutorials brings them back, and
  scripted `?debug` runs see them only with `&coach`.

## One story: the posts of the Rest

- **Why:** the game had four ways to play and no reason for them. Now each is a place of Remnant's Rest and a person who
  asks for help there, and a new player meets them one at a time.
- **The rule** (`src/game/posts.ts`): the only place that says whether a mode is open. The wall (the Watch) and Mara's
  board (the Day) with Chapter I's end; the field (the Horde) with the Gatekeeper's fall; the ring (the Trial) with
  Chapter III begun; the way through (the Wilderness) with Chapter III done; the Daily Challenge at five rounds, the Boss
  Rush when the captives are free, the Gauntlet at ten rounds or Chapter IV, Extreme at twenty or Chapter VI.
- **Old saves:** a save begun before the posts is marked `had` and keeps what it had; damage falls to that too, never to
  shut. New Game+ carries open posts over and nobody asks twice.
- **Scenes** (`postScenes.ts`): `askAt(world, id, start)` takes the player to the post, plays its scene and starts the
  mode. A messenger comes once on the road for the field and the way through. Refusing leaves the post open and marked.
- **What is won shows** (`restPosts.ts` `restSigns`, `restArt.ts`): the wall's stages and lamps, the field's pennants, the
  camp and the people brought in, the ring's stones, the waymark's roses. The Watch and the Horde return to the post they
  were begun from (`save.spawn`).
- **Checks:** `scripts/posts.mjs`, `scripts/posts-rest.mjs`, `scripts/posts-old.mjs` and `scripts/posts-ways.mjs` (every way between the modes). `?debug&posts` opens everything with no scene.

## The shade and the altar

POLISH_PLAN §12b.

- **The altar:** resting at an altar (`World.markRest`, from the classic `restAtAltar` or the native altar) records `PhaserSave.restAt`. A fall in the same chapter (`chapterOf`) rises there: at the room's `altar` spawn where it has one, otherwise where the hero rested. Otherwise, or in the Trial, it rises at the room's doorway as before. Dropping into a pit is not a fall: it still returns to the doorway with the health kept.
- **The shade:** a fall with silver leaves a shade (`src/game/shade.ts`). The save (`PhaserSave.shades`) holds its room, spot and the silver, and the silver drops to 0. Shades stack: each fall leaves its own.
- **Recovering it:** a shade is a native `FoeLike` in `World.foeList` (never a classic entity), so blows and arrows hit it. Echoes, the music and the "clear the guards" rule ignore it (`shade: true`). One hit breaks it and returns its silver (`World.recoverShade`). It wears the hero's figure drained to violet shadow, with its own light.

Verified by `scripts/shade.mjs`.

## The Chapter I metroidvania pilot

POLISH_PLAN §12c. `src/game/pilot.ts` patches the shared Chapter I rooms once at startup (`patchChapterOne`, from `main.ts`) for this build only; the original edition keeps its own Chapter I.

- **The loop:** the crypt's west end now opens into the cistern's east end. The passage is barred (`BARS`, flag `crypt_bar`):
  - `barTiles` fills it with stone as the room loads;
  - `barProps` draws the iron bars and, on the crypt side only, a "Lift the bar" lever.
  - From the cistern a hint says it is barred from the far side. Once it is lifted, the Eagle Plume's dead end at the crypt's west end is a way back up through the cistern and its well to the village square.
- **Ledges for the Eagle Plume** (a single jump climbs about 62 px, the second jump adds about 50):
  - a loft over the village square, 5 tiles above its highest ledge;
  - a rooftop over the Ashen Road, 5 tiles above the long ledge.

  Each has a secret chest, and a hint shows until the Plume is found.
- **A far rooftop for the second jump and an air dash together:** a running double jump returns to its height about 1.5 tiles short. With an air dash at the top it carries about 2 tiles onto it (at 60 fps). It has the best reward.
- **`?fixedstep`** (with `?debug`, for tests): every frame advances the game and the physics by exactly 1/60 s, so jump and dash distances measure as on a 60 fps phone however slow the headless frames are. Without it, a slow frame stretches timed moves like the air dash, because the game's timers run on capped time and the physics on real time.

Verified by `scripts/ch1-pilot.mjs`.

## Waymarks

The roadmap's Big swing B, in two steps: the mechanics here, and the hidden rooms that use them (below).

- **The data** (`src/game/waymarkData.ts`): `addWaymarks(room, ...marks)`, called at startup as the pilot's patch is. All in tiles; `y` is the row whose top edge is stood on. One id per mark in the whole game (a wall's id names its flag).
  - `ring`: `x, y` the ring, `to` the footing. Keep it one to three columns off the footing's edge, three rows over it, and within ten rows of the ground it is thrown from: a ring lights only in view, and a phone held sideways sees no higher. A chain is drawn to a ceiling within ten rows, else a crook standing on the footing.
  - `vent`: `w` columns from `x`, rising `h` rows. A ceiling over it ends it lower. He hovers with his feet at the top, so put the shelf's row a little below it, beside the column.
  - `crack`: the wall, and `hides`, the room behind as rows of the tile legend. The original's rows must be solid there. A light or decor inside takes `cond: 'wm_<id>'`; a `secret` chest needs nothing. Not in `temple_hall` or `upper_gallery`, whose story answers any wall that breaks.
- **The hook-ring** (`Player`, state `'hook'`, phases throw, reel, set): `Waymarks.aim` takes the nearest ring in the chain's range and sight whose whole way (up to it, across, down) his body fits, so what is lit always lands. A foe in the chain's reach keeps the chain, unless Up is held. `Player.onRing` holds only in state `'hook'`, so whatever takes him over (a transformation, the super, an exchange) lets go. Where the screen is too narrow to show a ring from its ledge, a hint tells Elior to leap for it. He moves by velocity only, so the physics step stops him at walls as ever.
- **The vent:** lift is velocity too, capped by a spring to the top of the column; it costs no breath of the Updraft, which is whole when he leaves.
- **The cracked wall:** `Waymarks.sync` writes this journey's rows into `ROOMS` as a room loads (closed or fallen, by its flag or `broken:<room>`), so the map and the picture agree, and another save slot finds its walls whole. `load` then carves the hidden room into the live grid behind the wall. `artGrid` is the grid the room is painted from and the lamps are placed by. The Trumpet still breaks one. `RoomArt.repaint` bakes only the pieces a fallen wall touches; Trumpet walls use it too (they kept their picture until the next visit before).
  - `mouth`: the opening of a hidden room, painted dark toward the way it leads (`dir`); behind a cracked wall it shows once the wall has fallen. `hide()` in secrets.ts adds it.
- No save field of their own: flags only.

### The hidden rooms

`src/game/secrets.ts`, patched into the shared rooms at startup (this build only). Nine rooms, one of each mark in each chapter:

| Room | Reached from | Mark | Second way in | Keeps |
|---|---|---|---|---|
| The Cold Kiln | the Brickworks | vent | the hoist board over the kiln loft and an air dash (the Plume widens the timing) | a Psalter Page |
| The Unfinished Gallery | the Hall of Tongues | ring | the archers' ledge, the Plume and an air dash | a legendary cache |
| The Bricklayers' Rest | the First Course | cracked wall | the Trumpet | the Brickmaker's Mould |
| The Keepers' Lookout | the Stormwall Cliffs | ring | the last ledge, the Plume and an air dash | a legendary cache |
| The Dry Scriptorium | the Drowned Library | vent | a broken shelf, the Plume and an air dash | the Dry Jar |
| The Lamp-Keepers' Cellar | the Harbour of Chittim | cracked wall | the Trumpet | the Harbour Lamp |
| The Cleft of the Rock | the Steep Places | ring | the ledge below, the Plume and an air dash | a legendary cache |
| The Ember Hollow | Under the Cloud | vent | the ledge across the shaft and the Plume, or an air dash alone from the ledges further back | a legendary cache |
| The Old Winepress | the Watchtower Hill | cracked wall | the Trumpet | the Vintage Bell |

- **Placing one:** a plain jump rises about 3.9 rows (4.7 with the vault onto a ledge) and the Plume's two about 7 (7.8). Keep a mouth's floor at least six rows over any footing under it, or the gap past seven tiles. Where higher ground stands over a mouth, give it an eave four tiles wide, or a hero falling past steers in. A window under an eave wants to be four rows high (the Cleft's), or the second way asks too fine a timing. Upright, a phone sees four tiles to a side: a ring must come into view within a leap of its ledge.
- **Off the chapters' lists:** `chapterOf` knows them (`CH2_ROOM_IDS`, `CH14_ROOM_IDS`, `FallenChapter.hidden`), so foes, gear, replays and the fall's altar follow the chapter. `RoomDef.secret` keeps them off the map until entered, and out of "Explored" always.
- **Counted apart:** "Hidden rooms", "n of 3", on the Chapters page (`chapterReplay.hidden`), and "Hidden room n of 3 in this chapter" in the find's banner. These chapters have "hidden caches" of their own (`CH2_SECRETS`, Chapter X's `caches`, `CH14_SECRETS`), in chests of the same look, so the rooms are never called secrets or caches in the game's text.
- **Paid once a cycle:** New Game+ fills the hidden rooms' chests like every other and starts the count over (a keepsake or a Page already his is not given or told again). Opening the cache adds its id to the optional `PhaserSave.secretsFound`; `settleSecrets` drops unknown ids and puts back any whose chest is in `opened`. The gift goes straight to the pack, not onto the floor.
- The shaft Under the Cloud had no way out for a hero who fell to its foot (eleven rows); a one-way step at row 29 gives the Plume one.

Verified by `scripts/waymarks.mjs`: the mechanics in a room it adds at run time (`__remnant.waymarkData`), then every hidden room.

## Chapter XIV on a plain jump, and the Bearing Wings

The owner met walls in Chapter XIV no jump cleared. `scripts/ch14-walls.mjs` measures the heroes (a plain jump lifts all
four 3.76 tiles and carries the slowest, Tirzah, 5.2; the vault makes a wall of four passable; the Plume's second jump
reaches 6.8, 7.6 with the vault), searches the tiles each room loads with (`scripts/reach.mjs`), and plays the ways it
finds. What it found, and the step put there (`remnant/src/game/rooms14.ts`; rows count down from the top):

| Room | Spot | What it asked | Now |
|---|---|---|---|
| The Siege Lines | column 46, rows 21→13, both ways | a sappers' wall 8 high: **more than two jumps; no hero passed it on them** | scaffold at rows 18 and 15 on both sides |
| The Siege Lines | columns 90 and 111, rows 25→19; the pits at 24 and 70 | 6 high; boards 4 and 5 over the stakes | blocks of three at 87 and 112; boards at three |
| The Steep Places | columns 41–47, rows 20→12 (or 31→42, rows 17→12) | 8 up, or 10 across and 5 up: **two jumps and a timed air dash** | hanging slabs between every ledge, and out of the gulf (columns 50–69, 12 deep) |
| The Fallen Walls | columns 80, 33, 100 | 5, 6 and 9 high | blocks on each side |
| Under the Cloud | rows 21→17→14→10, and the shaft at 56–61 | 4 up and 8 across, 11 deep | shelves between, and down the shaft |
| The Rent Valley | columns 60 and 71 (5), 5 (9), fissures of 6 with boards 6 up | the second jump; west, more than two | stones at the scarps' feet; boards at three |
| The Vineyard Road | the pits at 30 and 84 | boards 4 and 6 over the stakes | boards at three |
| The Dust Road | the east door, column 131 | hung 4 tiles above the road: jump at the room's edge to leave | on the road |
| West only: Olive Terraces 5, Watchtower Hill 3, Ein Shalom 8, North Pass 67, the Threshold 57 | | 6, 16, 9, 5 and 5 high | steps |

Chapters I to XIII: no door there asks more than the Plume (`brickworks`' door from the plain, the hidden chambers of
VII–XII and so on do ask it, as they were drawn to), so they stand as they were.

**The Bearing Wings** (`src/game/wings.ts`, `wingsFx.ts`; Deuteronomy 32:11): key item `bearing_wings`, one more jump in
the air for every hero. `lendWings` gives it as any room of XIV loads, or anywhere to a journey that has been there
(`beenToXIV`: this cycle's flags or rooms, or the opening's scripture, which New Game+ keeps). `Player.airJumpCount` adds
it to the Plume's and the Four Winds'; without the Plume it is the second jump. The wings' leap is the one after the
Plume's (`Player.airJump`), as strong as the first (the Plume's is 0.9 of it), with `WingBeat` behind him and the sound
`wingBeat`; a pogo or a hook gives it back (with the Four Winds worn, theirs after it). The card shows once, with no foe
near (the lore entry `deu3211` remembers; the original edition's Inscriptions pass over an id they do not know), lets
touches through to the buttons under it, and keeps to the one sentence where large text would cover them; `LESSONS` gets
one more lesson. A breach no longer spends the first air jump on the press that made it.
What it opens on a later cycle: secrets sooner (the Ashen Road's far roof without the dash; hidden rooms without their
waymark), no door. A story's line across a room (a trigger seven tiles tall or more) now stands to the ceiling, or to the
ledge above it, since a third jump cleared nine tiles: the Regent, the temple steps' fall and the Threshold were passable.
So do the arenas' gates (`World.raiseGates`), which were eight or nine tiles tall under open sky; and no door opens while
one is shut (`checkExits`), as in the original.

It is the last row of In the air on every hero's Moves page (`movesMenu.ts`).

**Numbers** (`remnant/src/core/fmt.ts`, the one formatter of both editions): `int`, `num`, `pct` and `dec` print every
stat, bonus, Power and cost: whole, with thousands separators (three figures from ten million up), one decimal at most, a
multiplier as a percent. Verified by `scripts/fmt.test.mjs` and `scripts/numbers.mjs`; the wings by `scripts/wings.mjs`.

## Psalms

POLISH_PLAN §12d. The owner chose: 3 slots growing to 7, Psalms from bosses, and effects for combat, movement, and the Echoes and partner. Data and rules are in `src/game/psalms.ts`; the menu is `src/game/psalmsMenu.ts` (a page every hero has, through `addMenuTab`).

- **One Psalm per boss**, granted with its spoils (`World.bossSpoils` → `grantForBoss`). Saves that beat bosses before Psalms existed receive them on load (`syncPsalms`: the spoils flag, `defeated_*`, or the story flag in `BEATEN`). Every hero wears the same Psalms: the stat ones are folded into each hero's own numbers (`psalmStats`, from `World.refreshStats` for Elior and `World.heroD` for the others), and the blow ones ride Tirzah's arrows and dagger, Uri's fire and Barak's lightning through `src/game/psalmBlows.ts` (`psalmEdge` before the blow, `psalmLanded` after). The Psalms page dims one that does nothing for the hero in play, with why (`psalmIdle`: for Uri, the Banner, the Cleansing and the Watch, since no Echo or partner comes out for him); the Wilderness wells do not offer those. They are saved as the optional `PhaserSave.psalms` (`owned`, `worn`).
- **Slots:** 3, plus one per Psalter Page (key items `psalter_1`–`psalter_5`, registered at startup by `registerPsalms`), up to 7, so any four fill them; the one found last, wherever it was, has a legendary piece under it (`World.pieceUnder`). The Pages:
  - two hide in secret chests (the cistern's and the Ashen Road's far roof), and one in Chapter II's Cold Kiln (Waymarks, above);
  - two come from bosses (the Crimson Marshal and the Storm Prince).
- **Effects** (`wears(save, id)` where each applies):

  | Kind | Psalm | Cost | Effect | Where it applies |
  |---|---|---|---|---|
  | Movement | Open Gate | 2 | a second air dash | `Player.airDashes`; Uri's second Flame Dash in `UriKit.update` |
  | Movement | Four Winds | 3 | one more air jump, on top of the Eagle Plume's and the Bearing Wings' (either is enough) | `Player.airJumpCount` |
  | Movement | Wind | 2 | the air dash lasts 0.28 s, not 0.2 | `Player` (airdash); Uri's air Flame Dash ×1.4 (`UriKit.dodge`) |
  | Echoes | Banner | 2 | Echo damage ×1.25 | `World.refreshStats` |
  | Echoes | Cleansing | 2 | Echo health ×1.3 | `World.refreshStats` |
  | Echoes | Watch | 2 | the partner revives twice a room | `partner.ts` |
  | Combat | Broken Idol | 1 | heavy poise ×1.4 | `Player.strike`; `psalmEdge` for the others (her kick and heavy shots, Uri's heavy fire, Barak's chains of three or more, Arc Burst, Rising Volt and Thunder Drop) |
  | Combat | Swarm | 2 | a combo's third blow strikes twice | `Player.strike`; `psalmLanded` (her kick, Uri's searing bolt, Barak's Arc Burst) |
  | Combat | Furnace | 1 | a perfect parry heals 8% | — |
  | Combat | Balance | 1 | a critical blow returns 6 Energy | `Player.strike`; `psalmLanded` |
  | Combat | Hunt | 2 | a parried attacker takes ×1.5 for 4 s | marked through the parry source's `ent`, timed on the player's clock; `psalmEdge` |
  | Combat | Refiner | 2 | a perfect parry makes the next three blows critical | `Player.psalmCrits`; `psalmEdge` (burning-ground ticks spend none) |

Verified by `scripts/psalms.mjs`.

## The Horde

POLISH_PLAN §13a. A scene of its own (`src/scenes/Horde.ts`), entered from the title (`title_horde`), from the pause menu's Journey → Modes (`addHordeMode` in `src/game/horde/entry.ts`, through the shared page's `addMode`) and with `?horde`. It reads the journey's save and writes back only when a run ends.

- **The view:** top-down. The camera shows 440 world px on the screen's shorter side, so it plays held upright or sideways; the world and the UI are separate layers with separate cameras (`Horde.wl` / `Horde.ul`).
  - The ground is a seamless generated tile per place, with rocks, bones and ruins wrapped around the camera (`ground.ts`).
  - The heroes are the story's baked fighter atlases turned to face the way they move, the Mantle and Wings atlases included (`hero.ts`).
- **The horde** (`foes.ts`): the original's foe sheets loaded as Phaser frames (Boot), pooled (260), moved by hand with no physics bodies, and kept apart by a spatial hash. Weapons query the same hash.
  - Kinds: chase, tank, ranged, lunge and drift (`defs.ts` `FOES`).
  - Foes left far behind reappear ahead.
  - Surges ring the hero every 30 s; an elite with a chest comes every 34 s.
- **Stages** (`defs.ts` `BIOMES`): six places in turn (the Ashen Fields, Shinar, the Valley of Bones, the Frozen Wood, the Blighted Marsh, the Foundry Waste), each with its foes, music and monarch.
  - Foe health and harm rise by stage (`stageHp`, `stageDmg`), measured against the run's starting strength (the strongest of the four heroes, `runPower`), so a strong journey is strong but never untouchable.
  - The monarch arrives when the stage's time runs out: the Fallen Crowns' atlases, each with a fight of its own (below).
  - A fallen monarch takes the field with it, leaves gear, and opens the stage-clear card: onward or leave.
- **The monarchs** (POLISH_PLAN §13e). `boss.ts` is what they share: a walk (faster when left behind, never as fast as a hero), a weighted choice of move by phase and distance (never the same twice running), phases at 50% and 20% of health that no blow carries it past (it holds there until the turn is made in `update`, however many land in one step), and after every move an opening (kneeling in a closing gold ring: it takes ×1.25 and its touch is harmless). `monarchs.ts` is what each does: `begin` lays a move's marks, `act` steps it.
  - **Varkhos:** `pounce` (a lane that turns with the hero, holds still for 0.66 s, then two bounds in a chain, three from phase 2), `rake` (a sector, close only), `cross` (two lanes laid quickly one on another, run in that order; three from phase 2), last `chase` (five).
  - **Morvane:** `spores` (pods that land and stay as clouds for 6.5–7.5 s), `volley` (fans of spores), `trail` (she walks him down, clouds behind her), last `marsh` (a ring of clouds with one break, then its middle bursts).
  - **Azkar:** `ring` (one ring of fire with a gap, a pair from phase 2), `quake` (marked blasts; later a line of them marching out), `furrow` (a lane of fire, then a fan of three), last `crown` (five rings whose gap turns one way). A ring's gap is never set farther round than 60% of what the plain walk covers before it arrives (`Azkar.ring`).
  - **What they lay** is `hazards.ts`: one pool (lane, blast, sweep, cloud, ring) drawn on one Graphics layer, clouds as pooled images of a baked texture. A new hazard needs its shape in `touches`, which both the blow and AUTO read; it must never harm outside what is drawn (a lane is held to its drawn ends).
  - **The rule for numbers:** from when a mark stops moving, 96 px/s and a quarter second to see it must be enough, with no dash. `scripts/horde.mjs` measures every move in every phase, upright and sideways.
  - **Health:** `BOSS_HP` (defs.ts).
- **AUTO among the marks** (`Hazards.steer`, called by `Horde.autoSteer` while a monarch stands): sixteen bearings and standing still are walked 1.4 s ahead against `risk`; the way that meets least wins, with a pull toward the next ring's gap and out by a marsh's break. If nothing on foot is clear it dashes. It takes 0.3 s to see a mark (`react`) and misses two in five (`lapse`), so it plays like a fair hand; the checks set `lapse` to 0. It goes in on an opening, and braves the crowd more the longer the fight lasts (`boss.age`).
- **The stage's event** (`events.ts`, POLISH_PLAN §13f): `StageEvents` (`Horde.event`), one object for the run, its pictures painted once and drawn on two world Graphics layers and one on the screen (the arrow, kept inside `HordeUI.edge`).
  - `Horde.startStage` calls `stage(n)`, which deals the plan (`stageEvent(seed, n)`, pure); `spawning` calls `due`, `raiseBoss` calls `close`. Today's Horde sets the seed to `day:<date>` at the camp's Begin and deals stage 1 again.
  - The numbers are `SHRINE`, `CARAVAN` and `BRAZIER`. What an event sends comes in through `Horde.enter`, from the nearer pair of edges: upright, the ordinary ring is a quarter minute's walk away.
  - The caravan is `Swarm.prey`; a foe with `hunts` (a third of them, and every raider) walks to it instead of the hero. `Foe.cursed` marks the brazier's elites. `events.gems` doubles a gem as it drops.
  - The altar's card is `Horde.gift` (a card with no level). The caravan's chest is the drop kind `cache` (`Horde.openCache`); its embers are added after the hardships' and the day's multipliers. A full field makes room for a chest (`Pickups.drop`: the farthest gem's worth joins its neighbour), and one still unopened flies home when the monarch falls (`gather`).
  - AUTO reads `goal` (with `autoHeld`: it goes at 70% health and leaves at 50%) and `shun`, and goes to a caravan's chest (`Pickups.cache`) above 30%. The brazier counts only a hero the player is steering (`Horde.steered`).
  - `bank` adds the run's wins to `HordeSave.events` (`bankEvents`); `settleHorde` repairs them and drops a `start` relic whose deed is not done.
- **Weapons** (`weapons.ts`), automatic (the heroes' own go for a monarch that stands spent, or that has no foe near it: `Arsenal.spent`; Barak's bolt strikes it first and leaps on from there, and the Beast does not ride away):
  - Elior's Covenant Blade (arcs at the nearest foe) and Tirzah's Dawn Bow (arrows at the nearest foes), each fighting only while its hero does;
  - up to four relics: Ring of Light, Pillar of Fire, Roar of the Lion, Chains of Judgment, Hallowed Ground, Crescent of Light and Crown of Frost.

  Each weapon has five upgrades. Passives (`PASSIVES`) cover might, speed, haste, area, health, renewal, gathering, fortune, precision, plenty and armour.
- **The player's acts** (`ui.ts`):
  - **Upright:** a floating stick wherever the left thumb lands; four buttons in the right thumb's arc. DASH (i-frames, clears shots), the skill (Elior's Covenant Storm, Tirzah's Rain of Dawn), the transformation (the Shadow Mantle or the Wings of Dawn, from a gauge the kills fill) and the switch.
  - **Keyboard and controller:** through the shared input service with the story's bindings (Dodge or Jump dash; Attack or a skill casts; the Mantle's keys transform; Switch, or N).
  - **Cards:** DOM panels (`overlay`) for level-ups, pause, a cleared stage and the run's end, navigable by the D-pad.
- **Teleports and impact frames** (POLISH_PLAN §13c):
  - The blade's every fourth cut is a Phantom chain (`Arsenal.phantom`): blinks foe to foe (`HordeHero.ghost` afterimages), and the hero is held (`Horde.lockHero`) until it ends.
  - The dash is a blink (`Horde.blink`): `phantomStep`, `dawnstep` or `emberStep` by hero.
  - `Horde.impact` is the impact frame: slow-motion at 6% for about a tenth of a second, a zoom punch from `baseZoom`, a ring and a shake, with a half-second cooldown.
  - Strikes from above use `Arsenal.strike`, bolts baked once (`hz-bolt-*` in `ground.ts`, the top faded by a gradient), instead of the ability sheet's column frames, which are cut off by their cell.
  - `Arsenal.anim` fades every sheet effect through its last quarter.
- **Depth** (POLISH_PLAN §13d):
  - **Evolutions:** `EVOLUTIONS` (defs.ts) pairs each weapon with a passive. `Horde.evolve` runs at an elite's chest (in place of its upgrade) and at a monarch's fall, adding the first ready weapon (level 6 plus its passive, the hero in play's own first) to `Arsenal.evolved`; each weapon's code reads that set.
  - **Tag combos:** `Horde.tagWindow` opens after a skill (1.6 s), a transformation (2 s) and a Phantom chain's last cut. `switchHero` inside it calls `tagCombo` for the arriving hero (+0.15 to their gauge, the switch cooldown 3 s instead of 5).
  - **Per-hero gauges:** `Horde.gauges`; `gauge` reads and writes the hero in play's. `trinity()` fires when all three are full (`trinityReady`, the form button's TRINITY): `HordeHero.trinity` ghosts the other two, `Arsenal.echoCuts`, `rain` and `heaven`.
  - **Rerolls and banishes:** `rerolls`, `banishes` (3 each, +1 per monarch) and `banned` (`weapon:id` / `passive:id` / `boon:id`, which `choices` leaves out). The level-up card redraws itself in place; R and B on a keyboard.
- **Lands 7–9** (`BIOMES`): the Restless Graves, the Drowned Mire and the Burning Pit, peopled by the CC0 foes (`foes-gothic`, `foes-gothic-big`; a `FoeKind` may name its `cell` size).
- **Rewards** (`Horde.bank`, once a run): the run's silver, XP worth `gemXp × (2 + stage/4)` to both heroes, the monarchs' gear into the pack, and `PhaserSave.horde` (best stage, runs, kills; optional).

- **Uri** (POLISH_PLAN §13b), the third hero, Horde only for now. The switch cycles Elior → Tirzah → Uri (`HEROES`); each hero's part is `KIT` in `Horde.ts`.
  - **Art:** Uri, the orc shaman and the Crown of Flame are painted by the original's pixel painter from the shared skeleton and baked into fighter-style atlases (`uriArt.ts`, `paintedAtlas`). The painter is switched on for the bake only, because the Phaser build otherwise draws with the vector painter.
  - **Weapon:** the Hand of Flame (`flame`): fireballs that burst on the first foe. At its last upgrade they leave burning ground.
  - **Skill:** Fire from Heaven (`Arsenal.heaven`). Its verse shows once per run.
  - **The shaman** (`shaman.ts`): out whenever Uri fights. It runs hail (`Arsenal.firefall`), a war-cry (slow) and a burning ward (`Arsenal.ring`) on its own clocks.
  - **The Crown of Flame:** the shaman merges in (hidden); meteors (+2, wider); a ring of fire at Uri's feet (`crownStep`).
  - **Strength** (`uri.ts`): his own level and XP in the optional `PhaserSave.uri`. `uriStats` scales Elior's numbers by `(uri level + 4) / (Elior's level + 4)`, held between 0.6 and 1.3; `uriGainXp` banks the run's XP to him too, tripled while he is behind Elior.

Verified by `scripts/horde.mjs`: upright touch (stick, DASH, buttons on screen), auto-weapons, a level-up card, a reroll and a banish, a tag combo, the Trinity, an evolution, the skill, transformation and switch, Uri, his shaman, his prayer and the Crown, a monarch's arrival and fall, each monarch's own fight (every move marked, walked clear of, varied, in three phases, upright and sideways), stage 2, the landscape reflow, a fall banking the run, and both ways in.

## The Wilderness (21 December 2026)

The run mode of the fast roguelite overhaul (POLISH_PLAN §22 phases 2 to 5). Its modules and small hooks:

- `game/wilderness/gen.ts` (`planRun(seed)`): thirteen places, `wild_<seed>_<i>`, and a second room (`…_<i>h`, the high door's) at
  each of the three `FORK_SLOTS` (1, 5, 9), all made at once from the seed, so no choice changes what another room
  holds. A fight room is 72–96 tiles
  wide (24 more with a fork), 22 high, its ground a column array built from chunks (`CHUNKS`, below). The left wall closes the
  way back; the right edge is the exit (a fork's two doors stand against a wall `FORK.wall`
  tiles in from it). A well is 40 wide and level, the one with the side door 56, with a chamber up in the rock over its way out. The gate is the Trial arena's shape (floor at row
  18, 56 wide), because `spawnBoss` raises the boss at tile 36 on row 18.
- `game/wilderness/run.ts`: the run's state lives in the module, not the save. `World.loadRoom` calls `leftWilds` first
  (any other room ends the run) and `enteredWild` last (foes scaled by depth and paid by `trialXpUnit`, the well, the
  gate); `World.update` sends a fall to `wildDeath`; `World.collect` and `onFoeDied` carry manna and Strands; the
  classic layer's `onBossDefeated` asks `host.wildBossFell()` before any spoils or story.
- In a `wild_*` room the World does not write `save.room`/`spawn`, `visited` or lamps, drops no shade, counts no fall
  to a boss and never rises at an altar; a replay neither ends nor burns there.
- Its cards (the well, the end) are DOM layers like Take heart's, centred with auto margins so they scroll from the
  top on a sideways phone. The home grid sideways is five to a row (nine cards in two rows).
- Patterns (phase 3), `game/wilderness/patterns.ts`: sixteen to find, eleven Psalms the wells do not offer at first
  (`BASE_PSALMS` are the six they do) and five gifts. A land's guardian leaves one as a scroll (`Loot.pattern`), the
  gate teaches one at once; a scroll is carried in the run and learned at a well for `LEARN_PRICE` manna. The lasting
  steps (`STEPS`: a spare Balm vial, Strands to begin with, a second draw of Psalms) are bought there too. Both are kept
  in `PhaserSave.wild` (optional); `wildSave.ts` holds its type and `settleWild`, apart from the tables, so the save's
  loader stays off the Psalms (the first screen). The spare vial is drunk by `Player.startHeal` once `save.balm` is
  spent, never added to it, so no save holds more Balm than its jar. The Serpent's turned fall goes through
  `WorldApi.turnFall`, which `Player.hurt` asks before a blow kills. A run's cards close when it ends (`closeCards`).
- Heat and Today's Wilderness (phase 4), `game/wilderness/heat.ts`: `World.startMode('wilds')` opens `wildsCard`
  (a plain run, each open heat, Today's Wilderness); the debug `wilds.start(seed, { heat, daily })` skips it. The
  heat's multipliers ride `enteredWild`'s foe scaling and the gate's `rushBoss` numbers; Fasting and the Furnace act at
  the well. `sealHeat` keeps the best heat passed and pays each first pass once. Today's run is ranked when
  `flags.wild_day_run` is not today; its end card records it with `recordRun(…, 'wilds')`.
- A closed app keeps the run (roadmap Next up 1): `World.persist` calls `stashWild` before each write, which keeps the
  run in memory as `PhaserSave.wild.run` (`WildRunSave`: the seed, the room's index, manna, Strands, the run's Psalms,
  gift, Patterns carried, vials, the Serpent, the wells' Psalm taken or redrawn and the rooms cleared and wells drawn by
  index, heat, daily/ranked and the date begun, kills, `t0`, the room the run began in, the gate's boss). It is written
  as the run changes (each room, a room cleared, a Strand, a Pattern, the well's choices, the gift) and on autosave and
  hide; `settleRun` clamps it and drops one whose seed, room or way home will not read. A run in memory always wins;
  one in the save alone is suspended (`suspendedWild`) and left alone by `persist`. `wildsCard` then offers only
  Resume run (land, room, heat) and Abandon it. `resumeWilds` makes the rooms again with `planRun(seed)` and goes to
  the door of the room (`left`); a cleared fight room stands empty, a well offers its card again, and a ranked run
  stays ranked only on the date it began. `abandonWilds` ends it as a fall would (a ranked run of today goes on the
  board; no pay). Every ending drops it: `clear`, the end card, and at once on a fall (`wildDeath`) or the gate's fall
  (`wildBossDown`), so closing the app on the end card cannot take a run up again. The journey's `save.room` is
  untouched; the run is inside the journey's save, so backups carry it.
- Graded rooms: `enteredWild` clears `styleMeter.peak` in a fight room; `wildFoeDied` grades the clear by it
  (`run.grades`). Below `GRADE_CHOICE` (A) the room's own Strand drops (`strandOffer(seed, i)[0]`, as before); at A or
  better `gradeCard` (`data-k` `wild_grade_<kind>`) offers the three, two kept at SSS; back gives the room's own.
  `wilds.state()` reports `grades` and the room's `offer`; a saved run keeps them (`WildRunSave.grades`, optional). Verified by `scripts/style-pays.mjs`.
- Forks and room kinds (phase 5): a land is `fight` (its far end is the fork), the room chosen (`den`, `altar` or
  `passage`), `guardian`, `rest`. `plan.ids/stops/lands/rooms` are the thirteen walked, the low doors' until
  `takeDoor(plan, slot, side)`; `enteredWild` calls it when a door's room loads (`doorTo`), so code that reads
  `stops[i]` always sees the road taken. Use `isTrial(stop)` for "a room to clear" and `depthOf(i)` for how deep, never
  `=== 'fight'` or a count. `cleared()` is the one place a room is won (counted, graded, paid), by the last foe or by a
  Passage's far line. Manna is `mannaRoll(seed, room, nth)`, never `Math.random`; everything a run pays is times
  `mannaMult()`.
- `game/wilderness/props.ts` draws the doors, signs (`signArt` in `art.ts`, also on the run card), chest, altar and lines, and
  holds a Passage's `Vent` (one shared `FirePillar` on a clock) and `Wafer`; `World.keep/addInteract/dropInteract` put
  them in the room. They never touch `save.opened`: a chest opened or an altar used is in the run's `took`.
- `game/wilderness/guardian.ts`: `raiseGuardian` makes a shared foe huge by wrapping its own instance (`strike`, `draw`,
  `think`, `flinch`), so the foes' modules are untouched; `Guardian` runs beside it (the bar through `classic.boss`, the
  second wind, the extra attack and its marks). `GUARDIANS` holds each one's size, health, tempo and attack. A hero over
  it by more than `PERCH.rise` for `PERCH.wait` is leapt at whatever its own attack is, and it drops back through a ledge
  after him; `BRACED` keeps blows alone from holding it down (Uri's fire did, from any distance).
- Marks: `rollEliteMarks` in `run.ts` puts one on every elite of a Den (`markFoe(e, id, true)`: the elite's name is the
  mode's own) and, from the second land, makes one marked elite in about half the fights (`markElite`).
- The ground: `CHUNKS` is each piece's most columns and whether it digs (`low`: only from row 18); `stitch` deals them
  from a shuffled hand, the tier's own piece (`SIGNATURE`: `ruin`, `stones`, `gallery`) in every room, and `fightRoom`
  draws again while the order is one of `avoid` (the rooms walked just before). A new piece: add it to `CHUNKS` and
  `lay`, keep its way through to rises and gaps of three tiles, and put roofs and lintels in `stone`, not in `ground`.
  `plan.chunks` keeps the orders. `scripts/wilderness-ground.mjs` searches every room of 300 seeds with the hero's own
  jump (`makeSearch` in `scripts/wild-bot.mjs`, which the walkers' `window.route` follows too).
- Cracked walls: `plan.secrets[id]` (a quarter of the fight rooms, both roads'). The crack is the chapters' `C` tile; the
  hollow behind stays stone in the rows until it falls. `World.strikeLamps` (every hero's blow and arrow) and
  `strikeWall` (Uri's shots) reach `wildStrike`, which calls the classic layer's `breakWalls`; that asks
  `host.wallFell()` before it writes `broken:<room>` into the save, and now paints the room's art again (it did not, in
  the chapters either).
- The side door: `plan.side`, a chamber over the way out of one of the first two wells, its gate `G` tiles worked by
  `World.closeGate`. The run's clock is `runSecs`: `playtime` less `t0`, so it stands still under cards and in the save.
- The accursed chest: `plan.hoard`, at the start of the second or third land's fight. `HOARD` is its count and its bite;
  `Player.hurt` asks `WorldApi.foeBlow` once a blow is about to land; only the Ward line past a full tree lessens the bite. `run.hex` counts down in `wildFoeDied`.
- The lent power: `game/wilderness/powers.ts`. `Legends.refresh` adds `wildPower(hero, worn)` to the gear's own, before it
  reads the ranks: a lent power strikes at its rank in the Codex (I if it has none), and the well, the run card and the
  toasts name it with that rank and what it adds (`rankedName`, `rankHeld`).
  `powerFor` keeps the power for a hero it acts for, else gives the one in the same place of what the seed offers him.
- `WildRunSave.got` (`niche:<i>`, `side:<i>`, `hoard:<i>`, `elite:<i>:<n>`), `hex` and `power`, all optional, are what keeps any of it
  from being paid twice. What is gained in a room not yet won and is not to be lost on resume must also go into
  `run.entry` (the hidden manna, the curse's count). What a foe drops into the lasting save (silver, materials, gear) asks
  `host.foeSpoils` first (`wildSpoils`): a Den elite's once a run, a guardian's brood's never.
- The cards are the shared `sheet` and `resultPage` (`remnant/src/ui/runPage.ts`), opened through `show` in `run.ts` so
  that the run's end closes them; the altar and the accursed chest are a `bargain` each. One that opens by itself is
  `sudden`: it lets confirm, back and taps by until the hands at play have rested (`SETTLE`), since jump is confirm and
  dodge is back. The journey's and the Horde's own such cards are `sudden` too (`scripts/sudden.mjs`). Until then the
  layer is `.settling` and its controls take no touch, so a check that presses a key waits for the class to go (a
  Playwright click does by itself; a scripted `.click()` waits 160 ms: `ghostClick` in `ui/dom.ts`).
- The words by the doors stand before them (`doorProp`), never on the wall behind, where a phone's buttons are; they and
  the side door's stand lower while they would lie under the HUD's column, pause button or objective chip (`clearHud`, `World.hudTop`).
  A Passage's clock and the accursed chest's count are `wildClock`, in the HUD's line of rounds (`Hud.roundText`). The run card's lines are `data-nav`: a page of the
  menu with nothing to focus cannot be scrolled by a controller.
- Saves: `WildRunSave.doors`, `curses` and `clock` (a Passage's seconds), all optional. `planOf(r)` rebuilds the road; a
  run without `doors` (kept before forks) at a fork's place goes back to the two doors, or stays if it had cleared it.
- The guide: `setHostGuide(wildGuide)` (shared `guide.ts`) gives the marker, trail, arrow and chip a goal in a run;
  `setHostMap(runPage)` (shared `menus.ts`) makes the pause menu's Map page the run card (`card.ts`), and the chip's
  "what now?" card reads the run (`guideHint.ts`). The original edition sets neither. The Phaser build bakes a room as it
  loads (`RoomArt.load`), not ahead, so a fork needs nothing of the shared `roomPrep.ts`.
- Balance, measured with AUTO stepped headless (Elior, level 25, no gear, sixteen seeds; rooms AUTO wandered out of
  left aside): the nine rooms' fighting takes about 340 s against 395 s before, and costs 3.5 of his health bars
  against 3.6. By land, a first fight takes 23, 36 and 45 s, a Den or an Altar 25, 43 and 67 s, a guardian 23, 37 and
  44 s. A Passage takes 13 to 18 s run steadily, so a run by two of them is the quicker and the poorer in manna.
  Measured before the Marks and the deeper ground went in.
  Verified by `scripts/wilderness-roads.mjs`, `wilderness-ground.mjs` and `wilderness-depth.mjs` (their walker is
  `scripts/wild-bot.mjs`).
- The look: `game/wilderness/art.ts` paints everything a run sets in its rooms on a `Pix` (whole pixels at one to a
  world unit, flat tones lit from the right and above, `outline()` last). `stoneOf(biome)` picks one of three stones.
  `props.ts` keeps each as a `wild-*` texture made the first time it is asked for, or a strip of frames with its
  animation (`strip`: the keeper, the altar's flame, the lamps); never paint per frame, and never import `art.ts` from
  the home screen. The keeper is the shared figure painter's (`drawHumanoid` with `setPixelArt` on for the bake alone,
  since the Phaser build leaves it off; `pixelHero.ts` puts itself into `actors.ts`'s `pixelPainter` when turned on, so
  the first screen does not carry it), baked facing each way so his light stays on the right.
- Lights: a prop's `PropLight` adds to the shared light list each drawn frame, so the darkness and the dynamic lights
  answer it as they do the room's own lamps.
- The side door's `tell(share, last)` sets its lamps, hourglass and floor light from the share of its time left.
- A guardian's `Weight` (guardian.ts) draws its shadow and a pool of eight billows, one pair a stride or a landing.
- Icons: `emblemIcon` (Strands, gifts) and `patternIcon` (a scroll) in `icons.ts`; an `offer`'s `pic` and `iconRow`
  place them. On the ground the same art is drawn through `dropArt.draw`, a hook of the shared `props.ts`
  that the original edition leaves null. Verified by `scripts/wilderness-look.mjs`, which renders the same frame with
  and without each piece.

## The home screen

`src/scenes/Title.ts` with `src/game/home.ts` (styles `home.css`, icons `ui/homeIcons.ts`: the first screen loads no other
menu styles). The canvas keeps the night and Elior idling behind the wordmark (his action atlas, placed on the DOM's
`.hm-stage` box); the rest is DOM (`hm-` classes). On one side the journey: where you are, level, New Game+, silver, a cell
a chapter, Continue (or Begin), then New journey (a second press), Back up and Restore, and any live-game slots to bring
over. On the other, or under it upright, today's next call and a row for each open place of the Rest (`posts.ts`), each with
its record, then what opens the next (the shared checks run against the save through `withSave`). A new save sees only what is open.
A row for a journey mode starts the world with `{ mode }`; `World.startMode` waits for the room to settle, then enters it. All
calls and the Chronicle are `homeCards.ts`, fetched when opened. `data-k` hooks: `title_first`, `title_second`,
`title_live_<i>`, `title_<mode>`. A mode's start fades the page and the camera before the scene changes (`Home.leave`).
Verified by `scripts/home.mjs`.

Behind it, `src/game/homeBackdrop.ts` paints the night once into canvas textures (sky, stars, moon, light shafts, far ridge
with a castle and lit windows, fog banks, the near ridge where Elior stands, a vignette) and only moves them: the layers
lean with the pointer and follow the page's scroll by depth, fog drifts, ash falls, and lightning strikes far off every
7–16 s (not with Reduce flashes).

## The Item Crash

`src/game/itemCrash.ts`, called from `classic/hero.ts` when Sub is pressed with Up held and `CRASH_COST` hearts are in
hand (otherwise the ordinary throw; Up + Heavy is still the ordinary throw). It spends the hearts, holds the world a
breath (`slowTime`), names the Crash in a banner and puts the shared sub-weapons' own projectiles (`SubProj`) into the
room on the scene clock: the Dagger Storm (six volleys both ways at three heights), the Axe Wheel (ten in a fountain),
the Holy Flood (seven flasks from the top of the view across its width), the Grand Cross (a pillar of light, then
crosses out both ways at three heights) and the Five Smooth Stones (1 Samuel 17:40, KJV: one aimed at each of the five
nearest foes). Verified by `scripts/item-crash.mjs`.

## Reactions between elements

`src/game/reactions.ts` (roadmap "Reactions between elements"), Phaser only; the shared code gained one word, the
`tag: 'water'` on holy water's hits. `World.heroHit` is the one door: `Reactions.land` reads the foe as the blow found it
(before `HeroPowers.onHit` lays the weapon's element on, so a frost blade's own last blow can Shatter), then `settle`
clears a spent chill. The Chariot's road at rank III slows with the same `chill` but is fire (`roadSlow`): it neither
Shatters nor is held by the wet. A neighbour the burst fells feeds Brimstone (`Legends.fell`). The blow's element is the hero's (`World.blowElement`: Uri fire, Barak lightning, Tirzah her
arrow's, Elior his weapon's); a kit that knows better passes a `BlowNote` (`breaks`: a combo's last blow, a plunge, her
piercing arrow; `el`: the chains' fire). Light ticks (`rally` false) set nothing off.

| | Set off by | Does | Again after |
|---|---|---|---|
| Wet | water at the feet, rain under open sky (read five times a second), holy water (`ClassicLayer.hitEnemies`) | 6 s; a drop beside the health bar; Chain Lightning +1 leap a cast (`discharge`), frost held 4.4 s | 5 s dry after Steam |
| Shatter | a breaking blow on a chilled foe | 0.6 of a blow and 4 poise, 0.2 to three within 64 px, no push, the chill spent | 5 s |
| Steam | fire on a Wet foe | 40 poise, a 0.55 s reel, dry | 8 s |
| Shock | lightning on a Wet foe | 10 poise, held 0.6 s | 6 s |

Cooldowns are per foe, one reaction a blow. A boss (native or classic) loses at most a twentieth of its poise and never
the last point of it, takes no damage and no hold, and waits longer; so does a guardian of the Wilderness, whose `isBoss`
is set. A Warded foe's turned blow never reaches `heroHit`, and `land` passes over whole stone skin (`stoneWhole`, the
shared affixes.ts), which has cracked by then if the blow was a heavy one. In `Player.strike` one value (`weighty`) is both
the blow's `cracks` and its note's `breaks`. A burst's own wounds are tagged `under`, so a ward beside it does not turn them. An armoured foe that did not flinch is not held; an
elite is held half as long. Words, marks and drops are fixed pools (a blow through a crowd says the word once and marks
the rest), particles are the shared `fx` pool, Shock's arcs are `Player.zaps`. The one-time lines are
`SaveData.coached['rx_*']`, so Replay tutorials brings them back. `reactions.on` exists for weighing a fight with and
without them. Verified by `scripts/reactions.mjs`.

**Landed with a strike waiting** (`updateAttack`, `updateBarak`): a press queued in an air strike that comes due on the
ground opens the ground string (a heavy, the charged blow; Barak's palm, the Spark String), where it used to play the
air's next blow on the floor. Verified by `scripts/combat-moves.mjs`.

## Bosses that read a habit

`src/game/counsel.ts` (roadmap "Bosses that read a habit"). The bosses live in `remnant/src/game`; when free to act each
asks `answers(this, habit)` (`remnant/src/game/counsel.ts`), and only a host that called `setCounsel` can say yes. The
World makes the `Counsel`, feeds it (`Player.beginRoll`, `Player.noteStyle`, its own ten samples a second) and clears it
with the room. A yes spends the cooldown, rings the boss and, the first time in a fight, speaks his line
(`Hud.caption(text, secs)`: the shared caption, on its plate over the floor, clear of the touch buttons and the tips, at
Settings → Text size; it goes by itself after `secs`, through a turn of the phone, and with the World).

| Boss | Habit (Hard) | Answer | The way out |
|---|---|---|---|
| Crimson Marshal | two chained rolls in 5 s | a combo of two cuts, the second held overhead 0.74 s; it glints 0.32 s before it falls | wait for the glint, roll once |
| Locust King | Balm drunk within 250 px | one dive at once, hanging 0.66 s over its mark so the drinker can move | off the mark as he drops |
| Weigher | eight blows of one kind running (a whole string is one kind; one press is one blow, and the shaman's chants and the Firestorm's falls are none) | his count opens underfoot and runs out both ways | walk out one way |
| Prince of the Storm | off the ground 55% of the time | both wings beaten down: strikes only who is off the stones, above a drawn line | come down |
| Prince of Grecia | beyond 92 px, not closing, half the time | his charge, wheeling to come back once | jump or roll it, twice |

The shares are of the last 6 s of fighting that count (at least 3.5): not his intro, his knees or a cutscene, nor the
Storm's time aloft and Grecia's winds, which ask for the habit themselves. A leap with the Bearing Wings hangs 1.41 times as
long (0.93 s to 1.31 s), so for a hero with two jumps in the air the 55% is 78% (`airShare`; never above 90%). Switching hero forgets everything. `SHARP`
holds the three difficulties (13, 10 and 30 s between answers; Normal also asks for far more of a habit). Damage is each
move's own. Verified by `scripts/counsel.mjs`.

## The Watch

POLISH_PLAN §18. An idle game of its own (`src/scenes/Watch.ts`, scene key `watch`), entered from the title (`title_watch`) and from Journey → Modes (`addWatchMode` in `src/game/watch/entry.ts`). A fresh Elior at Watch level 1 keeps a ruined wall: foes walk in from the right, he strikes on his own, every kill pays coins, and coins buy upgrades.

- **Numbers** (`src/game/watch/defs.ts`, free of the scene so the test and offline pay read the same curves): eight tracks (`TRACKS`, cost `base · rate^level`, ×2 at 25, 50, 100…), foes ×1.10 a stage, ten kills a stage, a gate's boss every tenth stage on a 30 s timer (fail it and he falls back a stage with auto-push off until Challenge). `watchStats` folds the tracks, the Watch level (+3% each) and the Seals (+5% each).
- **His levels** (`UNLOCKS`): Covenant Strike at 5, the Pillar of Fire at 10, a shadow at 8, 20, 40, 70, 110 and 150 (`SHADOW_LEVELS`), the Shadow Mantle at 25 (a gauge from kills; ×1.7 blows, ×1.2 swings for 15 s). Tirzah (150) and Uri (300) are listed for later phases.
- **The view:** the wall is a 300 × 176 world shown through a camera viewport (`fit`): upright, a strip under the coin bar; sideways, the left half. The panel, tabs (Upgrades, Hero, Ascend), toasts and the welcome card are DOM (`src/game/watch/ui.ts`, classes `wt-`, `data-k` hooks `wt_*`). Art is the main game's: Elior's action atlas (and its Mantle bake), the Horde's lands and foe sheets, the Fallen Crowns as gate bosses, the shared impact and ability sheets.
- **Away:** `offlinePay` pays half the recent coin rate (an average kept every 10 s) for up to eight hours, on a welcome card when the player was gone a minute or more. The scene saves on hide and on leaving.
- **Ascension** (`ascendShow.ts`, `ascension.ts` `GIFTS`): when gate 2 falls, then from stages 31, 41, 51 and 60 (`CALLS`), two taps trade the run (stage, coins, upgrades) for Seals (`sealsFor`); his level stays.
- **The journey:** a gate's first fall pays 25 silver × the gate, once ever (`WatchSave.paid`), and Gates 10 and 25 add the Midnight and Lamp capes to `store.capes`. Nothing else crosses over.
- **Save:** the optional `PhaserSave.watch` (`WatchSave`, `newWatch`; `blade` is optional).
- **Places** (`src/game/watch/scenes.ts`): each gate (ten stages) stands in one of eight CC0 scenes (graves, autumn wood, mire, town at dusk, nave, sleeping town, broken quarter, castle depths), then round again. `buildScene` scales a scene's layers to stand on the floor (`FLOOR`, a little below the fighters' feet) as tile sprites, sets its props from the `watch-props` atlas and paints the ground band; clouds drift and, between stages, the layers pass by their `par` (he walks on). Each scene has its own five foes and gate holder (`WATCH_BOSSES`: a Fallen Crown, the winged demon `watch-demon`, or a great one of a foe sheet). The layers load in `Watch.preload`, the first time the Watch opens.
- **Movement:** `D.isRush(stage)` (even stages but bosses): he runs (`RUN`, at `RUSH_X`), the place scrolls past (layers by `par`, props wrap), and each foe that reaches him takes a running cut (`dash`/`b4`); one that stands is `engaged` and he stops to finish it. On holding stages he steps up to meet the first foe (to `HOME + 34`) and swings a three-cut chain (`b1`, `b2`, `b4`). `hx` is where he stands; the shadows and bars follow it.
- **Abilities** (`D.ABILITIES`, the Skills tab): Covenant Strike (5), Pillar of Fire (10), Phantom Step (15), Whirlwind (22), Rising Comet (30), Balm (40), Last Watch (60). Learned and levelled with coins (`abilityCost` ×2.1 a level, to 25; `abilityMult`, `abilityCd`), kept through an Ascension. `slotsAt` (2, 3 at 25, 4 at 60, 5 at 100) of them go into the fight (`loadout`); `Watch.cast` uses one when it has something to strike, by itself with AUTO (`autoSkills`) or from the skill bar at the top of the panel (`wt_cast_<id>`, its wait shown round it). Phantom Step and the Last Watch are staged (`startCine`): the world runs at `CINE_SLOW`, a dark veil falls, the camera draws in and follows him mark to mark (`STEP` 0.42 s each), with afterimages and slash arcs. Older saves keep Strike and the Pillar by level (`migrateWatch`).
- **Shadows** (`src/game/watch/shadows.ts`, the Shadows tab): the main game's nine Echoes, wearing their Echo sheets (`echo-vanguard`, `echo-sovereign`; the Undying Captain the veil sheet's spearman). From stage 3 the sixth foe of each stage is an elite (gold, ×1.3 size, ×5 health and coins) and leaves 1 essence of `ESSENCE_OF[kind]`; a gate's holder leaves 3 of `BOSS_ESSENCE[boss]` and 1 of the Marshal's. `UNLOCK_COST` raises one, `levelCost(lv)` levels it to 30 (stage II at 10, III at 20, with the species' stage names and abilities). The team (`w.team`, `SHADOW_LEVELS` slots) fights as a `ShadowBand` by role: guardians take a share of his blows (Aegis, `aegis()`) and bash; fighters strike with a Breaker Rush every fourth blow (a seismic finish from II, healing him from III); ninjas blink to a foe with a thrown star (doubles from II); rangers shoot the furthest foe (piercing from II, a Rain of Dawn from III); mages fire chilling volleys (Starfire from II, chain lightning from III); healers mend him. A Marshal or the Locust King in the band makes the rest fight harder. `migrateWatch` gives an older watch the shadows its level used to give.
- **Numbers:** each upgrade card shows the stat itself, now and after the purchase (`D.trackStat`; ×1, ×10 or Max), the next doubling for Attack and Health (`nextMilestone`), and buys on while held. A stat line under the stage bar shows his blow, health (red when low), swings a second, damage a second (`dpsOf`) and coins a second; the Hero tab adds damage and coins a second and the guardians' share.
- **Layout and ability effects:** the wall starts just under the bar over it (`WatchUI.placeHud` measures it; sideways a wall too tall for what is left narrows), the stat line is five fixed columns, and the cards put the price along their foot so nothing wraps or clips on a narrow phone. Damage numbers stay inside the wall and stack. Each ability lands with its own effect (`Watch.play`, rows of the `vfx-abilities` and `vfx-impacts` sheets; `landFx`, `closingFx`), sparks, a flash (off with Reduce flashes), a shake and a short hit pause (`stopT`), and its name is called over the wall (`WatchUI.callout`). Rising Comet throws the foe up (`liftT`) and a falling star lands on it; Phantom Step and the Pillar of Fire only take foes in sight.
- **The Watch's pacing and days** (POLISH_PLAN §19 phase 3): `src/game/watch/balance.ts` plays a plain player through six Ascensions on the stage model (`pace()`, `window.__remnant.watchPace` in debug) and `scripts/watch-pace.mjs` checks the idle-economy skill's targets (the first upgrades seconds apart; each Ascension at most ×1.6 the last and reaching as far or further). `src/game/watch/daily.ts`: `rollDays` (local midnight; ISO weeks; the streak's one forgiven miss a week), `claim`, `openChest` (`ODDS`, `PITY_RARE`, `PITY_EPIC`), fed by `tally` from the scene (kills, elites, stages, gates, casts, upgrades, and the away run). Save fields `tally`, `daily` (optional; repaired in `migrateWatch`).
- **Feel** (POLISH_PLAN §19 phase 2, `src/game/feel.ts`): `smoothShake` puts a trauma shake inside a scene's camera (`camera.shake(ms, intensity)` still works and starts at the same strength, then rolls on a smooth two-wave path and settles; a second blow builds a little on the first; `shakeEffect.isRunning` still reports it). `frameFreeFollow` sets the follow's lerp each frame from real time (`1 − (1 − l)^(dt·60)`), so 60 and 120 Hz follow alike. `TIERS` / `impact` (none, small, medium, large, huge: shake, hit-stop, vibration) land the Watch's and the Horde's blows. The World, Horde and Watch install both in `create`. Checked in `scripts/feel.mjs`.
- **Art direction and checks** (POLISH_PLAN §19 phase 7): `art/ART_DIRECTION.md` is the look every new image follows (palette roles, outline, light, sizes, pivots, families with their seeds); `art/tools/review.py` checks delivered art against `manifest.json` (now with `pivot`, `licence`, `approval`) and makes a contact sheet, through the create-game-assets skill's own scripts beside it.
- **The Watch's own look and its feats** (POLISH_PLAN §18k–l): `src/game/watch/ui.ts`'s stylesheet sets the Watch's palette as tokens on `.wt-root` and `.wt-card-layer` (`--bg0`…`--aqua`, `--acc` per tab through `.wt-panel[data-tab]`), the rounded type in `--wf`, icons for the tabs (`TAB_LOOK`) and the upgrade tracks (`TRACK_LOOK`), and folds explanations into `tip()` (`<details>`, reachable by a controller: the layer's `nav` includes `summary`). Feats: `src/game/watch/feats.ts` (`FEATS`, `checkFeats` from `refresh`, `featBonus` folded into `watchStats`, `titleOf`); the Feats tab; `watchStats` on the debug API. Checked in `scripts/watch-feats.mjs`.
- **Backup and restore** (NEXT_PLAN A1): `src/game/backup.ts` is pure storage (`collect`, `check`, `restore`, `undoRestore`, the reminder's rules, each taking a store so tests can pass a `Map`); `backupUi.ts` builds the three buttons used by the pause menu's Settings, Save page (`ClassicLayer.backupMenu`, which the shared `savePage` in `remnant/src/ui/savePage.ts` asks the world for, like `recoveryMenu`) and by the home screen (`Home.keeping`). `freezeSaves` (`save.ts`) stops every `writeSave` between a restore and the reload. The debug API keeps the boot's entries beside the world's (`__remnant.backup`). Checked in `scripts/backup.mjs`, with a second browser context as the new phone.
- **The Sundered Chains** (POLISH_PLAN §20): `src/game/chains.ts` holds the moves (`CHAINS`, `isChainMove`), the body clips baked into the action atlas (`CHAIN_CLIPS`, drawn unarmed in `actionArt.ts`) and `ChainFx` (pooled links, blade, fire trail, embers; textures painted in `makeTextures`). `player.ts` adds the `hook` state and `chainPressed`/`chooseChain`/`startHook`/`updateHook`/`hookBite`/`kindle`; a chain move's reach is its box's own width and its tempo its own (`blade()`, `startMove`). The shared input gains the `chain` action (`core/input.ts`; `Y`, no controller button by default) and `ui/touch.ts` gains `addHostControl`, which lets this build place and edit a touch control the original never builds (the CHAINS button, `Hud.ts`). `World.grantChains` sets the flag once Chapter I is done. Checked in `scripts/chains.mjs`, which waits on the game's own clock (`player.clock`), not the wall clock: headless, the World scene runs slower than real time.
- **The Ascension tree and relics** (POLISH_PLAN §18m): `src/game/watch/ascension.ts` holds the tree (`NODES`, `buyNode`, `resetTree`, `sealsFree`), the relics (`RELICS`, `rollRelic` with its pity, `toggleRelic`, `worn`) and `ascendBonus`, which `watchStats` folds in, adding `holder`, `bossTime`, `cdMult` and `shadow` to the stats. The scene applies them where they act: a holder's blows in `damage`, its clock in `startStage` (`bossTimeMax`), the abilities' waits in `cast`, the shadows' blows in the band, the Forced March in `ascend`; `rollRelic` runs on every holder's fall, live and away (the welcome card lists them). `offline.ts` reads the same stats and the Long Vigil's hours (`awayCap`); `balance.ts` buys the tree after each Ascension. Save fields `tree`, `relics`, `worn`, `relicPity` (optional; repaired by `migrateAscension`). The debug API adds `watchAscension` and `watchMigrate`. Checked in `scripts/watch-ascension.mjs`.
- **Menus for every hand** (POLISH_PLAN §19 phase 5): `main.ts` installs the original's menu navigation at boot (`installNav`, now idempotent) and applies Settings → Text size (`applyTextSize`). The home screen (`src/game/home.ts`) and the Watch's panel (`src/game/watch/ui.ts`, one `.wt-root` for the bar and the panel; its welcome card a layer of its own) are `pushLayer` layers with `nav: 'button'` / `'button, select'` (`Layer.nav` in `remnant/src/ui/dom.ts`); the Watch polls the controller in `update`, maps L1/R1 to tabs and ○ to its Leave button. The panels' font sizes are `calc(Npx * var(--fs-k, 1))`. Checked in `scripts/pad-menus.mjs`.
- **Allies that choose** (POLISH_PLAN §19 phase 4): the Echoes and the AI partner pick foes by utility scoring (`remnant/src/game/utility.ts`; `EchoUnit.scoreFoe` and `ORDER_WEIGHTS` in `remnant/src/game/echoes.ts`) through `bestEnemy`, which this build's squad implements beside `nearestEnemy` (`src/classic/squad.ts`, with the line-of-sight check). The Watch's ranger, mage and ninja choose with `pickFoe` (`src/game/watch/shadows.ts`; `BandFoe` now carries `hp`, `max` and `elite`; `watchPick` on the debug API). Checked in `scripts/allies.mjs`.
- **Measured performance** (POLISH_PLAN §19 phase 6): `scripts/perf.mjs` profiles the Horde at 120 foes, the Watch at ×3 and the King of the North (step-time percentiles, CPU self time, texture uploads and canvas read-backs by caller, sampled allocation; profile an unminified build, `npx vite build --minify false`). It reports only, so it is not in CI; the numbers and budgets are in the plan. Settings → Show frame rate works here (`src/game/perfMeter.ts`): fps, the frame and its worst, the script's share (`prestep` to `postrender`) and the World's quality tier, in a DOM line above the bottom safe area; fixed buffers, nothing allocated per frame. Checked in `scripts/smoke.mjs`.
- **Saves kept safe** (POLISH_PLAN §19 G2): `src/game/saveGuard.ts` keeps the save each write replaces under `<key>.bak` (only one that still reads), restores it on load when the save will not read, and drops it with a deleted slot; both save paths use it (`game/save.ts`, `classic/shim/save.ts`). `settle` and `migrateWatch` repair damaged amounts (NaN, null, negative) instead of refusing the save. Checked in `scripts/watch.mjs` (a save cut short, then damaged numbers).
- **Big numbers** (§19 G1): the Watch's `fmt` rounds before it picks the suffix (999,950 reads 1.00M, 9,999 reads 10.0K).
- **The screen's full height:** an installed iPhone app (status bar black-translucent) can report a window short by the status bar while drawing from the top, leaving an empty band along the bottom. `appHeight` (`src/game/screen.ts`) then uses the screen's own height (only for a standalone app and a shortfall of 100 px or less) and publishes it as `--app-h`; the canvas, `#game`, `#ui`, the home screen, the Watch's panel and the Horde's cards use it. Checked in `scripts/watch.mjs`.
- **Below the status bar:** the Watch's bar is placed by CSS (`calc(max(env(safe-area-inset-top), …) + 10px)`, as the home screen is), not by the inset read at start-up, which an installed iPhone app can report as 0 before its status bar settles; the wall refits when the bar moves. The Horde's controls re-measure the insets on each layout and once a second, and lay out again when they change.
- **Away** (`src/game/watch/offline.ts`): on entering, the time since the Watch was last seen runs at half speed (twelve hours at most) through `simulateAway`, a stage-by-stage model of the live wall (his damage a second with a share for shadows and abilities, the foes' blows against his health carried from stage to stage, the holder's timer). It is applied at once (`applyAway`, gates paid through `payGate`) and saved; the welcome card reports stages, levels, foes, gates and essence, and what stopped him. `scripts/watch.mjs` sets four minutes away beside two live minutes.
- **Speed:** ×1, ×2, ×3 (Watch level 40; `SPEEDS`, `wt_speed`): `update` runs that many steps a frame; a staged combo always plays at ×1.
- **Armoury:** the first fall of gates 1–8 wins a blade (`D.BLADES`, ×1.1 to ×2.25 blows); Hero → The armoury wields one (`Watch.wield`). `actionAtlas(sc, 'elior', 'blade', mantle, true, null, blade)` bakes him holding that sprite (`FighterRig.drawBlade` turns it onto the weapon's line).

Verified by `scripts/watch.mjs`: the title entry, no unearned shadow, an elite's essence, raising, levelling, team slots, roles and Aegis, a boss's Marshal essence, an older watch keeping its shadows, rush and holding stages, ×2 and ×3, abilities learned, levelled, taken in and tapped, Phantom Step staged and slowed, the scenery changing with the gate, the new foes, the demon at Gate 1, its blade wielded, a fresh Elior, the cost curve and a locked track, stages and levels from two and a half minutes on the wall, a boss lost to the timer and won (silver paid once), shadows and the Mantle at level 26, an Ascension for Seals, and three hours away paid on the welcome card after a reload.

## Legendary Powers

POLISH_PLAN §14a. The table, drops and Codex rules are shared (`remnant/src/game/legendary.ts`); the effects are this build's (`src/game/legends.ts`, `World.legends`).

- **Data:** `ItemInst.legend` (one power per piece), `Loot.legend`, `SaveData.codex`; all optional. Item names end in `✦ <power>`, and the item cards (`legendLine` in the shared menus, Tirzah's gear page) say what it does.
- **Drops:** `World.gearDrop` (elites `LEGEND_CHANCE.elite`, foes `.foe`), chests (`.chest`), `World.bossSpoils` (once a boss, flag `lg_spoils_<key>`; every time in the Trial arena; never in the boss rush), the Horde's monarch spoil (`Horde.bossFell`, banked with the run) and the Trial's wave prize (`grantWaveLoot`: every fifth wave, and 15% of the others). A dropped one calls `World.legendDropped` from the classic layer's `spawnLoot`.
- **Effects:** `Legends.onHit` (his blows, her dagger, Barak's lightning), `onArrow` (her arrows), `onParry`, `onDodge` (and her Dawnstep, Uri's Flame Dash), `onSlam` (a plunge's landing), `kill` (Brimstone, also for foes the powers or Uri's fire fell), and Uri's and Barak's own: `onCombust` (Coals of Juniper: three patches of coals), `onChain` (the Returning Bolt: Chain Lightning's last foe leaps back to its first, from `discharge` in `barak.ts`) and `onDrop` (the Field of Static: four seconds of shocks where the Thunder Drop landed). Kindled Heart is read by `UriKit.update` (Heat cools half as fast, with a floor at Warm once reached). `Legends.refresh` reads the hero in play's worn gear (`wornLegends`; Uri's and Barak's from their kits) on every stat refresh and twice a second. Pools: 24 queued strikes, 24 fire patches, 14 seeking bolts, three swords, one static field; `clear()` on leaving a room.
- **Whose powers:** `legendsFor(hero)` is what drops for a hero; `legendActsFor` what acts (Uri and Barak, in Elior's kinds of gear, also carry his). `World` and `Horde` set `setLegendWearer` so a drop of Elior's kinds rolls the fighting hero's powers (`dropHero`); the shared Trial prize uses it too. Uri's and Barak's powers imprint onto Elior's kinds of gear.
- **Codex:** `sellItem` and `dismantleItem` call `learnLegend`; Dov's Imprint tab is `imprintPage` in the shared `ui/forge.ts`; Collection → Codex (`src/game/codexMenu.ts`, through `addMenuTab`) lists every power.
- **Ranks:** `SaveData.codexRank` (2 or 3; a learned power without one is rank I; settled by `settleCodex` in `migrateSave`). `teaches` says what breaking a piece down would do, `learnLegend` does it; `ItemInst.taught` marks a piece that was sold (so a buyback cannot be sold again for a rank) or imprinted. The words and numbers are `legendRanks.ts`, which the first screen does not import. `Legends.refresh` reads each worn power's rank and `Legends.k(id)` is its multiplier. Rank III's changes: the Chariot's road slows (`bind`: the frost's `chill`, worn as `burn`), thunder bursts at its last foe (a boss is wounded by the burst and loses no poise to it), two lesser pillars, Gideon's swords remove hostile shots (`enemyShots`), Brimstone leaves the ground burning, two lesser falling stars, Uri's coals keep his Heat (`coalsKeep`), Barak's field pulls. The rest are ×1.3; the Kindled Heart cools at two fifths, then a third.
- **What rank III is worth** (measured, `scripts/legends.mjs`, a row of six): rank II ×1.15 for all. Rank III: ×1.30 for the eight it only enlarges; Chariot, Gideon, Coals and Static Field ×1.15 (their change is not damage); Thunder ×1.34, Brimstone ×1.36, Falling Star ×1.44, Pillar ×1.47 (the extra strikes reach the crowd; the first foe takes ×1.15). ×1.29 on average over the sixteen that wound. In a whole fight, Elior at level 60 with seven powers worn, the same presses for sixteen seconds and his own blows counted: rank III over rank I is +11% on six foes and +9% on one.

Verified by `scripts/legends.mjs`: a boss's drop and its moment, the elite and foe rates, each of Elior's eight and Tirzah's six powers firing from its hook and wounding foes, his powers asleep while she fights, a power on Barak's own helm acting for Barak, Uri's and Barak's four from their real moves, drops and the Chronicle's piece rolling for Barak, the blow Psalms on Uri's, Barak's and Tirzah's blows, the Bucklers on Barak, the Psalms page's dimming, dismantling into the Codex, Dov's imprint for silver and shards, each power's worth at each rank, rank III's changes, the ladder through Dov's forge onto a helm already worn, a buyback and an imprint teaching nothing more, the lean of the drops, the card, the Codex page and the banner naming the rank, and the save keeping it all.

## Gear that keeps pace

The roll is shared (`remnant/src/game/loot.ts`); the depth and the hero lines are this build's.

- **Depth:** `World.gearDepth()` gives `rollGear` and `archerDrop` the hero in play's level (`heroLevelOf`: Tirzah's, Uri's and Barak's own) and the room's chapter; `trial_arena` counts `trialChapter(round)` (five rounds a chapter) and a `wild_*` room the furthest chapter reached (`reachedChapter`), never shallower than that. The Horde's monarch spoil uses the stage + 1 (to XIV). The Power is `gearPower(level, chapter)`; the pool opens Chapter II's and III's plain pieces and the Judgment Greatsword at V; the rarity floor rises a step at VI and XI and the cap is Covenant from VII (`gearRarityCap`). Without a depth (the original's foes) the roll is as it was.
- **Hero lines:** `rollPerk` (`src/game/gearPerks.ts`) gives an Epic or better drop a line 35% of the time: on Tirzah's slots hers (Keen) whoever finds it, on Elior's kinds Uri's (Banked) or Barak's (Forked) only when he is in play. `ItemInst.perk` / `Loot.perk` are optional; `perkLine` shows them on the item cards and names end in `◆ <line>`. The kits read `perkCount` (counted at most four times a second): `barakStrike`, `UriKit.update`'s cooling, `Bow.fire`.
- **Store:** `storeChapter` runs to XIV; `priceScale` holds at the highest chapter's XP scale so far; `CURIO_POWER` goes on to 580.

Verified by `scripts/gear-pace.mjs`: Power 18 at level 5 in Chapter I against 419 at level 80 in XIV, every drop there above every one here, the same legendary 46 → 319 attack, the original's roll unchanged, the Trial's round and the Wilderness, Barak's own level, the lines only on their heroes' drops, Forked's leap and its cap, Banked's slower cooling, Keen's extra pierce, and the store past X.

## The Unshorn

POLISH_PLAN §16. Elior's third transformation, Phaser build only. `Player.formT`/`formMax` hold it; `Player.moves` returns `FISTS` (shared `weapons.ts`) while it lasts, and the atlas bakes a `fists` family (`actionArt.ts` `ArtFamily`) with `FighterRig`'s `unshorn` look: the C11 parts (`UNSHORN_PARTS`, texture `fighter-parts-unshorn`) and the C12 mane and tail frames (`LOCKS`, `unshorn-mane`), laid on bones by `put`. `HeroPowers.tryTransform` ascends from the Shadow Mantle once `flags.unshorn` is set; `HeroPowers.ascend(seconds)` is the burst; `multiplier` is the Mantle tier's ×1.3. `Player.punchImpact` is every blow's weight (its bursts are the V09 sheet, `Visuals.burst(..., 'vfx-unshorn')`; the sound is `punch`), and the slash arc is hidden in the form. Dodge in the form is `Player.cloudStep` (its clones are pooled sprites stepped by `stepClones`); Transform pressed twice during the Mantle's charge sets `HeroPowers.doubled` and ascends straight away. Foes and bosses scale with the hero in play through `remnant/src/game/might.ts` (`World` points `setMightLevel` at `heroLevel`). `game/awakening.ts` stages the unlock in the King of the North's fight (`Player.deathless` keeps him on 1 health through the beating; during the prayer `Player.staged` hides the sprite while the C15 frames `unshorn-awakening` play) and grants it to journeys that already beat the king. Verified by `scripts/unshorn.mjs`.

### Barak’s storm abilities in chapter combat

After the relic awakens, Q / E / R (or the three skill buttons) cast Piercing Current, Thunderclap, and Forked Spear.
Piercing Current winds up for a moment before the lightning-hand rush. Thunderclap breaks nearby guards on either
side. Forked Spear pierces a narrow line ahead. Perfect parry discharges a countershock, and a ground dash shocks
each foe it passes once. A full Rally powers Skybreaker (T), three overhead strikes. At level 25, a full transformation
gauge unlocks Tempest Beast (G), with its own eight-pose sheet, faster ground dash and accelerated running speed.

Barak’s moveset (`BARAK_MOVES` in `game/barak.ts`, run by `Player.startBarak` / `updateBarak` in the `'lightning'`
state): Strike ×3 is the Spark String (jab, jab, Arc Burst), Up + Strike the Rising Volt (a launcher), Dodge then Strike
the Flash Jab; in the air Strike is the Static Palm (it holds him aloft, three a jump) and Down + Strike or Heavy the
Thunder Drop, which rings out on both sides where he lands. Heavy is Chain Lightning; held for `THUNDERHEAD_T` it is the
Thunderhead, five foes and a longer reach. A lunge never carries him past a foe already at arm's length. In the Tempest
Beast every move strikes a third harder and reaches further, and every jab and chain leaps once more. Each move is a row
of the move sheets, wind-up on frames 0–1 and strike and recovery on 2–3; the Thunder Drop dives on the Flash Step's
pose and lands on the Thunderclap's.

Barak's lightning and teleports: `game/lightningFx.ts` draws every arc (pooled, re-jittered each frame, a glow under a
white core, forks; Reduce flashes stops the flicker), owned by the player as `zaps`. `Player.startBolt` runs a teleport
chain (state `'bolt'`, `BOLT_HOP` seconds per foe, `gatherBolt` choosing foes he can stand beside, a lightning trail and
an afterimage per jump): the Lightning Step (the Beast's dodge, one foe ahead), the Chain Rush (Strike after the Arc
Burst, three), the Storm Chain (the Beast's third Spark String strike, up to six, `slowTime` about him, ending in a
three-bolt strike from the sky with a ring, a shockwave and `finale`), and the Sky Pursuit (Strike after the Rising
Volt: up to the launched foe, then the Thunder Drop). Strike presses are buffered two deep, so a fast mash never drops
a link. In the Horde the Tempest Beast rides each Chain Lightning volley to the last foe it struck (`Arsenal.ride`).
Becoming the Tempest Beast is the Thunder Descent (`Player.beastDescent`, called by `HeroPowers` as the change ends):
bolt kind `'descent'`, up to five foes (seven with Many Hands, twelve and further with Eye of the Storm), the world at
0.18 speed, the letterbox and a push in (`WorldApi.cinematic`), a blow and a claw back on each, and the sky's bolt on the
last. In the Beast a Strike with nothing at hand goes as the Lightning Step to the foe ahead.

### Uri's and Barak's own kits

`game/heroKit.ts` (`PhaserSave.kits`, settled by `settleKits`): each keeps a level (begun at the journey's, ×3 XP while
behind Elior's), stat and skill points, an 18-node tree in three branches (`KIT_TREES`, `KIT_NODES`) and gear of his
own; `kitStats` derives his numbers from them over Elior's covenant ones. Their menu pages (keys `ur_*` and `bk_*`) are the
shared hero pages over `heroMenus.ts`. A piece worn by one hero is never worn by another (`wornHooks` in the shared `state.ts`, so the
store and salvage keep it). Their nodes reach their kits: `krank` in `uriKit.ts` (Heat, Combust, the Great Fireball,
the Comet Fan, the Supernova, Fusion length and cost) and in `barak.ts`/`player.ts` (leaps, Thunderhead, burst reach,
fork strength, Storm Chain, teleport reach, the sky's bolt, palms, the Beast's length, the Descent). `formLevel` lets
their forms open at the journey's level or their own. The Horde uses the same kits (`kitStats`, `kitGainXp`).
Verified by `scripts/hero-kits.mjs`.

### AUTO

`game/autoBattle.ts`: in the Trial's arena (the Trial, Extreme, the Gauntlet, the Rush, the Daily Challenge) the AUTO
chip or P hands the fight to `AutoPilot`, which presses buttons through `Controls.bot` (a real stick or key still
counts first): it goes to the nearest foe at each hero's reach, turns, strings blows, uses the heavy where it pays,
casts what is ready and paid for, transforms and spends the super, steps away when struck, drinks Balm when low, and
takes the blessing between waves. It stands down anywhere else. Its presses belong to the hero they were chosen for
(`AutoPilot.sync`, before anything reads them; turning it on or off drops them too), and only a player's own press opens
the Echo wheel (`Controls.pressedByHand`): Uri's Echo press for his orc once reached Tirzah after a switch, opened the
wheel, which holds the world, and a round with none left never ended. In the Horde (`Horde.auto`, P or the AUTO chip by the
pause button) it steers away from the crowd and to the drops, spends the dash, the skill and the form, chooses the
level-up card (a weapon or passive first) and goes on after a cleared stage. Verified by `scripts/auto-battle.mjs`.

Barak’s chapter ability art uses C19–C23. Both combat atlases contain four frames per row for Spark Jab, Chain Lightning, guard, Flash Step, Piercing Current, Thunderclap, Forked Spear and Skybreaker, in that order. A separate four-frame strip covers the shift into Tempest Beast.

**Learn anew** (`src/game/respec.ts`, `respecMenu.ts`): the altar's card has a page of the host's own (`setAltarPage`). One row a hero begun, his skill tree and his stats each reset on a second press, free. `resetSkills` gives back every rank's cost and the lines below, and for Elior undoes what `learn` did outside `skills`: abilities and their slots (`treeAbilities`; a save that was given the Shield of Faith, `flags.shield_given` or its three early abilities together, keeps it), `balmMax`, the Echo place and the Commander. Stats go back to 5 each. **Past the tree:** with every node mastered, `hone` puts points into Edge, Lamp, Body and Ward (`HONE_IDS` in the shared `state.ts`, ten steps each); `derive` reads them from the hero's own `honed`, so all four heroes and the partner carry them. In all +10% blows, abilities and health and ×0.904 damage taken: about a fifth more toughness, at any level: Ward multiplies what the 90% cap on armor, Endurance and Iron Skin leaves (`Derived.ward`). In the Horde, Body (the strongest of the four heroes' healths is the run's) and Ward count.

## New Game+

`remnant/src/game/newGamePlus.ts` makes the save a new cycle begins with (`newGamePlus(old, host?)`), from a copy of the old
one: the cycle's fields go back to a new journey's, its marks are struck from `flags`, everything else stays. This build's
`src/game/newGamePlus.ts` adds its own fields and marks (`RULES`) and `nextCycle`: a Wilderness run under way is dropped
(`endWilds` first ranks a ranked one, as a fall would), the silver in his shades goes back to his purse, and an unanswered
call for the day's boss or the Fire, which need a finished chapter, is exchanged for one still open (`redrawLocked` in day.ts).

- **The cycle's fields:** `room`, `spawn`, `altar`, `altarsLit`, `visited`, `opened`, `defeated`, `secrets`, `quests`,
  `choices`, `affinity`, `hp`, `balm` (he begins rested); `replay`, `restAt`, `partnerOut`, `shades`, `secretsFound`,
  `wild.run`, and the Rest's `seen` and `quests`. `keyItems` lets go of Mara's ledger only.
- **The cycle's marks:** the story's (every `ch<n>_…`, Chapter I to VI's own names, what unseals each throne), bosses fallen
  and their spoils (`defeated_`, `lg_spoils_`, `tz_spoils_`, `falls_`, `heart_`), walls and bars, the Rest's residents, a
  Trial's way in, and who stood at his side (`army_out`, `uri_orc`).
- **Compiled:** both `FIELDS` tables are `Record`s over every key of their save, so a field left out stops the build. Marks
  are checked by `scripts/newgame-plus.mjs`, which reads what either tree writes; one worked out as the game runs is listed
  there with what it can be. What nothing names is kept.
- **Not paid twice:** milestones, trophies, seals, deeds, tomes, Ilan's one-time pieces, Ezra's gift and every tutorial go
  by records that are the player's. Bosses, chapter rewards, chests and hidden rooms pay again, for they stand again.
- **Begun** from Settings → Save (`savePage.ts`) or an altar's card (`altar.ts`) once Chapter I is done, by a button that asks
  again before it does it (`twice` in `ui/kit.ts`).
- **Won back:** `grantChains` (any later cycle), and by the trophies of earlier ones (`fellBefore` in psalms.ts) the chains'
  fire, the Unshorn and the Psalms.

## Physics in WebAssembly

The journey's tile collision is the game's own library, `physics/remnant_phys.c`, compiled to WebAssembly (README
there; `node scripts/build-phys.mjs` writes `src/game/physWasm.ts`).
- **Loading.** `src/game/phys.ts` loads it at the World's import.
- **Shared rules.** It installs it as the backend of the shared `remnant/src/game/physics.ts` (`setPhysicsBackend`).
  The classic layer's `moveBody`, `bodyFits` and `los` run in it, bit for bit the same as the JS (`phys.parity`).
- **The World's grid.** `World` binds its grid into the module's memory (`phys.bindHero`) and points
  `phys.activeGrid` at the classic grid.
- **Arcade bodies.** On each Arcade `WORLD_STEP` the World steps the hero (`dropT` for one-way platforms) and every
  native foe's body through it (`stepPhys`). The Arcade tile colliders are made only while the module has not
  loaded, and `adoptPhys` retires them if it loads after the room did.
- **Debugging.** `window.__remnant.phys` (debug) exposes `backend`, `stepping`, `stats` and `parity(n)`.

Verified by `scripts/phys.mjs`.

## Post-processing: the lens

`src/game/lensFx.ts` is the game's own camera filter, a Phaser 4 `Filters.Controller` (`LensController`) and its
`BaseFilterShader` render node (`FilterRemnantLens`, registered once per renderer by `registerLens`). It runs last,
after `screenFx.ts`'s grade, vignette and bloom, as one pass:
- **Tone.** An exposure and an S-curve through mid-grey.
- **Detail.** A four-tap sharpening.
- **The lens.** Chromatic aberration that grows as the square of the distance from the middle (so the hero stays
  clean), and a punch (the middle swells) on `World.finale`.
- **Forms.** A tint for each one: the Mantle, the Unshorn, the Wings, the Fusion, the Beast (`FORM_TINT`).
- **The wound.** Below 35% health the colour drains and the edges redden with a heartbeat. A blow of a tenth of his
  health flashes it.

`ScreenFx.stepLens` drives it from `settings.postFx`:
- **`cinematic`** (the default) keeps it on at rest at the top quality tier.
- **`moments`** turns it on only while a punch, a wound or a form is under way.
- **`off`** never turns it on.

It is never on at the lowest tier or on a software renderer. Reduce flashes softens the punch and stills the
heartbeat. Verified by `scripts/lens-fx.mjs`.

## The menus

The pause menu is the shared `remnant/src/ui/menus.ts` in both editions: a rail (a bar when upright) of six sections,
Journey, Heroes, Echoes, Pack, Collection and Settings, each with its tabs, one Resume, one scrolling area a page.

- **Heroes** has one set of pages for all four: `ui/heroPages.ts` draws Character, Equipment, Skills, Abilities and
  Moves from a `HeroDef` (his numbers, gear, tree, abilities, what a press does). Elior's is `ui/eliorHero.ts`;
  `src/game/heroMenus.ts` adds Tirzah, Uri and Barak (`addHero`), the four faces cut from their own sheets
  (`heroFace.ts`) and the lines past the tree. Psalms is a page every hero has (`addMenuTab('heroes', …)`). The original
  edition has Elior only, so it shows no faces and its section is named after him.
- **Page ids** are what `openMenu` takes and never change meaning: `equipment`, `tz_equipment`, `ur_skills`, `psalms`,
  `progression` (Collection, Mastery) and the rest; `skills` is the tree, `abilities` the buttons and the super.
- **The other pages** are a file each, named at the head of `ui/menus.ts`. Most are a list with its dock
  (`ui/page.ts`: `listPage`, `dock`, `filters`). The dock never scrolls: where it is one line, or its text longer than
  its room, the text waits behind Details (whole rows of a table go, the smallest first), and what is pressed in that
  card shows there at once. What a thing costs is the dock's `price`, which never goes there.
- **News over a page** stands on the page's head, where its tabs are, and never on what it asks; so does Undo upright and
  with large text. News from before the page, a card or the command wheel waits behind it and is read once it is gone
  (`toast` in `ui/ui.ts`; the class `over`). A notice about the page itself is a line of the page (`.moved`).
- **What goes for good asks twice** (`twice`): anything dismantled, a sale of Rare or better or of more than buy back
  holds, a power replaced, a run abandoned. The dock says what is at stake, and when a ticked piece is not in the list.
- **Modes** (Journey) lists every other way to play, with its best result; a host adds its own with `addMode`
  (`ui/modes.ts`), as `chapterReplay` (`ui/chapters.ts`) gives Replay, the seal and the hidden rooms.
- **Settings** are a line each (`setting`, `toggle`, `slider`, `strip` in `ui/kit.ts`): the name opens what it does. Tab
  ids `set_sound`, `set_display`, `set_controls`, `set_access`, `set_game` and `system`; `openMenu('settings')` opens the
  one last used. A new setting is one call in `ui/settingsPages.ts`.
- **Map:** one chapter at a time on a canvas drawn only when something changes; the rooms' walls are painted once each.
- **Parts:** `ui/kit.ts` with `kit.css` (icons, rows, the amount strip, the compare table, `details`, `twice`,
  `offerUndo`), `core/fmt.ts` for every number, `ui/iconPaths.ts` for every icon (SVG in pages, canvas in the HUD).
  Colours, type and sizes are the tokens in `ui/tokens.css`, the only styles the first screen loads.
- **Shape:** `shape()` in `ui/shell.ts` sets `land` or `tall`, `big` (one column: large text on a short screen, or a narrow
  one) and `mini` (the dock is one line). Pages ask `PageCtx` for the last two and never measure the window.
- **Strength of a piece:** the list sorts by what the hero would gain (`might` in `ui/statTips.ts`: blows and abilities
  against what he can take, caps counted), not by the item's own Power, which says nothing of its base, plus or
  Ascension. Equip best takes the first of them that no one wears, and offers Undo.
- **Behind a page or a card** nothing is drawn (`src/game/still.ts`): the loop runs without a renderer and the canvas keeps its last
  picture. Measured by `scripts/menu-cost.mjs`: 30 draw calls and 12 ms a frame in play, none and 0.4 ms with a menu open.
- **Controller:** L1/R1 (Q/E) walk the tabs and go on into the next section, L2/R2 (Z/X) change the hero; focus stays on
  the control that was pressed, or goes to the page's `data-autofocus`; each page keeps its own scroll.
- **The rooms' index:** the home screen asks `src/game/roomFacts.ts` (a stand-in for the shared `game/roomFacts.ts`) for
  a room's name and chapter; `roomIndex.ts` behind it is made by `node scripts/room-index.mjs --write` after a room is
  added, renamed or patched. The rooms and their patches (`roomPatches.ts`) load with the World.

Verified by `scripts/menu-fit.mjs` (every page and stall at four screens and two text sizes), `menu-care.mjs` (what a
press must not do by accident and what must never cover what), `menu-pad.mjs`, `hero-gear.mjs`,
`fmt.test.mjs`, `room-index.mjs` and `text-size.mjs`.

## The HUD

`src/scenes/Hud.ts` draws the status, the row of who else can fight, the boss's lane and the buttons on the canvas; toasts,
banners, hints and captions are the shared DOM ones, and `tellLanes` gives the page its lanes (`--lane-t`, `--lane-l`,
`--hint-t`, `--say-r`, `--act-w`, `--deck`) only when one moves.

- **Reading order:** health with the Rally band, energy under it, the figures; then a boss's lane (beside it, or under it
  upright), in bone so it is never taken for the hero's life; then the row (next hero, Echoes, style, AUTO), the objective
  chip out of fights, the news. Silver and experience show for three seconds when they change, the style rank for two.
- **Shape says what a button is:** a circle is a move, a rounded square an ability, a gold quatrefoil a gauge that is full.
  Plates and icons are textures painted once per size (`hud/kit.ts`).
- **Places** (`hud/touchPlan.ts`) are offsets from the thumb's own corner of the safe area. `settings.touchPlan` is filled in
  once on load: `'classic'` for a layout the player had arranged, which keeps every place it had. The layout editor's Old places
  button turns between the two.
- **Upright** the bottom of the screen is a solid deck for the thumbs and the World's camera ends above it. Anything that
  asks how high the view is must ask the camera (`cam.height`, `Hud.worldH`).
- **Keys and a pad** see no buttons: abilities, gauges, Balm and the sub-weapon stand in a row at the corner with their keys.
- **The wheel** (`hud/wheel.ts`): eight slices at most a page: Command, Stance, Orders, Summon, Choose one, Heroes, Style,
  Abilities. A command closes it, a page turns it; the centre closes it or goes back.

## The forms

The design is POLISH_PLAN §26, the data `src/game/forms.ts`.

- Two clocks on the Player: `mantleT` (second form) and `formT` (third). `inForm.tier` in `abilities.ts` is 0, 2 or 3, set by
  the Player each frame, so whatever reads `skillSlots` (buttons, AUTO, the wheel) sees the form's abilities.
- `HeroPowers.wake` runs the awakening on real time (the world is slowed around it) and ends in `ascend`, which every way
  into a third form uses.
- `src/game/formArts.ts` (`FormArts`, on the Player): pools of 26 pictures and 24 darts; twelve abilities and the third
  forms' darts and bolts. `tally` counts casts for the checks. `art/tools/ultimates/arts.py` draws and packs its sheets;
  the third form's sheet is the same strokes recoloured.
- The third bodies: `RISEN` in `fighterRig.ts` (ten parts, `art/tools/parts.py`), baked by `risenAtlas`. The Risen Storm fights on the
  bare-fist clips; `risenClip` turns Barak's moves into them.
- Switching: a third form goes over to a hero whose own has awakened, else it becomes their second; to or from Barak it ends.

## The ultimates

Sixteen, four a hero (POLISH_PLAN §23, §25), and one for each form (§26: `FORM_ULTIMATE`, Super alone while it lasts), on the Super button in place of the original's `equippedSuper`.

- `src/game/superChoice.ts`: ids and lists, and which super a hero has on the button (`PhaserSave.supers`, optional;
  absent, his first ultimate). `superOf` is Super; `superWays` what each way of holding the stick gives
  (still, down, up, side): one moved onto the button trades places with the one there. The save imports it, so it stays
  data only.
- `src/game/ultimates.ts` (`UltimateMove`, on `HeroPowers.ult`): gather (it may hold up to 1.6 s for a film still on its
  way), dash to the near side of the foe, strike, film, after. He cannot be hurt throughout. No foe within 300 px in sight:
  a line says so and the gauge is kept. No film: the blow lands without it.
- `src/game/ultimateFilm.ts` (`FilmShow`): a `.full` layer, so the world and its drawing hold still; the page is a DOM
  canvas beside it. The film's own part is drawings held for two or three frames; the camera (closeness, centre, turn,
  shake), the washes of colour and the foe are drawn live at the screen's rate, between one frame's values and the next's,
  never across a cut and never past the drawing's edge. Pictures are WebP in one file, decoded six ahead with `createImageBitmap` and closed behind; the clock
  waits for a late picture. The struck foe is `ClassicLayer.shapeOf`: its own drawing, flat, dark and white, with a rim.
- A film's file: `ULT1`, the header's length, a JSON header (pictures' ends, which picture each frame shows, cues, the
  camera, wash and foe by frame, the pictures that flash, the title's frame and side), the pictures.
  `art/tools/ultimates/film.py`.
- `public/sw.js` keeps films in `remnant-phaser-ultimates`, apart from the shell's cache, and drops only those whose name
  is no longer in the build; `postbuild.mjs` leaves them out of the shell list, so an install or update never waits on them.

## Ordinary blows in ink

`src/game/inkBlows.ts`; the design is POLISH_PLAN §24. `Player.slash` and `Bow.cut` are `InkImage`s: the light is the
image itself and `ink` the shape beneath, so `setVisible`, `draw` and `destroy` on the one do both. A frame is
`row * 12 + n` for the ink and six more for the light. The stroke is timed so the frame a blow's pause holds is the whole
drawing (`LEAD` in player.ts is its smear before that). `Visuals.burst` rows 0 and 1 (hit, crit) are drawn by `Visuals.ink`; rows
2 and 3 (guard break, parry) and the Unshorn's keep their sheets. `fx.slash` from the shared code goes to the same strokes
(`artFx.ts`).

## Standing out, and pictures that tell the truth

The design and its numbers are POLISH_PLAN §27.

- `render/stand.ts` (shared): `light` is the room's backlight, set by `game/standOut.ts` from how dark it is drawn and
  Settings → Backlight; `rim` is the same only while `ClassicLayer.render` paints, so a figure painted for a page or kept as
  a picture (a portrait, the Wilderness's keeper) is not lit for the room it was made in. The original edition leaves both 0.
  Sheets take it from `edgeOf` (creatureSprites.ts; a foe's four edges are made together as it is first seen), figures drawn
  from their joints (a foe with no sheet, the people of the story) from `lightBehind` (stand.ts), old bosses from `pixelShade`, the hero from three more quads.
- `render/spriteMotion.ts` `LANDS`: when each foe's blow is live. A new foe on a sheet, or a changed blow, needs its row;
  `scripts/foe-motion.mjs` fails when the strike picture and the blow part.
- `game/recorded.ts`: the recorded clips laid over the generated effects, by name; credits and licences in
  `art/incoming/cc0/sound/CREDITS.md`. `scripts/recorded-sound.mjs`.
- `game/leanTextures.ts` wraps two Phaser calls before the game starts. A canvas made for a texture must come from
  Phaser's pool with a parent (`CanvasPool.create(textures, …)`): one without is given out again and drawn over.
- `scripts/shots.mjs <folder> [rooms|horde|watch|home] [ids or n/of]` photographs every place and measures it; a report, not
  a check. Browser scripts serve `dist/`, or the folder in `DIST`. A build made with `vite build` alone has no version, so
  the Phaser-only settings hide: use `npm run build`.
