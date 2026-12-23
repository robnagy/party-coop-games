# Testing Poker

The play-test skill in `.claude/skills/` has the steps that apply to every game.

- To skip the opening, which takes 5.5 seconds, send `POST /host/pokernext` with `{ "stage": "start" }`.
- **Chips or cards seem to hang in mid-air.** A hidden browser pane draws only a few frames a second. Replacing `requestAnimationFrame` doesn't help, because the browser runs these movements itself. Wait a few seconds and check that `#flying` on the main screen is empty. During the opening, the dealt cards stay there until the first hand starts.
