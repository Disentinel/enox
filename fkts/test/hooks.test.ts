// Hooks (r_hooks): an event from outside, proven by its hook's secret, becomes
// the node's facts, and a rule over them derives an intent for an executor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { publish } from '../src/client.ts';
import { post, start, tmpDir } from './helpers.ts';

const SECRET = 'a-secret-of-at-least-16';
const sign = (body: string, secret = SECRET) => `sha256=${crypto.createHmac('sha256', secret).update(body).digest('hex')}`;
const send = (url: string, name: string, body: string, headers: Record<string, string>) =>
  fetch(`${url}/hook/${name}`, { method: 'POST', body, headers: { 'content-type': 'application/json', ...headers } });

test('a signed hook delivery becomes the node\'s facts and a rule over them an intent; a bad signature or an unknown hook is refused', async () => {
  const dir = tmpDir('hook-n');
  const n = await start(dir, 'hub');
  try {
    fs.mkdirSync(path.join(n.node.dataDir, 'hooks'), { recursive: true });
    fs.writeFileSync(path.join(n.node.dataDir, 'hooks', 'git.json'), JSON.stringify({ secret: SECRET, keep: ['ref', 'after', 'repository.full_name', 'commits'] }));
    await publish(n.url, n.me, [{ source: 'rescan', relation: 'fkts:rule', perspective: 'rules', confidence: 1,
      target: 'intent(Sha, "scanner", "rescan", Sha) :- edge(F, E, "hook:git", "push"), edge(G, E, "hook:ref", "refs/heads/main"), edge(H, E, "hook:after", Sha).' }], () => n.clock.t);

    const body = JSON.stringify({ ref: 'refs/heads/main', after: 'abc123', repository: { full_name: 'o/r' }, commits: [{ id: 'x' }] });
    const ok = await send(n.url, 'git', body, { 'x-hub-signature-256': sign(body), 'x-github-event': 'push', 'x-github-delivery': 'd1' });
    assert.equal(ok.status, 202);
    const ask = async (q: string) => ((await post(n.url, '/ask', { query: q }, { as: n.me })).body.rows as { cells: unknown[] }[]).map((r) => r.cells);
    assert.deepEqual((await ask('edge(F, "hook:git:d1", R, T)')).map((r) => [r[1], r[2]]).sort(),
      [['hook:after', 'abc123'], ['hook:git', 'push'], ['hook:ref', 'refs/heads/main'], ['hook:repository.full_name', 'o/r']], 'kept scalars only');
    assert.deepEqual(await ask('intent(K, E, Kind, In)'), [['abc123', 'scanner', 'rescan', 'abc123']]);

    assert.equal((await send(n.url, 'git', body, { 'x-hub-signature-256': sign(body, 'another-secret-of-16'), 'x-github-delivery': 'd2' })).status, 401);
    assert.equal((await send(n.url, 'git', body, { 'x-github-delivery': 'd3' })).status, 401);
    assert.equal((await send(n.url, 'nope', body, { 'x-hub-signature-256': sign(body) })).status, 404);
    assert.equal((await send(n.url, '..%2Fkey', body, { 'x-hub-signature-256': sign(body) })).status, 404);
    assert.equal((await ask('edge(F, "hook:git:d2", R, T)')).length, 0, 'nothing of a refused delivery');
  } finally { await n.stop(); }
});
