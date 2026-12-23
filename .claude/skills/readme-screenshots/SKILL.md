---
name: readme-screenshots
description: Retake the README pictures in docs/. Use when a game's main screen or phone looks different from its picture, when a game is added, or when asked for screenshots of the games.
---

# README pictures

Each picture in `docs/` shows a main screen with a phone in front, both from a real game. `take.mjs` plays the games with scripted phones and makes them:

```bash
node .claude/skills/readme-screenshots/take.mjs poker
```

Leave the names out to take them all, which takes about 40 seconds. The names are the file names in `docs/`.

It takes the pictures from the last commit. Add `--from working` to include changes that aren't committed.

## Steps

1. Take the pictures. The script prints the folder they are in. It never writes to `docs/`.
2. Look at every picture before you use it. Check for cut-off text, pop-ups, and anything half drawn.
3. Live games come out as several numbered pictures, because they are different every time. Choose one where the players are in clear view and something is happening.
4. Copy the ones you want over the files in `docs/`, without the number.
5. If what a picture shows has changed, update its `alt` text in `README.md`.

Only replace the pictures of games that changed. If `git status` shows changes to a picture that you didn't make, ask before you replace it.

## Rules for the pictures

- They are public. The script shows a made-up address and made-up names, so never use a picture of a real game with a real address in it.
- A picture has to match the code it is committed with. If you used `--from working`, commit the game's changes first or together with it.

## The browser

The script uses `chrome-headless-shell`, which it finds in the Puppeteer or Playwright cache. Set `HEADLESS_SHELL` to use another copy. If there is none, ask the user before you download one.

Don't use the normal Chrome app instead. On a managed computer it can ask to become the default browser every time it starts, and add its extensions' pop-ups to the pictures.

## Adding a game

Add `games/<id>/testing/picture.mjs`, which exports the picture's `name`, a `background` colour and `play`. `play` gets the helpers from `take.mjs`, plays up to a good moment and returns `[await p.both()]`. `games/prompts/testing/picture.mjs` is a short example. Wait for a state with `until`, not for a fixed time, so a slower animation doesn't spoil the picture. Then add the picture to the table in `README.md`.

If the script says that a file "no longer contains" something, the line it changes in its copy of the project was edited. Update that line in the game's `changes`, or in `take.mjs` for the address.
