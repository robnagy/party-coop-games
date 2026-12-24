// Party games for phones on the same wifi. This is the list of games; each one lives in its own folder under games/.
// Run it with:  node party-game.js
// No installs needed beyond Node.js 18 or newer. Stop it with Ctrl+C.
// Things you can change are in platform/config.js and in each game's config.js.
import { startPlatform } from './platform/server/index.js';
import ship from './games/ship/server/index.js';
import run from './games/run/server/index.js';
import poker from './games/poker/server/index.js';
import prompts from './games/prompts/server/index.js';
import sketch from './games/sketch/server/index.js';
import faker from './games/faker/server/index.js';
import monster from './games/monster/server/index.js';

// The lobby lists the games in this order.
startPlatform([ship, run, poker, prompts, sketch, faker, monster]);
