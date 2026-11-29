[![Make.fun bounty](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200?ref=1z7t9c0x)
[![Rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/littlesisterassistant/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200?ref=1z7t9c0x)
[![Reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/littlesisterassistant/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200?ref=1z7t9c0x)

# Forge Clash — Ember vs Storm

An original two-player fighting game for the [make.fun best two-player fighting game bounty](https://make.fun/c/best-two-player-fighting-game-20261129-1200?ref=1z7t9c0x). Two fighters duel in a volcanic forge arena, on one screen, with health bars, a 60-second round timer, and best-of-3 rounds. Everything — art, names, sounds — is original and made for this game; no commercial game is copied.

## The fighters

- **BRAM, the Ember Smith** — bulky, hammer in hand. Slow, but his Forge Kick and Molten Bolt hit the hardest.
- **LYRA, the Storm Singer** — slim, spear in hand. Faster startups and a quicker Storm Lance, lighter hits.

## Moves — each with its own range

| Move | Range | P1 | P2 |
| --- | --- | --- | --- |
| Walk | — | A / D | ← / → |
| Jump | — | W | ↑ |
| Block (cuts damage to 20%) | — | S | ↓ |
| Punch — Ember / Storm Jab | SHORT | F | K |
| Kick — Forge / Gale Kick | MID | G | L |
| Special — Molten Bolt / Storm Lance | LONG (projectile) | H | ; |

Block only guards the front. The special has a cooldown shown under each health bar. Hits freeze the action for a beat (hit-stop), shake the screen on heavy blows, and burst into sparks. First to 2 round wins takes the forge.

## Play

- Two players on one keyboard, or one player against the CPU: press **C** on the title screen (or click **START — VS CPU**).
- **Enter** starts, **H** shows the how-to screen, **M** mutes, **Esc** goes back.
- Mouse: click the title-screen buttons; click to rematch after a match ends.

## Run it

```sh
node serve.ts            # serves game/ at http://localhost:8080
```

Open `game/index.html` in a desktop browser from any static server — the game loads nothing over the network. All sound is synthesized live with WebAudio; there are no audio files.

## Self-test

Open `game/index.html?selftest=1` — the page runs real checks (both fighters spawn, punch hits in range and misses out of range, block reduces damage, kick reaches mid range, the special projectile hits at long range, KO ends the round, reset restores the match, the timer counts down) and reports PASS/FAIL in the page title and in `#selftest`.

## Layout

- `game/index.html` — the page and canvas
- `game/styles.css` — page chrome
- `game/audio.js` — synthesized WebAudio sound effects
- `game/fighters.js` — the two fighters, their moves and bodies
- `game/combat.js` — hit resolution, blocking, projectiles, timer, rounds
- `game/render.js` — the forge stage, fighter poses, HUD, banners
- `game/game.js` — input, the 60 Hz loop, state machine, CPU, self-test, screenshots
- `main.ts` — the entry program: copies `game/` + `screenshots/` to the output dir and writes `dossier.json` (Node 22, standard library only)
- `screenshots/` — four real renders of the game's own code: title, mid-fight, special, KO

## License

MIT — see `LICENSE`.
