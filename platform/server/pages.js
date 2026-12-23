// Puts the pages together: the platform's own page, plus each game's styles, markup and script.
import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { games } from './state.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = (file) => fs.readFileSync(ROOT + file, 'utf8');
const readIfThere = (file) => (fs.existsSync(ROOT + file) ? read(file) : '');

// Changes whenever any file of the platform or a game does.
export const VERSION = ['platform', 'games'].flatMap((dir) => fs.readdirSync(ROOT + dir, { recursive: true }).sort().map((file) => `${dir}/${file}`))
  .filter((file) => /\.(js|css|html)$/.test(file))
  .reduce((hash, file) => hash.update(file).update(read(file)), crypto.createHash('sha256')).digest('hex').slice(0, 12);

// A yellow star on dark blue.
const ICON = `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#17233c"/><path d="M50 14 60.5 38.5 87 41 67 58.5 73 84.5 50 70.5 27 84.5 33 58.5 13 41 39.5 38.5Z" fill="#ffc23d" stroke="#ffc23d" stroke-width="5" stroke-linejoin="round"/></svg>')}">`;

// kind is "host" or "phone". Of a game's files only <kind>.js has to exist.
export function page(kind) {
  const own = (file) => games.map((g) => readIfThere(`games/${g.id}/browser/${file}`));
  const parts = {
    icon: ICON,
    styles: [read('platform/browser/base.css'), read(`platform/browser/${kind}.css`), ...games.flatMap((g, i) => [own('shared.css')[i], own(`${kind}.css`)[i]])].join(''),
    games: own(`${kind}.html`).join(''),
    script: [`import { start } from '/platform/browser/${kind}.js';`, ...games.map((g) => `import ${g.id} from '/games/${g.id}/browser/${kind}.js';`),
      `start([${games.map((g) => g.id).join(', ')}]);`].join('\n'),
  };
  return read(`platform/browser/${kind}.html`).replace(/<!--(icon|styles|games|script)-->/g, (_, name) => parts[name]);
}
export const tvPage = () => read('platform/browser/tv.html').replace('<!--icon-->', ICON).replace('<!--styles-->', () => read('platform/browser/base.css'));
// Files in a server folder never leave the laptop.
export function script(path) {
  return /^\/(platform|games\/[a-z]+)\/(browser\/)?[a-z]+\.js$/.test(path) ? readIfThere(path.slice(1)) : '';
}
