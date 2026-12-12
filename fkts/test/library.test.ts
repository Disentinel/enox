// scripts/library.ts: a library's rules come from Git by a scan, an edit made
// on the node runs at once and derives the intent to put it into Git, and the
// intent is gone when the next scan finds the edit there (a conflict holds it).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { publish } from '../src/client.ts';
import { identityAt, post, start, tmpDir } from './helpers.ts';

const LIB = 'lib/l.rofl';
const fact = (source: string, relation: string, target: string, perspective = 'policy') => ({ source, relation, target, perspective, confidence: 1 });

test('the scan maps Git into rules, an edit on the node goes to Git by an intent and leaves when Git holds it', async () => {
  const n = await start(tmpDir('lib-n'), 'hub');
  n.clock.t = Date.now();
  const dir = tmpDir('lib-agent');
  const agent = identityAt(dir, 'lib.agent');
  const repo = tmpDir('lib-repo');
  const git = (...a: string[]) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' });
  try {
    assert.equal((await post(n.url, '/identities', agent.identityChain())).status, 200);
    await publish(n.url, n.me, [fact('lib.agent', 'fkts:trust_rules', 'rules')], () => n.clock.t);
    await publish(n.url, agent, [fact('hub', 'fkts:grant', '2099-01-01T00:00:00.000Z')], () => n.clock.t);
    fs.mkdirSync(path.join(repo, 'lib'), { recursive: true });
    fs.writeFileSync(path.join(repo, LIB), 'says(a, "old").\nloud(X) :- says(X, T), T != "".\nsays(b, "b").\n');
    git('init', '-q'); git('add', '.'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'lib');
    // A child of its own: the node answers in this process, so nothing here may block on it.
    const run = (...a: string[]) => promisify(execFile)(process.execPath, ['--experimental-strip-types', '--no-warnings', 'scripts/library.ts', ...a],
      { env: { ...process.env, FKTS_URL: n.url, FKTS_DATA: dir } });
    const ask = async (q: string) => ((await post(n.url, '/ask', { query: q }, { as: n.me })).body.rows as { cells: unknown[] }[]).map((r) => r.cells);

    // A row an earlier import left: the data is in Git now, so the scan retires it.
    await publish(n.url, agent, [fact('l_says:1', 'row:l_says#1', 'z', 'l')], () => n.clock.t);
    await run('sync', 'l', repo, LIB);
    assert.deepEqual((await ask('l_says(X, T)')).sort(), [['a', 'old'], ['b', 'b']]);
    assert.deepEqual(await ask('live(F, S, "row:l_says#1", T)'), [], 'the old row is retired');
    // A book past one page of an answer (1000 rows): a scan again finds every fact of it and changes nothing.
    await publish(n.url, agent, Array.from({ length: 1100 }, (_, i) => fact(`n${i}`, 'note', 'x', 'notes')), () => n.clock.t);
    assert.match((await run('sync', 'l', repo, LIB)).stderr, /sync: 0 new, 0 retired/);
    assert.deepEqual((await ask('l_loud(X)')).sort(), [['a'], ['b']]);

    await run('edit', 'l', repo, LIB, '--drop', 'says(a, "old").', '--add', 'says(a, "new").');
    await run('edit', 'l', repo, LIB, '--drop', 'says(b, "b").', '--add', 'says(b, "bb").');
    await run('sync', 'l', repo, LIB);
    assert.deepEqual((await ask('l_says(X, T)')).sort(), [['a', 'new'], ['b', 'bb']], 'the edits run at once, the clauses they replace do not');
    assert.deepEqual((await ask('intent(K, E, Kind, In)')).map((r) => r[2]).sort(), ['add_to_git', 'add_to_git', 'drop_from_git', 'drop_from_git']);

    await run('to-git', 'l', repo);
    assert.equal(fs.readFileSync(path.join(repo, LIB), 'utf8'), 'says(a, "new").\nloud(X) :- says(X, T), T != "".\nsays(b, "bb").\n', 'each in its place');
    await run('sync', 'l', repo, LIB);
    assert.deepEqual(await ask('intent(K, E, Kind, In)'), [], 'Git holds it: no intent');
    assert.deepEqual((await ask('l_says(X, T)')).sort(), [['a', 'new'], ['b', 'bb']]);

    // Git changes the clause an edit replaces: the edit is a conflict, and no intent writes it.
    await run('edit', 'l', repo, LIB, '--drop', 'says(a, "new").', '--add', 'says(a, "mine").');
    fs.writeFileSync(path.join(repo, LIB), 'says(a, "theirs").\nloud(X) :- says(X, T), T != "".\nsays(b, "bb").\n');
    await run('sync', 'l', repo, LIB);
    assert.equal((await ask('l_conflict(K)')).length, 1);
    assert.deepEqual(await ask('intent(K, E, Kind, In)'), []);
  } finally { await n.stop(); }
});
