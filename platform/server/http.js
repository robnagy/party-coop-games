import http from 'node:http';
import { PORT } from '../config.js';
import { connectPhone, hasHostAction, hasPhoneAction, hostAction, phoneAction } from './actions.js';
import { checkAsk, isActive, openScreen, screenOf, tvActions } from './screens.js';
import { VERSION, page, script, tvPage } from './pages.js';
import { urls } from './network.js';
import qrcode from './qr.js';

function readJson(req) {
  return new Promise((resolve, reject) => {
    if (!/^application\/json/.test(req.headers['content-type'] || '')) return reject(new Error('Expected JSON'));
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 5000) { reject(new Error('Too large')); req.destroy(); }
    });
    req.on('end', () => {
      try { resolve(JSON.parse(body) || {}); } catch (err) { reject(err); }
    });
    req.on('error', reject);
  });
}
function reply(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store' });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
}
function openStream(res) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
  res.write(`retry: 1000\nevent: version\ndata: ${VERSION}\n\n`);
  const beat = setInterval(() => res.write(': still here\n\n'), 10000);
  res.on('close', () => clearInterval(beat));
}
function qrSvg(target) {
  const qr = qrcode(0, 'M');
  qr.addData(target);
  qr.make();
  return qr.createSvgTag({ cellSize: 8, margin: 32, scalable: true });
}

function get(req, res, url) {
  const path = url.pathname, role = screenOf(req);
  if (path === '/') return reply(res, 200, page('phone'), 'text/html');
  if (path === '/events') { openStream(res); return connectPhone(res, url.searchParams.get('id')); }
  if (path === '/tv') {
    if (role) { res.writeHead(302, { Location: '/host', 'Cache-Control': 'no-store' }); return res.end(); }
    return reply(res, 200, tvPage(), 'text/html');
  }
  if (path === '/tv/check') {
    const { answer, cookie } = checkAsk(url.searchParams.get('id'));
    if (cookie) res.setHeader('Set-Cookie', cookie);
    return reply(res, 200, { answer });
  }
  if (path.startsWith('/host') && !role) return reply(res, 403, 'The main screen only opens on the laptop, or on a TV that opened /tv.', 'text/plain');
  if (path === '/host') return reply(res, 200, page('host').replace('data-screen=""', `data-screen="${role}"`), 'text/html');
  if (path === '/host/events') { openStream(res); return openScreen(res, role); }
  if (path === '/host/qr') return reply(res, 200, qrSvg(urls[Number(url.searchParams.get('n'))] || urls[0] || `http://localhost:${PORT}`), 'image/svg+xml');
  const code = script(path);
  return code ? reply(res, 200, code, 'text/javascript') : notFound(res);
}
async function post(req, res, url) {
  const [, area, name] = url.pathname.match(/^\/(api|host|tv)\/([a-z]+)$/) || [];
  const role = screenOf(req);
  if (area === 'api' && hasPhoneAction(name)) return reply(res, 200, phoneAction(name, await readJson(req)));
  if (area === 'tv' && Object.hasOwn(tvActions, name)) { await readJson(req); return reply(res, 200, tvActions[name]()); }
  if (area === 'host' && role && hasHostAction(name)) { const body = await readJson(req); return reply(res, 200, hostAction(name, body, role, isActive(role))); }
  notFound(res);
}
const notFound = (res) => reply(res, 404, 'Not found', 'text/plain');

export const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET') get(req, res, url);
    else if (req.method === 'POST') await post(req, res, url);
    else notFound(res);
  } catch (err) {
    if (!res.headersSent) reply(res, 400, { error: 'Something went wrong. Try again.' });
  }
});
