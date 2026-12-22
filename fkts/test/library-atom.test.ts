// A library reads words written on the node as strings into its own vocabulary: atom_of is the engine's, and the
// scan does not rename it into the library's prefix. The shape is @ux's talk kept as a volume (rofl,
// domains/cs/hci/ux/node.rofl): a turn is edges written by an identity the library's own may read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { publish } from '../src/client.ts';
import { identityAt, post, start, tmpDir } from './helpers.ts';

const LIB = 'lib/t.rofl';
const fact = (source: string, relation: string, target: string, perspective: string) => ({ source, relation, target, perspective, confidence: 1 });

test('a word written as a string is read into the library\'s atoms, from a book the library may read', async () => {
  const n = await start(tmpDir('atom-n'), 'hub');
  n.clock.t = Date.now();
  const dir = tmpDir('atom-agent');
  const agent = identityAt(dir, 'talk.agent');
  const repo = tmpDir('atom-repo');
  const git = (...a: string[]) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' });
  try {
    assert.equal((await post(n.url, '/identities', agent.identityChain())).status, 200);
    await publish(n.url, n.me, [fact('talk.agent', 'fkts:trust_rules', 'rules', 'policy'), fact('talk.agent', 'fkts:grant', '2099-01-01T00:00:00.000Z', 'policy')], () => n.clock.t);
    fs.mkdirSync(path.join(repo, 'lib'), { recursive: true });
    fs.writeFileSync(path.join(repo, LIB), [
      'state(shaken, "does not fit").', 'moves(shaken, contrast).',
      'said(K, W) :- edge[B](F, K, "t:state", W), asserted[B](F, P, C, S), C > 0.',
      'turn(K, S) :- said(K, W), S is atom_of(W), state(S, _).',
      'step(K, O) :- turn(K, S), moves(S, O).',
      'unread(K, W) :- said(K, W), S is atom_of(W), not state(S, _).', ''].join('\n'));
    git('init', '-q'); git('add', '.'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'lib');
    const run = (...a: string[]) => promisify(execFile)(process.execPath, ['--experimental-strip-types', '--no-warnings', 'scripts/library.ts', ...a],
      { env: { ...process.env, FKTS_URL: n.url, FKTS_DATA: dir } });
    const ask = async (q: string) => ((await post(n.url, '/ask', { query: q }, { as: n.me })).body.rows as { cells: unknown[] }[]).map((r) => r.cells);
    await run('sync', 't', repo, LIB);
    await publish(n.url, n.me, [fact('talk#1', 't:state', 'shaken', 'talk'), fact('talk#2', 't:state', 'bogus', 'talk')], () => n.clock.t);
    assert.deepEqual(await ask('t_step(K, O)'), [['talk#1', 'contrast']]);
    assert.deepEqual(await ask('t_unread(K, W)'), [['talk#2', 'bogus']]);
  } finally { await n.stop(); }
});
