# iPad app (prototype)

The app runs the same server as `node party-game.js`, and shows the main screen. Phones on the same wifi scan the code and play in their browser.

You need a Mac with Xcode 16 or newer.

1. Run `ios/get-node.sh`. It downloads [Node for iOS](https://github.com/nodejs-mobile/nodejs-mobile) (about 51 MB) into `ios/node`.
2. Open `ios/PartyGames.xcodeproj`.
3. To use a real iPad, choose your team and a bundle identifier of your own under Signing & Capabilities.
4. Choose an iPad and press Run.

Every build copies `platform/` and `games/` into the app.
