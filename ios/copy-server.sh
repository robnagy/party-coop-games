#!/bin/sh
# Xcode runs this in every build, to put the server and the games inside the app.
set -e
cd "$(dirname "$0")/.."
to="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/server"
mkdir -p "$to"
rsync -a --delete --exclude testing package.json party-game.js platform games "$to/"
