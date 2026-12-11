# Gemini prompts: sprite sheets for the graphics upgrade

One complete prompt per sprite sheet for Gemini's image model (Nano Banana), written from `ART_DIRECTION.md` and
`REQUESTS.md` so what it makes joins the art that already ships. Nothing to fill in: copy a block, attach the image it
names, send.

## How to use it

1. **One prompt per new chat.** Where a prompt says *Attach*, add that image to the message first (open the link,
   long-press the image, Save, then attach it in Gemini). Gemini matches a style far better from an image than from
   words.
2. **Two or three takes each, then stop.** Keep the best; ask Gemini to fix one thing at a time ("same sheet, but
   every frame faces right"). Don't crop, resize or recolour the result: Claude does that.
3. **Bring them in.** On github.com (Safari works): open `remnant-phaser/art/incoming/<folder>`, **Add file → Upload
   files**, drop the PNGs, choose **Create a new branch**, and propose the change. Use the file name each prompt
   gives; a second take adds `-b`. Then tell Claude the branch: it checks, keys, cuts and wires them in.
4. **First of each kind first.** Make the first foe sheet (the husk) and the first boss (the Gilded Idol) alone, let
   Claude put them in the game for you to judge, then make the rest against them.

**Why the magenta.** Gemini cannot save a transparent PNG (asked for one, it paints a fake checkerboard), so every
sprite sheet is drawn on flat pure magenta and every effect on black; Claude turns them into transparency and light.
If a take has pink fringes or anything pink in the figure, redo it.

**Why "painted small and scaled up".** The game is hard-edged pixel art; Gemini's pixel art often mixes pixel sizes.
Saying it was painted small and scaled up with no smoothing keeps the pixels one size, and Claude reduces it to true
size.

**The layouts.** Every sheet is a small grid of equal square cells (4 × 2, or 5 × 2 for hero parts, 3 × 1 for
portraits): Gemini drifts on long strips. Claude repacks them into the game's formats.

## 1. Heroes: parts sheets

The heroes are cut-out rigs: one painted image per body part, turned at the joints. These redo the parts in the layout of [`fighter-parts-v1.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant-phaser/src/assets/fighter-parts-v1.png) (Elior rows 1–2, Tirzah rows 3–4). Save to `incoming/characters/`.

#### C01 Elior

Save as `C01-elior-parts-retry.png`. Attach [`fighter-parts-v1.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant-phaser/src/assets/fighter-parts-v1.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette, outline, light and proportions.

Elior: an adult Black man with dark warm-brown skin, short white hair and a short white beard, a charcoal coat with thick gold edging, a burgundy cape, leather armour and boots, his gold-and-navy armour plates from the attached sheet kept and cleaned up. Designed for a 56-pixel-tall sprite: big flat colour blocks of two or three tones, thick edging rather than filigree, a high-contrast face with a clear white beard and a bright eye highlight.

Layout: exactly 5 columns by 2 rows of equal square cells, one body part per cell, all at the same scale. Row 1: head and short neck facing right; torso from shoulders to belt only; hip belt and coat-tail or skirt only; one upper arm, shoulder to elbow, pointing straight down; one forearm ending in a closed gripping hand, pointing down. Row 2: one thigh, hip to knee, pointing down; one lower leg with its boot, toe pointing right; the cape or cloak alone, attached at top right and trailing down-left; a short burgundy scarf knot that wraps the neck, about as wide as the neck; his silver-gold sword alone, vertical, tip up. Paint hidden overlaps fully so the joints can turn without holes. Nothing crosses a cell edge.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### C03 Elior, the Shadow Mantle

Save as `C03-elior-mantle-parts-retry.png`. Attach [`fighter-parts-v1.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant-phaser/src/assets/fighter-parts-v1.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette, outline, light and proportions.

Elior transformed by the Shadow Mantle. Every cloth part (cape, scarf, coat-tail) is black with a thin blue-violet light edge; no burgundy or red anywhere. Armour plates are violet-tinted steel keeping their gold fittings. Violet #650684 and #37033c over black. His face, skin, white hair and beard are unchanged: he stays human.

Layout: exactly 5 columns by 2 rows of equal square cells, one body part per cell, all at the same scale. Row 1: head and short neck facing right; torso from shoulders to belt only; hip belt and coat-tail or skirt only; one upper arm, shoulder to elbow, pointing straight down; one forearm ending in a closed gripping hand, pointing down. Row 2: one thigh, hip to knee, pointing down; one lower leg with its boot, toe pointing right; the cape or cloak alone, attached at top right and trailing down-left; a short black scarf knot edged in blue-violet light; his sword alone, vertical, tip up, with a violet glow along the edge. Paint hidden overlaps fully so the joints can turn without holes. Nothing crosses a cell edge.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### C02 Tirzah

Save as `C02-tirzah-parts-retry.png`. Attach [`fighter-parts-v1.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant-phaser/src/assets/fighter-parts-v1.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette, outline, light and proportions.

Tirzah, the archer: an adult Black woman with warm-brown skin and a long black braid, a teal (#21393c) and charcoal tunic with gold trim (#b99460), gold bracers, leather (#693a1f), boots. Designed for a 56-pixel-tall sprite: big flat colour blocks, thick trim, a clear face.

Layout: exactly 5 columns by 2 rows of equal square cells, one body part per cell, all at the same scale. Row 1: head and short neck facing right; torso from shoulders to belt only; hip belt and coat-tail or skirt only; one upper arm, shoulder to elbow, pointing straight down; one forearm ending in a closed gripping hand, pointing down. Row 2: one thigh, hip to knee, pointing down; one lower leg with its boot, toe pointing right; the cape or cloak alone, attached at top right and trailing down-left; her long black braid alone, attached at top right and draping down-left; her ivory-and-gold recurve bow alone, vertical, the string on the left. Paint hidden overlaps fully so the joints can turn without holes. Nothing crosses a cell edge.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### C04 Tirzah, Wings of the Morning

Save as `C04-tirzah-wings-parts-retry.png`. Attach [`fighter-parts-v1.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant-phaser/src/assets/fighter-parts-v1.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette, outline, light and proportions.

Tirzah transformed by the Wings of the Morning: dawn gold, white and pale teal; light plumage along her cloak; gold trim brighter. Her face, skin and black braid are unchanged (the braid's tips glow gold): she stays human.

Layout: exactly 5 columns by 2 rows of equal square cells, one body part per cell, all at the same scale. Row 1: head and short neck facing right; torso from shoulders to belt only; hip belt and coat-tail or skirt only; one upper arm, shoulder to elbow, pointing straight down; one forearm ending in a closed gripping hand, pointing down. Row 2: one thigh, hip to knee, pointing down; one lower leg with its boot, toe pointing right; the cape or cloak alone, attached at top right and trailing down-left; her black braid alone, attached at top right and draping down-left, glowing gold at the tips; a radiant ivory-and-gold bow alone, vertical, strung with a line of light, the string on the left. Paint hidden overlaps fully so the joints can turn without holes. Nothing crosses a cell edge.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### C05 Dawn wings

Save as `C05-dawn-wings-retry.png`. Attach [`fighter-parts-v1.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant-phaser/src/assets/fighter-parts-v1.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's light and pixel size.

A pair of luminous wings made of feathers of light (white core, dawn gold, pale teal edge) for Tirzah's Wings of the Morning, with no body. Strict side view, as seen from her right side: the near wing in front, the far wing a darker silhouette behind it. The wing root is at the top right of each cell, where her shoulder would be.

Layout: exactly 4 columns by 2 rows of equal square cells. Top row: folded, half open, fully spread, downbeat. Bottom row: the same four poses with a stronger glow. Each pose fits inside its cell with a clear margin on every side.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

## 2. Foes: one sheet each

Every foe in the game, one 4 × 2 sheet each. Save to `incoming/foes/`. Attach the seed [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) to each (and, once the husk is approved, the husk sheet too).

### Ashen Village (I)

#### F01 Husk

Save as `F01-husk.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 54 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: A husk: a cindered, hunched corpse-thing of ash and cracked charcoal skin, ember light glowing in its eyes and cracks, long clawed arms, scraps of rag. Ash mauve #2b1f25 #4c3437 #836a63 and old blood #59212b.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: idle, idle breathing, walk step one, walk step two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, fallen dead. Strict side view facing RIGHT in every cell, the same size in every cell, feet on the same line near the bottom of each cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### F01 Hound

Save as `F01-hound.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 40 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: A hound: a lean black war-hound, long and low, a spiked iron collar, ember eyes, bared fangs; it lunges with its jaws.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: idle, idle breathing, walk step one, walk step two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, fallen dead. Strict side view facing RIGHT in every cell, the same size in every cell, feet on the same line near the bottom of each cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### F01 Sentinel

Save as `F01-sentinel.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 54 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: A sentinel: a hooded cultist in ash-grey robes behind a round iron shield with a faint red sigil, a short curved blade held over the shield.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: idle, idle breathing, walk step one, walk step two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, fallen dead. Strict side view facing RIGHT in every cell, the same size in every cell, feet on the same line near the bottom of each cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### F01 Archer

Save as `F01-archer.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 54 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: An archer: a lean hooded cultist with a cloth mask, ash-mauve robes, a dark longbow and a quiver of black arrows. The wind-up is a full draw; the strike is the release.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: idle, idle breathing, walk step one, walk step two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, fallen dead. Strict side view facing RIGHT in every cell, the same size in every cell, feet on the same line near the bottom of each cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### F01 Wisp

Save as `F01-wisp.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 30 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: A wisp: a small drifting flame of cold violet fire around a dark core, two pale points for eyes, a ragged smoky tail; it darts and spits a spark.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: hover, hover (wings or body in the other beat), fly forward one, fly forward two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, falling dead. Strict side view facing RIGHT in every cell, the same size and the same height in every cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### Tower of Shinar (II)

#### F02 Brute

Save as `F02-brute.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 60 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: A brute of Shinar: a huge bare-chested labourer with clay-red skin paint and bronze arm bands, a brick-headed maul raised over his shoulder.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: idle, idle breathing, walk step one, walk step two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, fallen dead. Strict side view facing RIGHT in every cell, the same size in every cell, feet on the same line near the bottom of each cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### F02 Bulwark

Save as `F02-bulwark.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 56 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: A bulwark of Shinar: a guard in bronze scale behind a tall bronze tower shield, a short spear held over its top edge.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: idle, idle breathing, walk step one, walk step two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, fallen dead. Strict side view facing RIGHT in every cell, the same size in every cell, feet on the same line near the bottom of each cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### F02 Knight

Save as `F02-knight.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 56 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: A knight: a heavy fallen knight in blackened, ash-scarred plate with a tattered red tabard and a great notched sword held in two hands.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: idle, idle breathing, walk step one, walk step two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, fallen dead. Strict side view facing RIGHT in every cell, the same size in every cell, feet on the same line near the bottom of each cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### Valley of Bones (III)

#### F03 Locust drone

Save as `F03-locust-drone.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 36 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: A locust drone: a flying locust the size of a dog, amber and brown chitin, buzzing translucent wings, hooked forelegs; it dives with its legs out.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: hover, hover (wings or body in the other beat), fly forward one, fly forward two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, falling dead. Strict side view facing RIGHT in every cell, the same size and the same height in every cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### F03 Locust soldier

Save as `F03-locust-soldier.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 56 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: A locust soldier: an upright insect warrior with a man-like face under a gold crown-like helm, long dark hair, an iron breastplate, folded wings and a scorpion tail; amber and brown chitin. It strikes with a hooked spear.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: idle, idle breathing, walk step one, walk step two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, fallen dead. Strict side view facing RIGHT in every cell, the same size in every cell, feet on the same line near the bottom of each cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### Plain of Dura and Babylon (IV–V)

#### F04 Brazen Lion

Save as `F04-brazen-lion.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 44 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: The Brazen Lion: a lion of beaten bronze, its mane of riveted plates, a glowing furnace mouth; it pounces claws first.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: idle, idle breathing, walk step one, walk step two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, fallen dead. Strict side view facing RIGHT in every cell, the same size in every cell, feet on the same line near the bottom of each cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### F04 Fire-priest

Save as `F04-fire-priest.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 56 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: A Chaldean fire-priest: a tall figure in rust-red and gold robes with a high cylindrical hat, swinging a bronze censer on a chain that pours out fire.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: idle, idle breathing, walk step one, walk step two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, fallen dead. Strict side view facing RIGHT in every cell, the same size in every cell, feet on the same line near the bottom of each cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### F05 Vessel wraith

Save as `F05-vessel-wraith.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 48 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: A vessel wraith: a floating shape of violet smoke (#650684, #37033c) coiled around a stolen gold temple cup, two thin smoke arms, pale eyes; it hurls wine-dark drops.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: hover, hover (wings or body in the other beat), fly forward one, fly forward two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, falling dead. Strict side view facing RIGHT in every cell, the same size and the same height in every cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### F05 Scribe of the Veil

Save as `F05-scribe.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 54 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: A scribe of the Veil: a thin robed scribe in deep violet and black, face hidden by a hanging veil, a long reed pen in one hand that writes glowing violet glyphs in the air.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: idle, idle breathing, walk step one, walk step two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, fallen dead. Strict side view facing RIGHT in every cell, the same size in every cell, feet on the same line near the bottom of each cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### Persia (VI)

#### F06 Undying Host

Save as `F06-undying-host.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 54 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: A soldier of the Undying Host: a gaunt dead soldier in rusted Persian scale armour and a torn cloak, grey skin drawn tight, cold blue light in the eyes, a chipped curved sword. In the last frame it has fallen but is clearly not finished.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: idle, idle breathing, walk step one, walk step two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, fallen dead. Strict side view facing RIGHT in every cell, the same size in every cell, feet on the same line near the bottom of each cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### F06 Fallen Gale

Save as `F06-fallen-gale.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 50 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: The Fallen Gale: a storm flier, a lean dark winged figure with torn grey wings and blue-white lightning crackling along their edges; it dives and throws a bolt.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: hover, hover (wings or body in the other beat), fly forward one, fly forward two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, falling dead. Strict side view facing RIGHT in every cell, the same size and the same height in every cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### Fallen Crowns (VII–IX)

#### F07 Antlered Stalker

Save as `F07-antlered-stalker.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 44 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: The Antlered Stalker: a gaunt four-legged hunter, long and low, with great branching antlers and hooked claws, hunt browns #332424 #754733; it crouches, then pounces and rakes.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: idle, idle breathing, walk step one, walk step two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, fallen dead. Strict side view facing RIGHT in every cell, the same size in every cell, feet on the same line near the bottom of each cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### F08 Swarm Carrier

Save as `F08-swarm-carrier.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 50 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: The Swarm Carrier: a bloated flying sac-creature of sick green and grey flesh on thin membrane wings, a cloud of small insects pouring from its vents; plague greens #294637 #7d9666.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: hover, hover (wings or body in the other beat), fly forward one, fly forward two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, falling dead. Strict side view facing RIGHT in every cell, the same size and the same height in every cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### F09 Slag Golem

Save as `F09-slag-golem.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 64 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: The Slag Golem: a hulking golem of cooling black slag with cinder-rust plates (#822b12, #a44019) and a glowing molten core in its chest; it raises both fists and slams the ground.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: idle, idle breathing, walk step one, walk step two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, fallen dead. Strict side view facing RIGHT in every cell, the same size in every cell, feet on the same line near the bottom of each cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### The coast and the deep (X)

#### F10 Eel

Save as `F10-eel.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 30 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: A great eel of the Sunken Temple: long and dark blue-green, a pale belly, a fin along its back, small luminous eyes and a wide mouth of needle teeth.

Layout: exactly 4 columns by 2 rows of equal square cells, the same creature in all eight. Top row: a swim cycle in four frames, the body waving left to right. Bottom row: bite wind-up (jaw open, body coiled), bite strike, hurt recoiling, dead and drifting. Strict side view facing RIGHT, the same size in every cell, nothing crossing a cell edge.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### The Day of Gog (XIV)

#### F14 Rider

Save as `F14-rider.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 64 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: A rider of the north: a horseman in furs over iron scale, a conical helm, a long lance, on a heavy dark war-horse. Walk frames are the horse's gait; the wind-up is the horse rearing; the strike is the charge with the lance down.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: idle, idle breathing, walk step one, walk step two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, fallen dead. Strict side view facing RIGHT in every cell, the same size in every cell, feet on the same line near the bottom of each cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### F14 Standard-bearer

Save as `F14-standard-bearer.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 56 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: A standard-bearer of the north: a soldier in furs and iron scale holding a tall pole topped with a bronze beast's head and a long dark-red pennant with no lettering; he swings the pole as a weapon.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: idle, idle breathing, walk step one, walk step two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, fallen dead. Strict side view facing RIGHT in every cell, the same size in every cell, feet on the same line near the bottom of each cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### F14 Sapper

Save as `F14-sapper.png`. Attach [`foes-ashen.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/foes-ashen.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's palette depth, warm near-black outline, light from the front and above, proportions and scale, but draw a NEW foe. Painted as if the foe stood about 54 pixels tall. Detail only on the face, hands and weapon; the weapon or claw is the brightest, most separate shape so the player can read the attack.

FOE: A sapper of the north: a lean soldier in a leather hood and furs with a satchel of clay pots; the wind-up holds a lit pot of fire overhead, the strike throws it.

Layout: exactly 4 columns by 2 rows of equal square cells, the same foe in all eight. Top row: idle, idle breathing, walk step one, walk step two. Bottom row: attack wind-up (held and readable), attack strike, hurt recoiling, fallen dead. Strict side view facing RIGHT in every cell, the same size in every cell, feet on the same line near the bottom of each cell, nothing crossing a cell edge, wide empty space around each figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

## 3. Bosses: two sheets each

Each boss in two 4 × 2 sheets: **moves** and **special and end**. Save to `incoming/bosses/`. Attach the seed [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) to each (and, once the Gilded Idol is approved, its sheets too).

### B01 The Gilded Idol (I)

#### Moves

Save as `B01-moves.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 150 pixels tall. Big readable shapes; its signature shape (the hollow golden idol on its plinth) stays the same in every frame.

BOSS: A towering hollow golden idol standing on a stone plinth, its gold plates cracked over dark rot beneath, burning eyes, huge arms.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: idle, idle breathing, move step one, move step two. Bottom row: first attack winding up (overhead slam), first attack striking, second attack winding up (sweeping arm), second attack striking. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### Special and end

Save as `B01-special.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 150 pixels tall. Big readable shapes; its signature shape (the hollow golden idol on its plinth) stays the same in every frame.

BOSS: A towering hollow golden idol standing on a stone plinth, its gold plates cracked over dark rot beneath, burning eyes, huge arms.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: the special attack winding up (a burst of gold shards), the special attack released, enraged idle, enraged roar. Bottom row: hurt, the idol cracked and listing, the plates falling away, a heap of broken gold on the plinth. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### B02 The Gatekeeper (II)

#### Moves

Save as `B02-moves.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 120 pixels tall. Big readable shapes; its signature shape (the long draconic body chained to a gate) stays the same in every frame.

BOSS: A draconic beast of the Tower of Shinar, dark red scales and brass horns, iron chains bolted to its collar and legs, ember light in its throat.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: idle, idle breathing, move step one, move step two. Bottom row: first attack winding up (bite), first attack striking, second attack winding up (tail sweep), second attack striking. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### Special and end

Save as `B02-special.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 120 pixels tall. Big readable shapes; its signature shape (the long draconic body chained to a gate) stays the same in every frame.

BOSS: A draconic beast of the Tower of Shinar, dark red scales and brass horns, iron chains bolted to its collar and legs, ember light in its throat.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: the special attack winding up (fire breath), the special attack released, enraged idle, enraged roar. Bottom row: hurt, straining at its chains, head down, collapsing in its chains, lying still, the chains slack. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### B03 The Crimson Marshal (II)

#### Moves

Save as `B03-moves.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 110 pixels tall. Big readable shapes; its signature shape (the crimson-lacquered armour and very long blade) stays the same in every frame.

BOSS: A towering human general in crimson-lacquered armour with a plumed helm and a very long blade; human, proud and cold.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: idle, idle breathing, move step one, move step two. Bottom row: first attack winding up (overhead cut), first attack striking, second attack winding up (lunge), second attack striking. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### Special and end

Save as `B03-special.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 110 pixels tall. Big readable shapes; its signature shape (the crimson-lacquered armour and very long blade) stays the same in every frame.

BOSS: A towering human general in crimson-lacquered armour with a plumed helm and a very long blade; human, proud and cold.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: the special attack winding up (an edge wave of red light thrown along the ground), the special attack released, enraged idle, enraged roar. Bottom row: hurt, down on one knee, blade planted, falling forward, fallen, the blade beside him. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### B04 The Locust King (III)

#### Moves

Save as `B04-moves.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 120 pixels tall. Big readable shapes; its signature shape (the gold crown and the scorpion tail) stays the same in every frame.

BOSS: A crowned insectile king of the abyss, amber and black chitin, a man-like face under a gold crown, long dark hair, iron breastplate, wide wings and a great scorpion tail.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: idle, idle breathing, move step one, move step two. Bottom row: first attack winding up (claw rake), first attack striking, second attack winding up (acid spit), second attack striking. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### Special and end

Save as `B04-special.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 120 pixels tall. Big readable shapes; its signature shape (the gold crown and the scorpion tail) stays the same in every frame.

BOSS: A crowned insectile king of the abyss, amber and black chitin, a man-like face under a gold crown, long dark hair, iron breastplate, wide wings and a great scorpion tail.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: the special attack winding up (a screech that calls the swarm), the special attack released, enraged idle, enraged roar. Bottom row: hurt, wings torn, sunk to its knees, toppling backward, fallen, the crown rolled away. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### B05 The Image of Gold (IV, Daniel 3)

#### Moves

Save as `B05-moves.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 200 pixels tall. Big readable shapes; its signature shape (the colossal gold statue with a stern face) stays the same in every frame.

BOSS: A colossal golden statue of a king with a stern face and a raised sceptre, standing on a squared base; gold #dcb87c with deep bronze shadows.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: idle, idle breathing, move step one, move step two. Bottom row: first attack winding up (sceptre smite), first attack striking, second attack winding up (stamp), second attack striking. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### Special and end

Save as `B05-special.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 200 pixels tall. Big readable shapes; its signature shape (the colossal gold statue with a stern face) stays the same in every frame.

BOSS: A colossal golden statue of a king with a stern face and a raised sceptre, standing on a squared base; gold #dcb87c with deep bronze shadows.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: the special attack winding up (scattered fire from its open hand), the special attack released, enraged idle, enraged roar. Bottom row: hurt, cracked across the chest, leaning, breaking at the waist, a ruin of gold blocks. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### B06 The Weigher (V, Daniel 5)

#### Moves

Save as `B06-moves.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 120 pixels tall. Big readable shapes; its signature shape (the great bronze scales) stays the same in every frame.

BOSS: A tall robed judge in deep blue and gold, face shadowed under a hood, holding great bronze scales; beside him floats a disembodied hand of white light that writes in the air (draw only light strokes, no letters).

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: idle, idle breathing, move step one, move step two. Bottom row: first attack winding up (scale-pan blow), first attack striking, second attack winding up (the hand's swipe), second attack striking. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### Special and end

Save as `B06-special.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 120 pixels tall. Big readable shapes; its signature shape (the great bronze scales) stays the same in every frame.

BOSS: A tall robed judge in deep blue and gold, face shadowed under a hood, holding great bronze scales; beside him floats a disembodied hand of white light that writes in the air (draw only light strokes, no letters).

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: the special attack winding up (weights falling from above), the special attack released, enraged idle, enraged roar. Bottom row: hurt, the scales tipped, kneeling, fading, only the robe and the scales on the ground. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### B07 The Prince of the Power of the Air (VI)

#### Moves

Save as `B07-moves.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 130 pixels tall. Big readable shapes; its signature shape (the torn storm wings) stays the same in every frame.

BOSS: A storm-wreathed fallen angel: grey and slate armour, great torn wings, a crown of lightning, a spear of lightning, cloud trailing from his body. Fallen power is jagged and torn, never holy gold.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: idle, idle breathing, move step one, move step two. Bottom row: first attack winding up (spear thrust), first attack striking, second attack winding up (wing gust), second attack striking. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### Special and end

Save as `B07-special.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 130 pixels tall. Big readable shapes; its signature shape (the torn storm wings) stays the same in every frame.

BOSS: A storm-wreathed fallen angel: grey and slate armour, great torn wings, a crown of lightning, a spear of lightning, cloud trailing from his body. Fallen power is jagged and torn, never holy gold.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: the special attack winding up (lightning called down), the special attack released, enraged idle, enraged roar. Bottom row: hurt, wings drooping, sunk to a knee, torn away into cloud, a few drifting feathers and sparks. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### B08 The Prince of the Kingdom of Persia (VI)

#### Moves

Save as `B08-moves.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 130 pixels tall. Big readable shapes; its signature shape (the tall onyx crown and dark wings) stays the same in every frame.

BOSS: A regal fallen angel prince in Persian lamellar armour of dark gold and onyx, a tall crown, a curved sword, dark wings folded behind.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: idle, idle breathing, move step one, move step two. Bottom row: first attack winding up (curved-sword cut), first attack striking, second attack winding up (wing strike), second attack striking. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### Special and end

Save as `B08-special.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 130 pixels tall. Big readable shapes; its signature shape (the tall onyx crown and dark wings) stays the same in every frame.

BOSS: A regal fallen angel prince in Persian lamellar armour of dark gold and onyx, a tall crown, a curved sword, dark wings folded behind.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: the special attack winding up (a ring of dark fire), the special attack released, enraged idle, enraged roar. Bottom row: hurt, withstood: driven to one knee, wings spread, struck by light from above, recoiling, cast down, kneeling with head bowed. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### B09 The Prince of Grecia (X, Daniel 8)

#### Moves

Save as `B09-moves.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 150 pixels tall. Big readable shapes; its signature shape (the colossal he-goat with one great horn) stays the same in every frame.

BOSS: A colossal shaggy he-goat of storm-grey and white with one great horn between its eyes, hooves striking sparks.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: idle, idle breathing, move step one, move step two. Bottom row: first attack winding up (horn charge), first attack striking, second attack winding up (rearing stamp), second attack striking. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### Special and end

Save as `B09-special.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 150 pixels tall. Big readable shapes; its signature shape (the colossal he-goat with one great horn) stays the same in every frame.

BOSS: A colossal shaggy he-goat of storm-grey and white with one great horn between its eyes, hooves striking sparks.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: the special attack winding up (the horn broken and four horns rising in its place), the special attack released, enraged idle, enraged roar. Bottom row: hurt, staggered, head low, falling on its side, fallen, the four horns dark. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### B11a Dagon (XI)

#### Moves

Save as `B11-dagon-moves.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 120 pixels tall. Big readable shapes; its signature shape (the fish-skin hood and the trident) stays the same in every frame.

BOSS: Dagon, a god of the nations: a towering figure twice a man's height in scaled sea-green armour, a fish-skin hood over a crowned head, a trident.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: idle, idle breathing, move step one, move step two. Bottom row: first attack winding up (trident thrust), first attack striking, second attack winding up (trident sweep), second attack striking. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### Special and end

Save as `B11-dagon-special.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 120 pixels tall. Big readable shapes; its signature shape (the fish-skin hood and the trident) stays the same in every frame.

BOSS: Dagon, a god of the nations: a towering figure twice a man's height in scaled sea-green armour, a fish-skin hood over a crowned head, a trident.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: the special attack winding up (a tide rolling along the floor), the special attack released, enraged idle, enraged roar. Bottom row: hurt, staggered, the trident dropped, toppling, fallen on its face. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### B11b Molech (XI)

#### Moves

Save as `B11-molech-moves.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 120 pixels tall. Big readable shapes; its signature shape (the bull head and horns swept forward) stays the same in every frame.

BOSS: Molech, a god of the nations: a towering bronze bull-headed figure, horns swept forward, fire burning in an open furnace in its chest, a burning blade.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: idle, idle breathing, move step one, move step two. Bottom row: first attack winding up (burning-blade cut), first attack striking, second attack winding up (horn gore), second attack striking. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### Special and end

Save as `B11-molech-special.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 120 pixels tall. Big readable shapes; its signature shape (the bull head and horns swept forward) stays the same in every frame.

BOSS: Molech, a god of the nations: a towering bronze bull-headed figure, horns swept forward, fire burning in an open furnace in its chest, a burning blade.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: the special attack winding up (fire marks set on the ground), the special attack released, enraged idle, enraged roar. Bottom row: hurt, the furnace guttering, kneeling, toppling, fallen on its face, the fire out. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### B11c Baal (XI)

#### Moves

Save as `B11-baal-moves.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 120 pixels tall. Big readable shapes; its signature shape (the tall horned crown and the lightning spear) stays the same in every frame.

BOSS: Baal, a god of the nations: a dark storm lord in violet and gold, a tall horned crown, a spear crackling with lightning.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: idle, idle breathing, move step one, move step two. Bottom row: first attack winding up (spear thrust), first attack striking, second attack winding up (a step behind his foe (a blur of violet)), second attack striking. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### Special and end

Save as `B11-baal-special.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 120 pixels tall. Big readable shapes; its signature shape (the tall horned crown and the lightning spear) stays the same in every frame.

BOSS: Baal, a god of the nations: a dark storm lord in violet and gold, a tall horned crown, a spear crackling with lightning.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: the special attack winding up (chained lightning), the special attack released, enraged idle, enraged roar. Bottom row: hurt, the spear dark, kneeling, toppling, fallen on its face. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### B12 The King of the North (XII, Daniel 11)

#### Moves

Save as `B12-moves.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 120 pixels tall. Big readable shapes; its signature shape (the tall spiked iron crown and the red-glowing greatsword) stays the same in every frame.

BOSS: A towering warrior-king in crimson and iron, a tall spiked iron crown tipped in gold, a long cloak, a red-glowing greatsword.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: idle, idle breathing, move step one, move step two. Bottom row: first attack winding up (greatsword strike), first attack striking, second attack winding up (fury dash), second attack striking. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### Special and end

Save as `B12-special.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 120 pixels tall. Big readable shapes; its signature shape (the tall spiked iron crown and the red-glowing greatsword) stays the same in every frame.

BOSS: A towering warrior-king in crimson and iron, a tall spiked iron crown tipped in gold, a long cloak, a red-glowing greatsword.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: the special attack winding up (the whirlwind: a low spin with the blade near the floor), the special attack released, enraged idle, enraged roar. Bottom row: hurt, alone and kneeling, none to help him, falling, fallen, the crown beside him. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### B13 The Prince of Tyrus (XIII, Ezekiel 28)

#### Moves

Save as `B13-moves.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 120 pixels tall. Big readable shapes; its signature shape (the high conical tiara and the nine-stone breastplate) stays the same in every frame.

BOSS: A tall merchant prince in Tyrian purple and gold with a high conical tiara, a breastplate of nine different precious stones in three rows of three, a gold sceptre; behind him the dark feathered wings of a great winged shadow with stones set in them.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: idle, idle breathing, move step one, move step two. Bottom row: first attack winding up (sceptre strike), first attack striking, second attack winding up (a thrown fan of gems), second attack striking. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### Special and end

Save as `B13-special.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 120 pixels tall. Big readable shapes; its signature shape (the high conical tiara and the nine-stone breastplate) stays the same in every frame.

BOSS: A tall merchant prince in Tyrian purple and gold with a high conical tiara, a breastplate of nine different precious stones in three rows of three, a gold sceptre; behind him the dark feathered wings of a great winged shadow with stones set in them.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: the special attack winding up (the nine stones circling him, wings spread), the special attack released, enraged idle, enraged roar. Bottom row: hurt, burning from within, purple scorched, kneeling, bound by chains from the floor, turning to ash. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### B14a Meshech (XIV)

#### Moves

Save as `B14-meshech-moves.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 100 pixels tall. Big readable shapes; its signature shape (the great tower shield) stays the same in every frame.

BOSS: Meshech, a prince of the north: a broad warrior in heavy iron scale and furs, a horned helm, a great iron tower shield and a short spear.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: idle, idle breathing, move step one, move step two. Bottom row: first attack winding up (spear jab over the shield), first attack striking, second attack winding up (shield bash), second attack striking. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### Special and end

Save as `B14-meshech-special.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 100 pixels tall. Big readable shapes; its signature shape (the great tower shield) stays the same in every frame.

BOSS: Meshech, a prince of the north: a broad warrior in heavy iron scale and furs, a horned helm, a great iron tower shield and a short spear.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: the special attack winding up (a full charge behind the shield), the special attack released, enraged idle, enraged roar. Bottom row: hurt, dazed against a wall, shield lowered, kneeling, fallen behind his shield. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### B14b Tubal (XIV)

#### Moves

Save as `B14-tubal-moves.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 90 pixels tall. Big readable shapes; its signature shape (the war-bow and the forge-hammer on his back) stays the same in every frame.

BOSS: Tubal, a prince of the north: a lean warrior in bronze and furs with a recurve war-bow and a forge-hammer slung on his back, a smith's leather apron over his mail.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: idle, idle breathing, move step one, move step two. Bottom row: first attack winding up (bow draw), first attack striking, second attack winding up (a fan of three arrows), second attack striking. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### Special and end

Save as `B14-tubal-special.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 90 pixels tall. Big readable shapes; its signature shape (the war-bow and the forge-hammer on his back) stays the same in every frame.

BOSS: Tubal, a prince of the north: a lean warrior in bronze and furs with a recurve war-bow and a forge-hammer slung on his back, a smith's leather apron over his mail.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: the special attack winding up (a leap down with the hammer and forge fire), the special attack released, enraged idle, enraged roar. Bottom row: hurt, kneeling, falling, fallen. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### B14c The Engine of the North (XIV)

#### Moves

Save as `B14-engine-moves.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 180 pixels tall. Big readable shapes; its signature shape (the rolling siege tower with a ram) stays the same in every frame.

BOSS: A rolling siege tower of dark timber and iron on great wheels, a bronze ram's head on a swinging beam at the front, a fighting deck on top with braziers. Draw it facing right.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: idle, idle breathing, move step one, move step two. Bottom row: first attack winding up (ram swing), first attack striking, second attack winding up (a pot of fire thrown from the deck), second attack striking. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### Special and end

Save as `B14-engine-special.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 180 pixels tall. Big readable shapes; its signature shape (the rolling siege tower with a ram) stays the same in every frame.

BOSS: A rolling siege tower of dark timber and iron on great wheels, a bronze ram's head on a swinging beam at the front, a fighting deck on top with braziers. Draw it facing right.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: the special attack winding up (the full roll forward), the special attack released, enraged idle, enraged roar. Bottom row: hurt, burning, the deck smoking, the deck falling in, a burnt wreck on broken wheels. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### B14d Gog, the chief prince (XIV, Ezekiel 38)

#### Moves

Save as `B14-gog-moves.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 130 pixels tall. Big readable shapes; its signature shape (the horned black-iron helm and the vast cloak of furs) stays the same in every frame.

BOSS: Gog, the chief prince of Meshech and Tubal: a giant warlord of the land of Magog in black iron and heavy furs, a horned helm, a great sword-axe; a vast dark cloak.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: idle, idle breathing, move step one, move step two. Bottom row: first attack winding up (sword-axe cleave), first attack striking, second attack winding up (a stamp that cracks the ground), second attack striking. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### Special and end

Save as `B14-gog-special.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 130 pixels tall. Big readable shapes; its signature shape (the horned black-iron helm and the vast cloak of furs) stays the same in every frame.

BOSS: Gog, the chief prince of Meshech and Tubal: a giant warlord of the land of Magog in black iron and heavy furs, a horned helm, a great sword-axe; a vast dark cloak.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: the special attack winding up (standing in hail and fire falling from the sky), the special attack released, enraged idle, enraged roar. Bottom row: hurt, staggered by hailstones, kneeling, struck down by fire from above, fallen on the mountain. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

### B14e The Warden of the Salt (XIV, Ezekiel 47)

#### Moves

Save as `B14-salt-warden-moves.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 110 pixels tall. Big readable shapes; its signature shape (the crust of white salt crystals and the salt staff) stays the same in every frame.

BOSS: The Warden of the Salt marshes: a tall pale robed guardian crusted in white salt crystals, brine dripping from its sleeves, a staff of salt crystal.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: idle, idle breathing, move step one, move step two. Bottom row: first attack winding up (staff strike), first attack striking, second attack winding up (a spray of brine), second attack striking. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### Special and end

Save as `B14-salt-warden-special.png`. Attach [`varkhos-hunt-atlas.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant/src/assets/varkhos-hunt-atlas.png) first.
```
Premium 2D pixel art sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached boss sheet's palette depth, warm near-black outline, light from the front and above and level of detail, but draw a NEW boss. Painted as if the boss stood about 110 pixels tall. Big readable shapes; its signature shape (the crust of white salt crystals and the salt staff) stays the same in every frame.

BOSS: The Warden of the Salt marshes: a tall pale robed guardian crusted in white salt crystals, brine dripping from its sleeves, a staff of salt crystal.

Layout: exactly 4 columns by 2 rows of equal square cells, the same boss at the same size in all eight. Top row: the special attack winding up (a ring of salt crystals rising from the ground), the special attack released, enraged idle, enraged roar. Bottom row: hurt, cracking, kneeling, crumbling, a heap of salt. Strict side view facing RIGHT, feet on the same line near the bottom of every cell, nothing crossing a cell edge, wide empty space around the figure.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

## 4. Portraits: one sheet each

Dialogue and menu busts, three expressions in a 3 × 1 sheet. Save to `incoming/ui/`. Attach the hero's own sheet and, as the style reference, Uri's approved portraits [`U02-uri-portraits.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant-phaser/art/incoming/ui/U02-uri-portraits.png).

#### U03 Elior

Save as `U03-elior.png`. Attach [`fighter-parts-v1.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant-phaser/src/assets/fighter-parts-v1.png) and [`U02-uri-portraits.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant-phaser/art/incoming/ui/U02-uri-portraits.png) first.
```
Premium 2D pixel art portrait sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the second attached image's portrait framing, pixel size and light, and the first attached image's character design and colours exactly. Painted as if each portrait were about 128 pixels square.

CHARACTER: Elior: an adult Black man with dark warm-brown skin, short white hair and a short white beard, a charcoal coat with gold edges, a burgundy scarf, leather armour. Human, steady, kind eyes.

Layout: exactly 3 equal square cells side by side, the same character, head and shoulders, facing RIGHT in each: calm, resolute, struck by a blow. The same size and position in all three.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### U03 Tirzah

Save as `U03-tirzah.png`. Attach [`fighter-parts-v1.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant-phaser/src/assets/fighter-parts-v1.png) and [`U02-uri-portraits.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant-phaser/art/incoming/ui/U02-uri-portraits.png) first.
```
Premium 2D pixel art portrait sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the second attached image's portrait framing, pixel size and light, and the first attached image's character design and colours exactly. Painted as if each portrait were about 128 pixels square.

CHARACTER: Tirzah: an adult Black woman with warm-brown skin and a long black braid, a teal and charcoal tunic with gold trim, the ivory-and-gold bow over her shoulder.

Layout: exactly 3 equal square cells side by side, the same character, head and shoulders, facing RIGHT in each: calm, resolute, struck by a blow. The same size and position in all three.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### U03 Barak

Save as `U03-barak.png`. Attach [`barak-actions.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant-phaser/src/assets/barak-actions.png) and [`U02-uri-portraits.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant-phaser/art/incoming/ui/U02-uri-portraits.png) first.
```
Premium 2D pixel art portrait sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the second attached image's portrait framing, pixel size and light, and the first attached image's character design and colours exactly. Painted as if each portrait were about 128 pixels square.

CHARACTER: Barak: a brown-skinned teenage boy with windswept short chalk-white hair and one forward curl, a midnight-indigo sleeveless tunic, an ochre sash, copper wrist cuffs, faint ice-blue sparks at his fingertips.

Layout: exactly 3 equal square cells side by side, the same character, head and shoulders, facing RIGHT in each: calm, resolute, struck by a blow. The same size and position in all three.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

## 5. Effects sheets

Bright shapes on black, each row one effect played left to right. Save to `incoming/vfx/`. Attach the seed [`vfx-impacts.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant-phaser/src/assets/vfx-impacts.png).

#### V08 World effects

Save as `V08-world-effects-retry.png`. Attach [`vfx-impacts.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant-phaser/src/assets/vfx-impacts.png) first.
```
Premium 2D pixel art effects sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's light, colours and pixel size. Effects are bright shapes made to be added to the scene as light: white at the core, fading through colour to the edge.

Layout: exactly 4 columns by 4 rows of equal square cells, one effect per row in four frames. Row 1: a dust puff kicked up from the ground. Row 2: a water splash. Row 3: a burst of lava embers. Row 4: a burst of wood splinters.

Every effect travels or points to the RIGHT. Nothing crosses a cell edge; the space between cells is empty black with no lines.

Background: pure black #000000 everywhere outside the effects, with no glow haze spreading into it beyond each shape's own edge. No text, numbers, grid lines, borders, frames or watermark.
```

#### V11 Uri's calling and the Crown of Flame

Save as `V11-uri-calling-retry.png`. Attach [`vfx-impacts.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant-phaser/src/assets/vfx-impacts.png) first.
```
Premium 2D pixel art effects sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's light, colours and pixel size. Effects are bright shapes made to be added to the scene as light: white at the core, fading through colour to the edge.

Layout: exactly 4 columns by 4 rows of equal square cells, one effect per row in four frames. Row 1: a hand-flame blooming (white-gold core, orange, warm red edge). Row 2: an ember-rune circle on the ground with a pillar of fire rising from it. Row 3: two streams of fire joining into a floating crown of flame. Row 4: a looping shoulder aura of fire. No bodies.

Every effect travels or points to the RIGHT. Nothing crosses a cell edge; the space between cells is empty black with no lines.

Background: pure black #000000 everywhere outside the effects, with no glow haze spreading into it beyond each shape's own edge. No text, numbers, grid lines, borders, frames or watermark.
```

#### V12 Status marks

Save as `V12-status-marks.png`. Attach [`vfx-impacts.png`](https://github.com/MrBobb808/Boatride/blob/claude/boat-ride-checkin-list-7hwd19/remnant-phaser/src/assets/vfx-impacts.png) first.
```
Premium 2D pixel art effects sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Match the attached sheet's light, colours and pixel size. Effects are bright shapes made to be added to the scene as light: white at the core, fading through colour to the edge.

Layout: exactly 4 columns by 4 rows of equal square cells, one looping effect per row in four frames, each sized to sit over a foe's head or body. Row 1: burning (small flames licking up). Row 2: shocked (blue-white sparks jumping). Row 3: frozen (pale blue frost crystals forming). Row 4: holy-marked (a small ring of gold light turning).

Every effect travels or points to the RIGHT. Nothing crosses a cell edge; the space between cells is empty black with no lines.

Background: pure black #000000 everywhere outside the effects, with no glow haze spreading into it beyond each shape's own edge. No text, numbers, grid lines, borders, frames or watermark.
```

## 6. Props: one sheet per place

Set pieces for the rooms of each chapter, in place of shapes drawn in code: eight props a sheet, each standing on the bottom of its cell. Save to `incoming/environments/`. Make the Ashen Village first and attach it to the rest.

#### P01 The Ashen Village (I)

Save as `P01-ashen-village-props.png`.
```
Premium 2D pixel art props sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Scenery props for a side-scrolling level, seen in strict side view.

PLACE: a burnt hill village at night, charred timber, ash, dying embers; violet night colours #1c1727 #2a2338, moonlit amber rims #f1d9b0

Layout: exactly 4 columns by 2 rows of equal square cells, one prop per cell, in this order: a stone well, a burnt cart, a charred doorway, a leaning fence, a smoking brazier, a shrine altar of rough stone with a small gold flame, a broken barrel and crates, a dead tree. Each prop stands on the same line near the bottom of its cell, at a consistent scale (a doorway is about 60 pixels tall), nothing crossing a cell edge.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### P02 The Tower of Shinar (II)

Save as `P02-shinar-props.png`. Attach the approved Ashen Village props sheet first.
```
Premium 2D pixel art props sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Scenery props for a side-scrolling level, seen in strict side view. Match the attached props sheet's scale, outline, light and pixel size.

PLACE: a vast brick ziggurat under a storm, baked brick and bitumen, bronze fittings; #6a4a38 #2e1e16 with ember light

Layout: exactly 4 columns by 2 rows of equal square cells, one prop per cell, in this order: a brick pillar, a bronze brazier, a stack of bricks, a ladder, a bronze gate, a stone altar with a gold flame, a broken statue, a hanging chain. Each prop stands on the same line near the bottom of its cell, at a consistent scale (a doorway is about 60 pixels tall), nothing crossing a cell edge.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### P03 The Valley of Bones (III)

Save as `P03-valley-props.png`. Attach the approved Ashen Village props sheet first.
```
Premium 2D pixel art props sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Scenery props for a side-scrolling level, seen in strict side view. Match the attached props sheet's scale, outline, light and pixel size.

PLACE: a bleached valley of dry bones under a pale sun; bone white #cdbf9e, sand #9a8c74, dark #3e352c

Layout: exactly 4 columns by 2 rows of equal square cells, one prop per cell, in this order: a great ribcage, a pile of skulls, a dead thorn tree, a broken cart, a cairn of stones, a stone altar with a gold flame, a half-buried shield, a bleached horned skull. Each prop stands on the same line near the bottom of its cell, at a consistent scale (a doorway is about 60 pixels tall), nothing crossing a cell edge.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### P05 Babylon's palace (V)

Save as `P05-babylon-props.png`. Attach the approved Ashen Village props sheet first.
```
Premium 2D pixel art props sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Scenery props for a side-scrolling level, seen in strict side view. Match the attached props sheet's scale, outline, light and pixel size.

PLACE: Babylon on the night of the feast: lapis blue glazed brick #24386a, gold, lamplight #ffb35a

Layout: exactly 4 columns by 2 rows of equal square cells, one prop per cell, in this order: a glazed lion relief panel, a tall lamp stand, a feast table with gold cups, a palm in a pot, a column, a stone altar with a gold flame, a hanging lantern, a throne. Each prop stands on the same line near the bottom of its cell, at a consistent scale (a doorway is about 60 pixels tall), nothing crossing a cell edge.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### P07 The Crown of the Hunt (VII)

Save as `P07-hunt-props.png`. Attach the approved Ashen Village props sheet first.
```
Premium 2D pixel art props sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Scenery props for a side-scrolling level, seen in strict side view. Match the attached props sheet's scale, outline, light and pixel size.

PLACE: a moonlit forest of the hunt, twisted trees, antlers, hunt browns #332424 #754733

Layout: exactly 4 columns by 2 rows of equal square cells, one prop per cell, in this order: a twisted tree hung with antlers, a pile of antlers, a hunter's trap, a stone grove pillar, a fallen log, a stone altar with a gold flame, a hanging lantern, a thorn bush. Each prop stands on the same line near the bottom of its cell, at a consistent scale (a doorway is about 60 pixels tall), nothing crossing a cell edge.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### P09 The Crown of Cinders (IX)

Save as `P09-cinders-props.png`. Attach the approved Ashen Village props sheet first.
```
Premium 2D pixel art props sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Scenery props for a side-scrolling level, seen in strict side view. Match the attached props sheet's scale, outline, light and pixel size.

PLACE: a foundry of slag and chains, rust #822b12, cinders #a44019, molten orange light

Layout: exactly 4 columns by 2 rows of equal square cells, one prop per cell, in this order: an anvil, a bellows, a crucible pouring slag, a chain winch, a pile of slag, a stone altar with a gold flame, a forge chimney, a cart of ingots. Each prop stands on the same line near the bottom of its cell, at a consistent scale (a doorway is about 60 pixels tall), nothing crossing a cell edge.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### P10 The Chittim coast (X)

Save as `P10-coast-props.png`. Attach the approved Ashen Village props sheet first.
```
Premium 2D pixel art props sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Scenery props for a side-scrolling level, seen in strict side view. Match the attached props sheet's scale, outline, light and pixel size.

PLACE: a storm coast of white cliffs and a ruined colonnade; pale stone #a49c8a, slate #24303c

Layout: exactly 4 columns by 2 rows of equal square cells, one prop per cell, in this order: a broken column, a fallen capital, a boat on its side, a mooring post with rope, a statue of a goddess with no face, a stone altar with a gold flame, a pile of nets, a rock with seaweed. Each prop stands on the same line near the bottom of its cell, at a consistent scale (a doorway is about 60 pixels tall), nothing crossing a cell edge.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### P12 Remnant's Rest

Save as `P12-rest-props.png`. Attach the approved Ashen Village props sheet first.
```
Premium 2D pixel art props sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Scenery props for a side-scrolling level, seen in strict side view. Match the attached props sheet's scale, outline, light and pixel size.

PLACE: a hopeful camp of survivors at dusk; warm firelight, canvas, cypress green

Layout: exactly 4 columns by 2 rows of equal square cells, one prop per cell, in this order: a tent, a campfire with a cooking pot, a market stall, a forge anvil under an awning, a cypress tree, a stone altar with a gold flame, a well, a stack of crates and sacks. Each prop stands on the same line near the bottom of its cell, at a consistent scale (a doorway is about 60 pixels tall), nothing crossing a cell edge.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

#### P14 The Day of Gog (XIV)

Save as `P14-gog-props.png`. Attach the approved Ashen Village props sheet first.
```
Premium 2D pixel art props sprite sheet for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted small and scaled up with no smoothing. Confident warm near-black outlines, two or three flat tones per material in clean clusters, no gradients, no airbrush, no noise or dithering texture. Key and rim light from the front and above (the right and top edges brightest, shadow falling left and below). Original design. Scenery props for a side-scrolling level, seen in strict side view. Match the attached props sheet's scale, outline, light and pixel size.

PLACE: unwalled villages under the host of the north, then the mountain in hail and fire; earth browns #8a7258, fire orange

Layout: exactly 4 columns by 2 rows of equal square cells, one prop per cell, in this order: a village house without walls, a vine on a trellis, a war-chariot, a pile of shields and spears, a fur tent of the host, a stone altar with a gold flame, a cracked boulder, a smouldering stump. Each prop stands on the same line near the bottom of its cell, at a consistent scale (a doorway is about 60 pixels tall), nothing crossing a cell edge.

Background: solid flat pure magenta #FF00FF everywhere outside the figures, edge to edge, with hard edges against them and no magenta on them. No text, letters, numbers, grid lines, borders, frames, floor shadows, scenery or watermark.
```

## Not sprite sheets: parallax backdrops

The painted sky behind each room is one wide picture, not a sheet; it is here for when the sheets are done. Make the
far layer first, then attach it to the other two.

#### E01 The Ashen Village, far layer

Save as `E01-ashen-village-far.png`.
```
Premium 2D pixel art for a dark biblical-fantasy side-scrolling action game. A uniform pixel grid, every pixel the same size, as if painted at 640 pixels wide and scaled up with no smoothing. Flat tone clusters, no gradients, no airbrush, no noise. No text, labels, borders, frames, watermarks, people or creatures.

The FAR parallax layer of a side-scrolling level: the sky and distant horizon above a burnt village at dusk. A deep night-violet sky banding down to dusty rose at the horizon (#0b0a16, #2a1d3a, #5a3550), a large pale amber moon (#f1d9b0) partly veiled by drifting smoke, fine ash falling, the far ridge of hills and a few charred roofs as flat silhouettes in #2a2338, a low mauve fog (#6b4a6a) along the horizon. The horizon sits in the lower third.

Extra-wide landscape, 21:9. The left and right edges continue into each other so it tiles seamlessly. Fully opaque.
```

#### E01 The Ashen Village, mid layer

Save as `E01-ashen-village-mid.png`. Attach the far layer first.
```
Premium 2D pixel art for a dark biblical-fantasy side-scrolling action game, matching the attached sky exactly in palette, pixel size and light. A uniform pixel grid, as if painted at 640 pixels wide and scaled up with no smoothing. Flat tone clusters, no gradients. No text, labels, borders, watermarks, people or creatures.

The MID parallax layer in front of the attached sky: a row of burnt timber houses, collapsed roofs, blackened beams, a stone well, a leaning cypress, a smoking chimney, as dark violet silhouettes (#1c1727, #2a2338) with a thin moonlit rim (#f1d9b0) on their right and top edges and a few dying embers. They stand along the bottom and fill about the lower half; the sky area above is empty.

Everything that is not scenery is solid flat pure magenta #FF00FF, hard edges, no magenta in the scenery. Extra-wide landscape, 21:9, seamless left to right.
```

#### E01 The Ashen Village, near layer

Save as `E01-ashen-village-near.png`. Attach the far and mid layers first.
```
Premium 2D pixel art for a dark biblical-fantasy side-scrolling action game, matching the attached layers exactly in palette, pixel size and light. A uniform pixel grid, as if painted at 640 pixels wide and scaled up with no smoothing. No text, labels, borders, watermarks, people or creatures.

The NEAR foreground parallax layer: sparse, very dark (#120f19) silhouettes of charred fence posts, a cart wheel, dry grass and a fallen beam along the bottom edge only, with wide gaps so the play area stays clear, a few embers drifting above. Most of the image is empty.

Everything that is not scenery is solid flat pure magenta #FF00FF, hard edges. Extra-wide landscape, 21:9, seamless left to right.
```

## What Gemini is not good for here

- **Long strips and big grids** (8 frames in a row, 4 × 4 boss sheets): it drifts in size and position. Keep to the
  layouts above.
- **True transparency**: always the magenta (or black for effects).
- **Whole-body poses of Elior, Tirzah or Uri**: they are rigs of parts, so only the parts sheets (section 1) are used
  in play.
