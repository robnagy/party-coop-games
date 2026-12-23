// Puts the pages together: the platform's own page, plus each game's styles, markup and script.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { games } from './state.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = (file) => fs.readFileSync(ROOT + file, 'utf8');
const readIfThere = (file) => (fs.existsSync(ROOT + file) ? read(file) : '');

// kind is "host" or "phone". Of a game's files only <kind>.js has to exist.
export function page(kind) {
  const own = (file) => games.map((g) => readIfThere(`games/${g.id}/browser/${file}`));
  const parts = {
    styles: [read('platform/browser/base.css'), read(`platform/browser/${kind}.css`), ...games.flatMap((g, i) => [own('shared.css')[i], own(`${kind}.css`)[i]])].join(''),
    games: own(`${kind}.html`).join(''),
    script: [`import { start } from '/platform/browser/${kind}.js';`, ...games.map((g) => `import ${g.id} from '/games/${g.id}/browser/${kind}.js';`),
      `start([${games.map((g) => g.id).join(', ')}]);`].join('\n'),
  };
  return read(`platform/browser/${kind}.html`).replace(/<!--(styles|games|script)-->/g, (_, name) => parts[name]);
}
export const tvPage = () => read('platform/browser/tv.html').replace('<!--styles-->', () => read('platform/browser/base.css'));
// Files in a server folder never leave the laptop.
export function script(path) {
  return /^\/(platform|games\/[a-z]+)\/(browser\/)?[a-z]+\.js$/.test(path) ? readIfThere(path.slice(1)) : '';
}
