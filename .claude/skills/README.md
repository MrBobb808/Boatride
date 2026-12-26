# Agent skills (vendored)

Ten of the eleven skills here come from [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills),
copied unchanged from commit `19d93f97c9c1ea0f8b306e77aa81e0d3e352d3e9` (28 October 2026) under the Apache License 2.0
(`LICENSE-awesome-gamedev-agent-skills`, `NOTICE-awesome-gamedev-agent-skills`). The same copy lives in
`.claude/skills/` (Claude Code) and `.agents/skills/` (Codex and the other assistants that read the shared path).

Why these ten, and what the game was checked against them for: `remnant-phaser/POLISH_PLAN.md` §19.
`roblox-simulator-economy` is used for its idle-economy formulas and pacing targets (the Watch), not for Roblox.

The eleventh, `gamedev`, comes from [Serion89/gamedev](https://github.com/Serion89/gamedev), copied unchanged from commit
`60c0b9d7f56a768cfe27dc048fb2b65bcbc8519d` (25 December 2026) under the MIT License (`LICENSE-serion89-gamedev`): a working
loop (picture the real game, name the fault, change the least that mends it, measure from the same camera). It is written
mostly for 3D; what applies here is its 2D, animation, sound, design and speed chapters. Its `scripts/` are for Godot and
Unity and for comparing pictures; the game's own camera tour is `remnant-phaser/scripts/shots.mjs`. What it was used for:
`remnant-phaser/POLISH_PLAN.md` §27.

To update: copy the same folders from a newer commit into both places, note the commit here, and re-read §19 for
anything the new version changes. Never edit the copies in place; put this game's own rules in AGENTS.md.
