import { exec } from 'node:child_process';
import { PORT } from '../config.js';
import { registerGames } from './state.js';
import { registerActions } from './actions.js';
import { broadcast } from './broadcast.js';
import { refreshUrls, urls } from './network.js';
import { server } from './http.js';

export function startPlatform(games) {
  registerGames(games);
  registerActions();
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') console.error(`Port ${PORT} is busy. Is the game already running? If not, change PORT in platform/config.js.`);
    else console.error(err.message);
    process.exit(1);
  });
  // The laptop or iPad can move to another wifi while the game runs.
  setInterval(() => { if (refreshUrls()) broadcast(); }, 3000);
  server.listen(PORT, '0.0.0.0', () => {
    const host = `http://localhost:${PORT}/host`;
    console.log(`\nMain screen (this laptop):  ${host}`);
    console.log(`To use a TV as the screen:  ${urls[0] ? `${urls[0]}/tv` : 'no wifi address found'}`);
    console.log(`Players join at:            ${urls[0] || 'no wifi address found'}\n\nPress Ctrl+C to stop.`);
    if (process.env.NO_OPEN) return;
    const open = { darwin: `open "${host}"`, win32: `start "" "${host}"` }[process.platform] || `xdg-open "${host}"`;
    exec(open, () => {});
  });
}
