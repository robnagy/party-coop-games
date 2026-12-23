---
name: play-test
description: Play the games in a real browser to check a change or reproduce a bug. Use after changing anything in a browser folder, or when someone reports that a button, screen or game doesn't work or freezes.
---

# Playing the games to test them

`npm test` checks the rules and the server with scripted phones. It never opens the pages, so check changes to buttons, drawing or styles in a browser as well.

## Start a separate copy

The user may be playing on port 3000. Leave that server alone, and stop only what you started.

```bash
PORT=3190 NO_OPEN=1 node party-game.js
```

- Open the main screen at `http://localhost:3190/host`.
- Open the phone at `http://127.0.0.1:3190/`. The different address keeps its saved player apart from other pages.
- To fill the other seats, use `startServer` and `join` from `tests/play.js`.
- To see the phone of a player who joined with `join`, open the phone page, set `party-id` in its `localStorage` to that player's `id`, and reload.
- If you kill a script that used `startServer`, its `node party-game.js` keeps running. Stop that process as well, by its id.

## Things that look like bugs but aren't

- **The game pauses or stands still.** A live game pauses when its page is hidden, and browsers stop drawing hidden pages. In a hidden browser pane, run this on the main screen before you start the game:
  `window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 16)`
- **A game button ignores `click()`.** The big buttons on the phone listen for `pointerdown` and `pointerup`.
- **A held button lets go.** Phones repeat what they hold, and the server lets go after 0.9 seconds of silence.
- **"Again" does nothing.** It is locked for about 3 seconds after a game ends.
- **Poker chips or cards hang in mid-air.** A hidden browser pane draws only a few frames a second. Replacing `requestAnimationFrame` doesn't help, because the browser runs these movements itself. Wait a few seconds and check that `#flying` on the main screen is empty. During the opening, the dealt cards stay there until the first hand starts.

## Reach a moment quickly

- To wreck the ship, send `POST /host/rescue` with `{ "flight": n }`, where `n` is `ship.flight` in the main screen's state. This skips the crash itself, so to test that too, set `HULL` to 1 in a copy of the project.
- To end a flight or a race, send `POST /host/over` or `POST /host/raceover`. `tests/ship.test.js` and `tests/run.test.js` show what to send.
- To skip the poker opening, which takes 5.5 seconds, send `POST /host/pokernext` with `{ "stage": "start" }`.

Change settings only in a copy, never in the user's files.

## Cases that are easy to miss

- **A full game on a small laptop.** Try the most players at 1280×720. The sidebar grows with every name, so it can make the page scroll as well.
- **Opening the main screen in the middle of a game**, for example by reloading it. Moves from before that shouldn't play again.

## Reproducing a report

1. Try it on fresh pages first.
2. If it works there, try a page that was open before the server restarted. Pages reload by themselves when the code changes, but pages from before `platform/browser/version.js` existed do not.
3. Check the page for JavaScript errors. An error while drawing leaves the old screen up, which looks like a freeze.

## Before you say it works

- Say what you saw happen, not only that there were no errors. If the moment you were waiting for never came, the check proved nothing: run it again.
- Add a test to `tests/` if scripted phones can catch the bug. Break the fix once and make sure the test fails.
- Stop your server and close your pages.
- Say what you didn't check, such as sound, a real phone or a real TV.
