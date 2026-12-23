# Working on the games

There is no build step: change a file, restart `node party-game.js`, and open pages reload by themselves.

Run the tests with `npm test`. They take about 15 seconds.

`.claude/skills/` has instructions for testing the games in a browser and for retaking the README pictures. Claude Code finds them by itself, and they are just as useful to read.

## Where things are

- `party-game.js` lists the games.
- `platform/` is everything the games share: players, phones, pausing, the TV, the lobby and the web server.
- `games/<id>/` is one game. Its settings are in `config.js`.
- `tests/` starts the real server and plays each game with scripted phones. GitHub runs them on every push to `main` and on pull requests.

Files in a `server` folder stay on the laptop. Everything else can also be loaded by the browser.

## Adding a game

Make `games/<id>/` (lowercase letters only) with these files, then add the server module to `party-game.js`.

| File | What it does |
| --- | --- |
| `game.js` | The `id`, the `phases` and the `menu` entries for the lobby |
| `server/index.js` | The rules, and what each screen may see |
| `browser/host.js` | The game's part of the main screen |
| `browser/phone.js` | The game's part of the phone |
| `browser/host.html`, `host.css`, `phone.css`, `shared.css` | Optional markup and styles |
| `testing/picture.mjs` | How to reach a good moment for the README picture |
| `testing/notes.md` | Optional tips for testing this game in a browser |

Each phase can have these flags:

- `pausable`: the game can be paused.
- `live`: the action is worked out on the main screen. It uses the shared canvas, and it can't move to another screen.
- `over`: the game has ended, so another one can start.
- `stoppable`: the main screen may go straight back to the lobby.

### Server module

It exports `{ ...game, start(which), hostView(), phoneView(player) }`. The two views arrive in the browser as `state[id]`. Whatever `newPlayer()` returns is kept as `player[id]`.

Optional: `stop`, `again`, `newPlayer`, `hostPlayer`, `onLeave`, `onRename`, `onPause`, `onHold`, `onStar`, `phoneActions`, `hostActions`, `blockedByPause`.

`platform/server/api.js` lists what a game may use from the platform.

### Browser modules

`host.js` exports `{ ...game, title(state), status(state, timeLeft) }`.
Optional: `bodyClass`, `cards`, `nextButton`, `secondButton`, `stopButton`, `endButton`, `people`, `rank`, `personTags`, `update`, `message`, `frame`, `beat`, `pausedNow`, `goAway`.

`phone.js` exports `{ ...game, draw(state) }`.
Optional: `key` (redraw only when this changes), `header`, `bodyClass`, `mainClass`, `drawAll`.

`games/prompts` is the simplest example. `games/run` shows a live game, and `games/sketch` shows a game with a picture of its own on both screens.
