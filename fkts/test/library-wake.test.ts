// scripts/library.ts: what landed on the branch is a fact of the scan, and a
// rule over the node's facts wakes an agent: the wake executor POSTs the
// texts waiting to a Claude Code routine and answers each intent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';
import { publish } from '../src/client.ts';
import { identityAt, post, start, tmpDir } from './helpers.ts';

const fact = (source: string, relation: string, target: string, perspective = 'policy') => ({ source, relation, target, perspective, confidence: 1 });

test('a landed pull request is a fact of the scan, and a rule over it wakes the routine once', async () => {
  const n = await start(tmpDir('wake-n'), 'hub');
  n.clock.t = Date.now();
  const dir = tmpDir('wake-agent');
  const agent = identityAt(dir, 'wake.agent');
  const repo = tmpDir('wake-repo');
  const git = (...a: string[]) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' });
  const got: { auth: string; text: string }[] = [];
  const routine = http.createServer((req, res) => {
    let b = ''; req.on('data', (c) => { b += c; });
    req.on('end', () => { got.push({ auth: String(req.headers.authorization), text: JSON.parse(b).text }); res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ type: 'routine_fire', claude_code_session_id: 'session_x' })); });
  });
  await new Promise<void>((r) => routine.listen(0, '127.0.0.1', r));
  const to = `http://127.0.0.1:${(routine.address() as { port: number }).port}/fire`;
  const token = path.join(dir, 'wake.token');
  fs.writeFileSync(token, 'sk-test\n');
  const env = { ...process.env, FKTS_URL: n.url, FKTS_DATA: dir };
  const child = (...a: string[]) => promisify(execFile)(process.execPath, ['--experimental-strip-types', '--no-warnings', 'scripts/library.ts', ...a], { env });
  let waker: ReturnType<typeof spawn> | undefined;
  try {
    assert.equal((await post(n.url, '/identities', agent.identityChain())).status, 200);
    await publish(n.url, n.me, [fact('wake.agent', 'fkts:trust_rules', 'rules')], () => n.clock.t);
    await publish(n.url, agent, [fact('hub', 'fkts:grant', '2099-01-01T00:00:00.000Z')], () => n.clock.t);
    fs.mkdirSync(path.join(repo, 'lib'));
    fs.writeFileSync(path.join(repo, 'lib/w.rofl'), 'aims(b1, pr_7).\nfinished(B) :- aims(B, P), landed(P, D).\nlanded(none, 0).\n');
    git('init', '-q'); git('add', '.'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'the library (#7)');
    await child('sync', 'w', repo, 'lib/w.rofl');
    const ask = async (q: string) => ((await post(n.url, '/ask', { query: q }, { as: n.me })).body.rows as { cells: unknown[] }[]).map((r) => r.cells);
    assert.equal((await ask('w_landed(P, D)')).filter((r) => r[0] === 'pr_7').length, 1);
    assert.deepEqual(await ask('w_finished(B)'), [['b1']]);

    // A finished bet wakes the agent, by a rule of the agent's own book.
    await publish(n.url, agent, [fact('wake-on-finish', 'fkts:rule', 'intent(B, "wake.agent", "wake", B) :- w_finished(B).', 'rules')], () => n.clock.t);
    waker = spawn(process.execPath, ['--experimental-strip-types', '--no-warnings', 'scripts/library.ts', 'wake', 'w', '--to', to, '--token', token], { env, stdio: 'ignore' });
    for (let i = 0; i < 100 && !got.length; i++) await new Promise((r) => setTimeout(r, 100));
    assert.equal(got.length, 1);
    assert.equal(got[0]!.auth, 'Bearer sk-test');
    assert.match(got[0]!.text, /- b1/);
    for (let i = 0; i < 50 && !(await ask('edge(F, "b1", "fkts:result", V)')).length; i++) await new Promise((r) => setTimeout(r, 100));
    assert.deepEqual((await ask('edge(F, "b1", "fkts:result", V)')).map((r) => r[1]), ['session_x'], 'answered by the session woken');
  } finally { waker?.kill(); routine.close(); await n.stop(); }
});

test('an executor of its own, with no fact yet, wakes on what the library says wake of', async () => {
  const n = await start(tmpDir('wake-f'), 'hub');
  n.clock.t = Date.now();
  const dir = tmpDir('wake-fresh');
  const fresh = identityAt(dir, 'wake.fresh');
  const got: string[] = [];
  const routine = http.createServer((req, res) => {
    let b = ''; req.on('data', (c) => { b += c; });
    req.on('end', () => { got.push(JSON.parse(b).text); res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ claude_code_session_id: 'session_y' })); });
  });
  await new Promise<void>((r) => routine.listen(0, '127.0.0.1', r));
  const to = `http://127.0.0.1:${(routine.address() as { port: number }).port}/fire`;
  const token = path.join(dir, 'wake.token');
  fs.writeFileSync(token, 'sk-test\n');
  let waker: ReturnType<typeof spawn> | undefined;
  let err = '';
  try {
    assert.equal((await post(n.url, '/identities', fresh.identityChain())).status, 200);
    // the live layout: the library's agent syncs it from Git and names the executor of its wake(X); the executor reads
    // the agent's intents by the agent's grant (a rule of another identity sees the agent's facts, not what it derives)
    const agentDir = tmpDir('wake-bets');
    const bets = identityAt(agentDir, 'bets.agent');
    assert.equal((await post(n.url, '/identities', bets.identityChain())).status, 200);
    await publish(n.url, n.me, [fact('bets.agent', 'fkts:trust_rules', 'rules')], () => n.clock.t);
    await publish(n.url, bets, [fact('wake.fresh', 'fkts:grant', '2099-01-01T00:00:00.000Z')], () => n.clock.t);
    const repo = tmpDir('wake-frepo');
    fs.writeFileSync(path.join(repo, 'w.rofl'), 'runs(pr_8, b2).\nfinished(B) :- runs(P, B), landed(P, _).\nwake(B) :- finished(B).\nlanded(none, 0).\n');
    const git = (...a: string[]) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' });
    git('init', '-q'); git('add', '.'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'the bet lands (#8)');
    await promisify(execFile)(process.execPath, ['--experimental-strip-types', '--no-warnings', 'scripts/library.ts', 'sync', 'w', repo, 'w.rofl', '--wake', 'wake.fresh'],
      { env: { ...process.env, FKTS_URL: n.url, FKTS_DATA: agentDir } });
    waker = spawn(process.execPath, ['--experimental-strip-types', '--no-warnings', 'scripts/library.ts', 'wake', 'w', '--to', to, '--token', token],
      { env: { ...process.env, FKTS_URL: n.url, FKTS_DATA: dir }, stdio: ['ignore', 'ignore', 'pipe'] });
    waker.stderr!.on('data', (c) => { err += c; });
    for (let i = 0; i < 100 && !got.length && waker.exitCode === null; i++) await new Promise((r) => setTimeout(r, 100));
    assert.equal(waker.exitCode, null, `the executor exited: ${err}`);
    assert.equal(got.length, 1);
    assert.match(got[0]!, /- b2/);
  } finally { waker?.kill(); routine.close(); await n.stop(); }
});
