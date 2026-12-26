# Party games

[![Tests](https://github.com/robnagy/party-coop-games/actions/workflows/tests.yml/badge.svg)](https://github.com/robnagy/party-coop-games/actions/workflows/tests.yml)

Seven games for a room full of people. A laptop or TV shows the game, and everyone plays with their own phone. Players scan a code to join, so nobody has to install an app or make an account. Everything runs on the laptop, and the games work without an internet connection.

![The lobby on a laptop, with a code to scan and a list of games, next to a phone that has joined](docs/lobby.webp)

## Start playing

You need a laptop with [Node.js](https://nodejs.org) 18.17 or newer, and phones on the same wifi.

```bash
git clone https://github.com/robnagy/party-coop-games.git
cd party-coop-games
node party-game.js
```

1. The main screen opens in your browser. If it doesn't, go to `http://localhost:3000/host`.
2. Everyone scans the code with their phone and types a name.
3. Pick a game on the laptop.

Press Ctrl+C in the terminal to stop. There are no packages to install.

## The games

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/spaceship.webp" alt="A spaceship among rocks, and a phone with one big Laser button">

**Spaceship** · 1 to 7 players, more can share jobs

Fly one ship together. Each phone controls one or more parts, such as the engine or the laser, and the jobs keep swapping. If the ship is wrecked, everyone taps to save it.
</td>
<td width="50%" valign="top">
<img src="docs/dodge-duel.webp" alt="Two runners jumping over a pit on a split screen, and a phone with Jump, Duck and Shoot buttons">

**Dodge duel** · 1 or 2 players, others take turns

Jump, duck and shoot in a split-screen race. Jump again in the air to clear the tallest obstacles, land on drones to squash them, and grab the rare hearts. The last one standing wins.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/poker.webp" alt="A poker table, and a phone showing one player's own cards">

**Poker** · 2 to 10 players

Texas hold 'em with play chips. Your cards stay secret on your phone.
</td>
<td width="50%" valign="top">
<img src="docs/write-and-vote.webp" alt="A prompt with four answers, and a phone asking for a vote">

**Write and vote** · 3 to 60 players

Everyone writes a funny answer to the same prompt, then votes for the best.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/draw-and-guess.webp" alt="A drawing of a snow globe with everyone's guesses, and the phone it is being drawn on">

**Draw and guess** · 3 to 12 players, more can guess

One person draws a secret word on their phone, and it appears on the main screen as they draw. Everyone else types guesses, and quick ones score more.
</td>
<td width="50%" valign="top">
<img src="docs/spot-the-faker.webp" alt="A topic with twelve words, and a phone that says: You are the faker!">

**Spot the faker** · 3 to 12 players, best with 4 or more

Everyone knows the secret word except one person, who has to blend in. Ask each other questions, then vote on who it is.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/feed-the-monster.webp" alt="A monster asking for three apples, and a phone with an apple and a banana">

**Feed the monster** · 1 to 6 players, more can share foods

Counting and colours for a child of about 3, with grown-ups helping.
</td>
<td width="50%" valign="top">

No phones around? **Dodge duel** also works on the laptop's keyboard: ↑ to jump, ↓ to duck and → to shoot. A second player can join with W, S and D.

Young children can join as a **little helper**. They get one big star to tap, and they can feed the monster.
</td>
</tr>
</table>

## Play on a TV

1. Connect the TV to the same wifi and open its web browser.
2. Go to the address shown under **Play on a TV** on the laptop.
3. The TV shows a number. Allow it on the laptop, and the game moves to the TV.

Keep the laptop on, because it still runs the game.

## Run the games from a phone

In the lobby, click **Admin** next to a player's name on the main screen. That player can then start, pause, skip and stop games from their phone, and remove players, under **Controls** at the top. Click **Admin** again to turn it off.

## If a phone can't join

- Check that the phone is on the same wifi as the laptop. Guest wifi often stops devices from reaching each other.
- Click **Not loading? Try another address** under the code, if it's there.
- Allow Node.js through the laptop's firewall if it asks.
- If port 3000 is busy, choose another one: `PORT=3001 node party-game.js` on Mac and Linux.

## Change the rules

Each game's settings are in `games/<id>/config.js`, such as the number of rounds, the poker chips or how many hits the ship can take. Restart the game after a change.

To fix something or add a game of your own, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[MIT](LICENSE)
