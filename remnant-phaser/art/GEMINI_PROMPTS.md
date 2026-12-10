# Gemini prompts: the graphics upgrade

Ready-to-paste prompts for Gemini's image model (Nano Banana), written from `ART_DIRECTION.md` and `REQUESTS.md` so
what it makes joins the art that already ships. `REQUESTS.md` stays the full list; this file is the Gemini edition of
its most visible pieces, in the order that changes the game most.

## How to use it

1. **One prompt per new chat.** Copy the whole block. Where it says *Attach*, add that image to the message first
   (open the link, long-press the image, Save, then attach it in Gemini). Gemini matches a style far better from an
   image than from words.
2. **Two or three takes each, then stop.** Keep the best; ask Gemini to fix one thing at a time ("same image, but the
   foe faces right"). Don't edit, crop or resize the result yourself: Claude does that.
3. **Bring them in.** On github.com (Safari works): open `remnant-phaser/art/incoming/<folder>`, **Add file → Upload
   files**, drop the PNGs, choose **Create a new branch**, and propose the change. Name each file with its ID, for
   example `E01-ashen-village-far.png`; a second take adds `-b`. Then tell Claude the branch: it checks, keys,
   crops and wires them in, and opens the pull request.
4. **Seed first.** A family with no approved seed (places, icons) makes its first piece, which Claude puts in the
   game for the owner to judge, before the rest are made against it.

### Why the magenta

Gemini cannot save a transparent PNG: asked for one, it paints a fake grey checkerboard. So every sprite is drawn on
**flat pure magenta (#FF00FF)** and every effect on **pure black**; Claude turns the magenta into transparency and
the black into light (effects are added to the scene as light anyway). A prompt below says which to use. Don't let
magenta into the subject: if a take has pink fringes or a pink object, redo it.

### Why "as if painted small and scaled up"

The game is pixel art drawn hard-edged: one game pixel is about four of the phone's. Gemini's "pixel art" often
mixes pixel sizes. Saying how small it was painted and that it was scaled up with no smoothing keeps the pixels one
size, and Claude reduces it back to true size.

### The style paragraph (already inside every prompt)

> Premium 2D pixel art for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the
> same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines (never pure
> black on characters), two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise
> or dithering texture. Key and rim light from the front and above (the right and top edges are brightest; shadow
> falls left and below). Dark, reverent and hopeful: gold means grace, red means danger, violet means shadow. No text,
> letters, numbers, labels, grid lines, borders, frames, watermarks or logos. Original designs only.

---

## 1. Places: parallax backdrops (the biggest upgrade)

Every room is drawn in code today; painted parallax behind it changes the whole look. Each place is three layers:
**far** (opaque sky and horizon), **mid** (silhouettes) and **near** (sparse foreground), each very wide and seamless
left to right. Make **far** first, then attach it to the mid and near prompts so the three match.

Save to `incoming/environments/`.

### E01 The Ashen Village (Chapter I) — the seed, make these first

**E01-far** (`E01-ashen-village-far.png`):
```
Premium 2D pixel art for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted at 640 pixels wide and scaled up with no smoothing. Two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. No text, letters, labels, borders, frames, watermarks, logos, people or creatures.

The FAR parallax layer of a side-scrolling level: the sky and distant horizon above a burnt village at dusk. A deep night-violet sky banding down to dusty rose at the horizon (#0b0a16, #2a1d3a, #5a3550), a large pale amber moon (#f1d9b0) partly veiled by drifting smoke, fine ash falling, the far ridge of hills and a few charred roofs as flat silhouettes in #2a2338, a low haze of mauve fog (#6b4a6a) along the horizon. The horizon sits in the lower third. Quiet and mournful, with the moon as the only bright light.

Extra-wide landscape, 21:9. The left and right edges must continue into each other so the image tiles seamlessly side by side. Fully opaque, no transparency.
```

**E01-mid** (`E01-ashen-village-mid.png`), *attach E01-far*:
```
Premium 2D pixel art for a dark biblical-fantasy side-scrolling action game, matching the attached sky exactly in palette, pixel size and light. A uniform pixel grid, every pixel the same size, as if painted at 640 pixels wide and scaled up with no smoothing. Flat tone clusters, no gradients, no airbrush. No text, labels, borders, watermarks, people or creatures.

The MID parallax layer that stands in front of the attached sky: a row of burnt timber houses of a small hill village, collapsed roofs, blackened beams, a stone well, a broken fence, a leaning cypress, a smoking chimney. Dark mid-violet silhouettes (#1c1727 and #2a2338) with a thin warm moonlit rim (#f1d9b0) on their right and top edges and a few dying embers glowing orange in the ruins. The buildings stand along the bottom of the image and fill about its lower half; the sky area above them is empty.

Everything that is not a building, tree or ruin is solid flat pure magenta #FF00FF, edge to edge, with hard edges against the scenery and no magenta inside it. Extra-wide landscape, 21:9, seamless left to right.
```

**E01-near** (`E01-ashen-village-near.png`), *attach E01-far and E01-mid*:
```
Premium 2D pixel art for a dark biblical-fantasy side-scrolling action game, matching the attached layers exactly in palette, pixel size and light. A uniform pixel grid, every pixel the same size, as if painted at 640 pixels wide and scaled up with no smoothing. Flat tone clusters, no gradients. No text, labels, borders, watermarks, people or creatures.

The NEAR foreground parallax layer: sparse, very dark (#120f19) silhouettes of charred fence posts, a cart wheel, tall dry grass and a fallen beam, standing only along the bottom edge, with wide gaps between them so the play area stays clear. A few glowing embers and ash flakes drifting above them. Most of the image is empty.

Everything that is not foreground scenery is solid flat pure magenta #FF00FF, edge to edge, with hard edges and no magenta inside the scenery. Extra-wide landscape, 21:9, seamless left to right.
```

### The other places (after E01 is approved)

Use the three E01 prompts again, attach **E01-far** as the style reference as well, and swap the place lines for
these. The hex colours are each chapter's own (`BIOMES` in `remnant/src/render/environment.ts`).

| ID | Far (sky and horizon) | Mid (silhouettes) | Near (foreground) |
|---|---|---|---|
| E03 Valley of Bones (III) | a bleached dusty valley under a pale low sun, sky #4a423a → #94806a → #d4b88e, far bone-white cliffs | great ribs and skulls half-sunk in sand, broken carts, dry thorn trees, #3e342c with pale rims | scattered bones, thorns and stones along the bottom, #221c18 |
| E04 Plain of Dura (IV) | a desert plain at sunset, sky #100a26 → #8a2c40 → #f0a050; the colossal golden image tiny on the far horizon | blue-glazed brick walls and a crowd's banners, #38202a with gold rims | reeds, a broken standard, sand drifts, #1c1014 |
| E05 Babylon's palace (V) | night over Babylon, sky #04030e → #261a48 → #6a3640, the hanging gardens as dark terraces, lamplight | lapis walls (#24386a) with gold lions, palm trees, lit windows, lamps (#ffb35a) | hanging lamps and cloth on cords, a feast table's edge, #08060e |
| E06 Shushan and the Ulai (VI) | a storm over a Persian citadel, sky #0a0c18 → #2a3a5a → #8a7a6a, lightning far off | a citadel wall with columns and a stepped ziggurat, reeds, #161a26 | tall marsh reeds and water edge, #0a0c12 |
| E07 Crown of the Hunt (VII) | a moonlit forest night, sky #101323 → #31353c → #8a6755, a huge pale moon | twisted trees hung with antlers, a stone grove, #252832 | roots, ferns, antler piles, #171d27 |
| E08 Crown of Pestilence (VIII) | a sick green marsh sky, #101b22 → #304e46 → #7d9666, spore haze | a quarantine village on stilts with hanging lanterns, #294637 | dead reeds, fungus, a lantern post, #192c29 |
| E09 Crown of Cinders (IX) | a foundry sky of smoke lit orange from below, #16131d → #593c3c → #bb754b | chimneys, bellows, chains and cranes over a slag river, #463139 with ember rims | anvils, chains and slag rocks, glowing cracks, #251e25 |
| E10 Chittim coast (X) | a storm sea at dusk, sky #121a24 → #2c3a4a → #7a8c96, rain | white cliffs, a shattered colonnade and a ruined harbour, #24303c | broken columns, rope and rocks, #121820 |
| E12 Remnant's Rest | a hopeful dusk, sky #121636 → #8a4a6c → #ffe0a0 | a tent camp, a tall cypress, a campfire glow, #3e2c4a | grass, crates, a cooking pot, #160e18 |
| E15 The merchant city (XIII) | night over a strait, a lit island city of white stone across the water, every window a lamp | a market street of purple awnings, amphorae, scales, masts | coiled chains, crates and rope, very dark |

---

## 2. Foes: new sprite sheets

The foes are code-drawn or older sheets; these give each a full set of frames. One foe per image, 4 × 2 frames
(easier for Gemini than the 8 × 1 row in `REQUESTS.md`; Claude repacks them). Save to `incoming/foes/` as
`F01-husk.png` and so on.

*Attach* the seed: `remnant/src/assets/foes-ashen.png`
(https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png).

**The foe prompt** (swap the FOE line):
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. Match the attached sprite sheet's palette, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. A uniform pixel grid, every pixel the same size, as if painted with the figure about 54 pixels tall and scaled up with no smoothing. Two or three flat tones per material, big clean blocks, detail only on the face, hands and weapon. The weapon or claw is the brightest, most separate shape.

FOE: [paste the foe line here]

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: idle, idle breathing, walk step one, walk step two. Bottom row: attack wind-up (held, readable), attack strike, hurt recoiling, fallen dead. Strict side view facing RIGHT in every cell, the same size in every cell, feet on the same line near the bottom of each cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, with hard edges and no magenta on the figures. No text, numbers, grid lines, borders, floor shadows, scenery or watermark.
```

| ID | Foe line |
|---|---|
| F01-husk | A husk: a cindered, hunched corpse-thing of ash and cracked charcoal skin, glowing ember eyes and cracks, long clawed arms, rags; ash mauve #2b1f25 #4c3437 #836a63, old blood #59212b. |
| F01-sentinel | A sentinel: a hooded cultist in ash-grey robes behind a round iron shield, a short curved blade, a faint red sigil on the shield. |
| F01-archer | An archer: a lean hooded cultist with a dark longbow and a quiver of black arrows, a cloth mask, ash-mauve robes. |
| F01-knight | A knight: a heavy fallen knight in blackened, ash-scarred plate with a tattered red tabard and a great notched sword held in two hands. |
| F02-brute | A brute of Shinar: a huge bare-chested labourer with a brick-maul, clay-red skin paint, bronze bands. |
| F02-bulwark | A bulwark of Shinar: an armoured guard behind a tall bronze tower shield, a short spear over its top. |
| F02-fire-priest | A Chaldean fire-priest: tall robed figure in rust and gold with a high hat, a censer swinging fire. |
| F03-hound | A hound: a lean black war-hound with a spiked iron collar and ember eyes, long and low. |
| F03-brazen-lion | The Brazen Lion: a lion of beaten bronze with a mane of riveted plates, glowing furnace mouth. |
| F03-locust-soldier | A locust soldier: an upright insect warrior with a man-like face under a gold crown-like helm, long hair, iron breastplate, wings and a scorpion tail (Revelation's locusts), amber and brown. |
| F04-vessel-wraith | A vessel wraith: a floating shape of violet smoke (#650684, #37033c) wrapped around a stolen gold temple cup. |
| F04-fallen-gale | The Fallen Gale: a storm flier with torn grey wings and crackling blue-white lightning along its edges. |
| F05-antlered-stalker | The Antlered Stalker: a gaunt four-legged hunter with great antlers and hooked claws, hunt browns #332424 #754733. |
| F05-slag-golem | The Slag Golem: a hulking golem of cooling black slag with cinder-rust plates (#822b12, #a44019) and a glowing molten core in the chest. |

---

## 3. Bosses

Each boss in two images of 4 × 2: **moves** and **special and end**. Save to `incoming/bosses/` as `B01-moves.png`,
`B01-special.png`. *Attach* the seed `remnant/src/assets/varkhos-hunt-atlas.png`
(https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png).

**The boss prompt** (swap BOSS and ROWS):
```
Premium 2D pixel art boss sprite sheet for a dark biblical-fantasy side-scrolling action game. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. A uniform pixel grid, every pixel the same size, as if painted with the boss about 160 pixels tall and scaled up with no smoothing. Flat tone clusters, big readable shapes. The boss has one big silhouette (its signature shape) that stays the same in every frame.

BOSS: [paste the boss line here]

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. ROWS: [paste the rows here]. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the boss, hard edges, no magenta on the boss. No text, grid lines, borders, floor shadows, scenery or watermark.
```

ROWS for the **moves** image: *Top row: idle, idle breathing, move step one, move step two. Bottom row: attack one
wind-up, attack one strike, attack two wind-up, attack two strike.*
ROWS for the **special** image: *Top row: special wind-up, special release, enraged idle, enraged roar. Bottom row:
hurt, staggered to one knee, falling, fallen.*

| ID | Boss line |
|---|---|
| B01 | The Gilded Idol: a towering hollow golden idol on a stone plinth, cracked gold plates over dark rot, burning eyes; it slams and sweeps with huge arms. |
| B02 | The Gatekeeper: a draconic beast in iron chains bolted to a tower gate; attacks bite and fire breath. |
| B03 | The Crimson Marshal: a towering human general in crimson-lacquered armour with a very long blade; attacks overhead cut and lunge. |
| B04 | The Locust King: a crowned insectile king with a scorpion tail, amber chitin and a gold crown; attacks claws and acid spit. |
| B05 | The Image of Gold (Daniel 3): a colossal golden statue with a stern face and a raised sceptre; it smites the ground and scatters fire. |
| B06 | The Weigher (Daniel 5): a robed judge in deep blue and gold holding great bronze scales, a disembodied hand of white light writing beside him. |
| B07 | The Prince of the Power of the Air: a storm-wreathed fallen angel, torn grey wings, a crown of lightning, a spear of lightning. |
| B08 | The Prince of the Kingdom of Persia: a regal fallen angel prince in Persian lamellar armour of dark gold and onyx, tall crown, curved sword, dark wings. |
| B09 | The Prince of Grecia (Daniel 8): a colossal shaggy he-goat with one great horn between its eyes. In the special image the horn is broken and four horns stand in its place. |

---

## 4. Portraits for dialogue and menus

Dialogue busts are painted in code today. Head and shoulders, facing right, three expressions in one image (3 × 1):
calm, resolute, struck. Save to `incoming/ui/` as `U03-elior.png` and so on. *Attach* the hero's sheet
(`remnant-phaser/src/assets/fighter-parts-v1.png` for Elior and Tirzah, `barak-actions.png` for Barak) and, as the
style reference, Uri's approved portraits `remnant-phaser/art/incoming/ui/U02-uri-portraits.png`.

```
Premium 2D pixel art character portraits for a dark biblical-fantasy action game. Match the second attached image's portrait framing, pixel size and light, and the first attached image's character design and colours exactly. A uniform pixel grid, as if painted at about 128 pixels per portrait and scaled up with no smoothing. Flat tone clusters, warm near-black outline, rim light from the front and above.

CHARACTER: [paste the character line here]

Layout: exactly 3 equal square cells side by side, the same character head and shoulders facing RIGHT in each: calm, resolute, struck by a blow. The same size and position in all three.

Background: solid flat pure magenta #FF00FF everywhere outside the character, hard edges. No text, borders or watermark.
```

| ID | Character line |
|---|---|
| U03-elior | Elior: an adult Black man with dark warm-brown skin, short white hair and a short white beard, a charcoal coat with gold edges, a burgundy scarf, leather armour. Human, steady, kind eyes. |
| U03-tirzah | Tirzah: an adult Black woman with warm-brown skin and a long black braid, a teal and charcoal tunic with gold trim, the ivory-and-gold bow over her shoulder. |
| U03-barak | Barak: a brown-skinned teenage boy with windswept short chalk-white hair and one forward curl, a midnight-indigo sleeveless tunic, an ochre sash, copper wrist cuffs, faint ice-blue sparks at his fingertips. |

---

## 5. Retries of rejected hero pieces

These were made before and rejected for the reasons in `REQUESTS.md` (Retries). *Attach*
`remnant-phaser/src/assets/fighter-parts-v1.png` to each. Save to `incoming/characters/` as `C01-retry.png` and so on.

```
Premium 2D pixel art cut-out character parts for a dark biblical-fantasy side-scrolling action game, in exactly the layout of the attached sheet's top two rows: 5 columns by 2 rows of equal square cells, one body part per cell. Row 1: head and short neck facing right; torso from shoulders to belt; hip belt and coat-tail; one upper arm pointing straight down; one forearm ending in a closed gripping hand pointing down. Row 2: one thigh pointing down; one lower leg with its boot, toe pointing right; the cape alone, attached at top right and trailing down-left; [PART 9]; [PART 10]. Paint hidden overlaps fully so joints can rotate. A uniform pixel grid, as if painted for a 56-pixel-tall character and scaled up with no smoothing: big flat colour blocks of two or three tones, thick edging rather than filigree, a high-contrast face.

[THE CHANGE]

Background: solid flat pure magenta #FF00FF everywhere outside the parts, hard edges, nothing crossing a cell edge. No text, grid lines, borders or watermark.
```

| ID | PART 9 / PART 10 | THE CHANGE |
|---|---|---|
| C01 Elior v2 | a short burgundy scarf knot about as wide as the neck / his silver-gold sword, vertical, tip up | Elior as in the attached sheet, only refined: a clear white beard, a bright eye highlight, his gold-and-navy armour plates kept and cleaned up. |
| C03 Elior, Shadow Mantle | a short black scarf knot with a thin blue-violet edge / his sword with a violet edge glow | Elior transformed: every cloth part is black with a thin blue-violet light edge, no burgundy or red anywhere; armour plates are violet-tinted steel keeping their gold fittings; skin, hair and beard unchanged (he stays human). |

---

## What Gemini is not good for here

- **Long frame strips and exact grids** (8 frames in a row, 4 × 4 boss sheets): it drifts in size and position.
  Keep to the 4 × 2 and 3 × 1 layouts above.
- **True transparency**: always the magenta (or black for effects).
- **The heroes' animation**: they are rigs of parts, so whole-body poses of Elior or Tirzah are only reference.
  Parts sheets (section 5) are what the game uses.
