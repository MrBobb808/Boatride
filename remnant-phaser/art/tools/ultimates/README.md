# The ultimates' films

Eight five-second films, one for each ultimate (POLISH_PLAN §23), acted in Blender and inked, painted and packed in Python.

    python3 make.py sun 1 --sheet 8        # play, ink and paint every drawn frame; a contact sheet; preview.mp4
    python3 make.py sun 40,60 --paint      # paint two frames again from the layers already rendered
    python3 pack.py sun                    # write src/assets/ultimates/sun.ult, which the game plays

Always give the second argument: which frames (1 all, 4 every fourth, or a list). `ULT_OUT` moves the working folder.

| File | What it does |
|---|---|
| `human.py` | the CC0 base mesh made poseable: a pose is a few angles and where the hands and feet are |
| `cloth.py` | capes, scarves, sashes and braids that follow through |
| `heroes.py`, `stage.py` | the four heroes' faces, hair and dress; camera, lights and the passes that are rendered |
| `play.py` | runs in Blender: plays `moves/<move>.py` and writes its passes |
| `ink.py` | passes to a cel drawing: two hard tones, outline by depth and normal, rim light |
| `fx.py`, `team.py` | the page: skies, rays, slashes, fire, lightning, clouds, halftone, impact frames; the horses |
| `moves/<move>.py` | the acting: poses by frame. Blender's own Python runs it, so it must not import `fx` |
| `moves/<move>_paint.py` | the page by frame; which frames are drawn (`DRAW`), the sounds (`CUES`, names from `audio/audio.ts`), where the foe stands (`foe(f)`), the name and the verse (KJV, word for word) |
| `pack.py` | the frames as WebP in one file, with the flashes found and the title's place |

**Needs** Blender 4.5 LTS (`../model3d/setup-blender.sh`), `pip install numpy scipy opencv-python-headless OpenEXR skia-python
Pillow`, and Blender's Human Base Meshes bundle 1.4.1 (CC0), unpacked at `~/tools/hbm/`:
https://download.blender.org/demo/asset-bundles/human-base-meshes/human-base-meshes-bundle-v1.4.1.zip. Neither is in the
repository. Four processor cores and no GPU take three to six minutes a film.

## Ordinary blows and cut-ins

    python3 blows.py ink-blows.webp            # src/assets/ink-blows.webp: strokes and marks, ink then light, 192 px cells
    python3 cutins.py <films' out folder> ink-cutins.webp   # src/assets/ink-cutins.webp: the four heroes' eyes, from their films
