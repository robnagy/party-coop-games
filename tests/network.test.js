import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';

const ip = (address) => [{ address, family: 'IPv4', internal: false }];

test('the join address follows the wifi and leaves out mobile data', async (t) => {
  let now = { en0: ip('192.168.1.20'), pdp_ip0: ip('10.20.30.40') };
  t.mock.method(os, 'networkInterfaces', () => now);
  const network = await import('../platform/server/network.js');
  const hosts = () => network.urls.map((url) => new URL(url).hostname);
  assert.deepEqual(hosts(), ['192.168.1.20']);
  assert.equal(network.refreshUrls(), false);

  now = { en0: ip('192.168.7.5'), pdp_ip0: ip('10.20.30.40') };
  assert.equal(network.refreshUrls(), true);
  assert.deepEqual(hosts(), ['192.168.7.5']);

  now = { pdp_ip0: ip('10.20.30.40') };
  assert.equal(network.refreshUrls(), true);
  assert.deepEqual(hosts(), []);
});
