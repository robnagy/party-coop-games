#!/bin/sh
# Downloads Node for iOS (about 51 MB) into ios/node. The app can't be built without it.
set -e
cd "$(dirname "$0")"
version=v18.20.4
rm -r node 2>/dev/null || true
mkdir node
curl -fL -o node/node.zip "https://github.com/nodejs-mobile/nodejs-mobile/releases/download/$version/nodejs-mobile-$version-ios.zip"
unzip -q node/node.zip -d node
rm node/node.zip
found=$(find node -name NodeMobile.xcframework -type d | head -1)
[ -n "$found" ] || { echo "NodeMobile.xcframework is not in the download. Look in ios/node."; exit 1; }
[ "$found" = node/NodeMobile.xcframework ] || mv "$found" node/
echo "Ready. Open ios/PartyGames.xcodeproj in Xcode."
