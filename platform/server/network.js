import os from 'node:os';
import { PORT } from '../config.js';

function findUrls() {
  const found = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    if (name.startsWith('pdp_ip')) continue; // an iPad's mobile data, which phones can't reach
    for (const a of list) {
      if (a.internal || (a.family !== 'IPv4' && a.family !== 4) || a.address.startsWith('169.254.')) continue;
      let rank = a.address.startsWith('192.168.') ? 0 : a.address.startsWith('10.') ? 1 : 2;
      if (/docker|veth|virtual|vbox|vmnet|vmware|utun|tun|tailscale|wsl|vethernet|bridge|br-/i.test(name)) rank += 10;
      found.push({ rank, url: `http://${a.address}:${PORT}` });
    }
  }
  return found.sort((a, b) => a.rank - b.rank).map((x) => x.url);
}
export let urls = findUrls();
// Says whether the addresses are different from last time.
export function refreshUrls() {
  const before = urls.join();
  urls = findUrls();
  return urls.join() !== before;
}
