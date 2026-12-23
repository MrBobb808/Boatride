# The ultimates' films

Each film is five shots of nine drawings, made as an anime episode is: key drawings held for two or three frames, with the
camera, the shake, the washes of light and the foe played live over them (`src/game/ultimateFilm.ts`).

1. `drawings.py`: the drawing style, the four heroes and their model sheets, and `shot()`, which words a shot as one sheet of
   nine consecutive film frames. The model sheet goes with every request, which is what keeps a hero on model.
2. `films/<id>.py`: `DRAW`, the film's five sheets, and `FILM`, its edit: holds, camera, foe, washes, sounds, name and verse.
3. `python3 generate.py <id>-1 <id>-2 ...` asks OpenAI's image model (`gpt-image-2.6-sunburst`) for sheets, about 7.5 cents
   each. The key is a network secret of the environment and is never in a file. Sheets go to `$ULT_RAW`; each call's cost is
   kept in `spent.jsonl`, and nothing is asked for past `$ULT_LIMIT` dollars.
4. `python3 film.py <id> --preview` leaves `preview.mp4` and `sheet.png` (every third frame, numbered) in `$ULT_OUT/<id>`; the
   foe there is a stand-in. `--pack` writes `src/assets/ultimates/<id>.ult`.

`refs/<hero>-model.webp` are the model sheets; `refs/<hero>.webp` the first designs they were redrawn from.
