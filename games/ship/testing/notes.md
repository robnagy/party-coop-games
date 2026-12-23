# Testing Spaceship

The play-test skill in `.claude/skills/` has the steps that apply to every game.

- To wreck the ship, send `POST /host/rescue` with `{ "flight": n }`, where `n` is `ship.flight` in the main screen's state. This skips the crash itself, so to test that too, set `HULL` to 1 in a copy of the project.
- To end a flight, send `POST /host/over`. `tests/ship.test.js` shows what to send.
