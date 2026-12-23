# Party games

[![Tests](https://github.com/robnagy/party-coop-games/actions/workflows/tests.yml/badge.svg)](https://github.com/robnagy/party-coop-games/actions/workflows/tests.yml)

Party games for phones on the same wifi. Run `node party-game.js`; there is nothing to install beyond Node.js 18.17.

## Where things are

- `party-game.js` lists the games.
- `platform/` is everything the games share: players, phones, pausing, the TV, the lobby and the web server.
- `games/<id>/` is one game. Its settings are in `config.js`.
- `tests/` starts the real server and plays each game with scripted phones. Run them with `npm test`; GitHub runs them on every push to `main` and on pull requests.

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

`games/prompts` is the simplest example. `games/run` shows a live game.
