# LETTERFALL — Catch the rain. Spell the storm.

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Bozet404/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Bozet404/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

Letters rain down in five columns. Catch them before they splash, spell
real words, and chain combos while the storm gets faster. A word game for
people who like typing fast and thinking faster.

## How to play

- **Catch:** type a letter on your keyboard, or click a falling tile. The
  lowest matching tile is caught first — the urgent one.
- **Spell:** press Enter or the Spell button. Words need at least 3
  letters and must be real words from the built-in list.
- **Score:** letter values × word length × combo multiplier. Longer words
  and rarer letters pay more.
- **Combo:** every valid word in a row raises the multiplier (up to x2).
  A bad word or a splash resets it.
- **Hearts:** a letter that reaches the bottom splashes and costs 1
  heart. Lose all 3 and the game ends.
- **Levels:** every 5 words the rain falls 12% faster and spawns sooner.
- **The twist:** gold ★ tiles double the word they land in. Blue ❄ tiles
  freeze the rain for 5 seconds.
- **Controls:** letters to catch · Enter to spell · Backspace to release
  a letter · Esc to clear the tray · P to pause.

## Play it

Open `game/index.html` in a desktop browser. No build step, no network,
no install — plain HTML, CSS and JavaScript modules, plus a tiny WebAudio
synth for sound effects (mutable, no audio files).

## Files

| File | Job |
| --- | --- |
| `game/index.html` | Page structure, screens, HUD, tray |
| `game/styles.css` | The stormy-sky look |
| `game/game.mjs` | Screens, loop, input, HUD, tray, popups |
| `game/rain.mjs` | Falling-letter engine (spawn, fall, catch, splash) |
| `game/scoring.mjs` | Word checks, points, combos, levels |
| `game/words.mjs` | Word list (~2,400 words), letter values and fall odds |
| `game/sound.mjs` | WebAudio blips |
| `main.ts` | Hand-in: copies `game/` + `screenshots/` to the output dir and writes `dossier.json` |
| `vendor/makefun-game.ts` | make.fun dossier library, copied unchanged from the starter kit |

## License

MIT — see `LICENSE`.
