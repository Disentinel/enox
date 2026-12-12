// scripts/library.ts --github: which open pull requests wait for the owner's
// decision is a fact of the scan (PREFIX_awaits), asked of GitHub without the
// node; a pull request that stops waiting is retired, GitHub not answering
// keeps what the node holds, and a quiet poll of `watch` publishes nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';
import { publish } from '../src/client.ts';
import { get, identityAt, post, start, tmpDir } from './helpers.ts';

const fact = (source: string, relation: string, target: string, perspective = 'policy') => ({ source, relation, target, perspective, confidence: 1 });
const OK = { status: 'completed', conclusion: 'success', completed_at: '2026-12-10T10:00:00Z' };

type Pr = { number: number; draft?: boolean; labels?: string[]; sha: string; mergeable?: boolean | null; checks?: { status: string; conclusion: string | null; completed_at: string | null }[];
  status?: { state: string; statuses: { updated_at: string }[] }; committed?: string };

/** A GitHub of one repository, o/r: its open pull requests, as the REST API answers them. */
async function github() {
  const s = { pulls: [] as Pr[], limited: false, calls: [] as string[] };
  const server = http.createServer((req, res) => {
    const u = new URL(req.url!, 'http://x');
    s.calls.push(u.pathname);
    const send = (code: number, body: unknown, h: Record<string, string> = {}) => res.writeHead(code, { 'content-type': 'application/json', ...h }).end(JSON.stringify(body));
    if (s.limited) return send(403, { message: 'API rate limit exceeded' }, { 'x-ratelimit-remaining': '0' });
    const pr = (p: Pr) => ({ number: p.number, state: 'open', draft: !!p.draft, labels: (p.labels ?? []).map((name) => ({ name })), head: { sha: p.sha }, mergeable: p.mergeable === undefined ? true : p.mergeable });
    let m: RegExpExecArray | null;
    if (u.pathname === '/repos/o/r/pulls') return send(200, s.pulls.map((p) => ({ ...pr(p), mergeable: null })));
    if ((m = /^\/repos\/o\/r\/pulls\/(\d+)$/.exec(u.pathname))) {
      const p = s.pulls.find((x) => x.number === Number(m![1]));
      return p ? send(200, pr(p)) : send(404, { message: 'Not Found' });
    }
    const bySha = (sha: string) => s.pulls.find((x) => x.sha === sha);
    if ((m = /^\/repos\/o\/r\/commits\/(\w+)\/check-runs$/.exec(u.pathname))) {
      const runs = bySha(m[1]!)?.checks ?? [];
      return send(200, { total_count: runs.length, check_runs: runs });
    }
    if ((m = /^\/repos\/o\/r\/commits\/(\w+)\/status$/.exec(u.pathname))) {
      const st = bySha(m[1]!)?.status;
      return send(200, st ? { ...st, total_count: st.statuses.length } : { state: 'pending', total_count: 0, statuses: [] });
    }
    if ((m = /^\/repos\/o\/r\/git\/commits\/(\w+)$/.exec(u.pathname))) return send(200, { sha: m[1], committer: { date: bySha(m[1]!)?.committed ?? '2026-12-09T09:00:00Z' } });
    send(404, { message: 'Not Found' });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  return { s, api: `http://127.0.0.1:${(server.address() as { port: number }).port}`, close: () => server.close() };
}

async function setup(tag: string) {
  const n = await start(tmpDir(`${tag}-n`), 'hub');
  n.clock.t = Date.now();
  const dir = tmpDir(`${tag}-agent`);
  const agent = identityAt(dir, 'gh.agent');
  assert.equal((await post(n.url, '/identities', agent.identityChain())).status, 200);
  await publish(n.url, n.me, [fact('gh.agent', 'fkts:trust_rules', 'rules')], () => n.clock.t);
  await publish(n.url, agent, [fact('hub', 'fkts:grant', '2099-01-01T00:00:00.000Z')], () => n.clock.t);
  const ask = async (q: string) => ((await post(n.url, '/ask', { query: q }, { as: n.me })).body.rows as { cells: unknown[] }[]).map((r) => r.cells);
  const awaits = async () => (await ask('m_awaits(P, D)')).filter((r) => r[0] !== 'none').map((r) => `${r[0]} ${r[1]}`).sort();
  return { n, dir, ask, awaits };
}
const LIB = 'waits(P) :- awaits(P, D).\nawaits(none, 0).\n';

test('a pull request waits for the owner: green, not a draft, mergeable; retired when it stops; kept when GitHub does not answer', async () => {
  const { n, dir, ask, awaits } = await setup('gh-sync');
  const gh = await github();
  const repo = tmpDir('gh-repo');
  fs.writeFileSync(path.join(repo, 'm.rofl'), LIB);
  const git = (...a: string[]) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' });
  git('init', '-q'); git('add', '.'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'lib');
  const sync = async () => (await promisify(execFile)(process.execPath, ['--experimental-strip-types', '--no-warnings', 'scripts/library.ts', 'sync', 'm', repo, 'm.rofl', '--github', 'o/r'],
    { env: { ...process.env, FKTS_URL: n.url, FKTS_DATA: dir, FKTS_GITHUB_API: gh.api, GITHUB_TOKEN: '' } })).stderr;
  try {
    gh.s.pulls = [
      { number: 1, sha: 'a1', checks: [OK, { ...OK, conclusion: 'skipped', completed_at: '2026-12-11T23:30:00Z' }] },
      { number: 2, sha: 'a2', draft: true, checks: [OK] },
      { number: 3, sha: 'a3', checks: [OK, { ...OK, conclusion: 'failure' }] },
      { number: 4, sha: 'a4', checks: [OK], mergeable: false },
      { number: 5, sha: 'a5', checks: [OK], status: { state: 'failure', statuses: [{ updated_at: '2026-12-10T00:00:00Z' }] } },
      { number: 6, sha: 'a6', checks: [{ status: 'in_progress', conclusion: null, completed_at: null }] },
      { number: 7, sha: 'a7', checks: [OK], mergeable: null },
      { number: 8, sha: 'a8', checks: [], status: { state: 'success', statuses: [{ updated_at: '2026-12-08T00:00:00Z' }] }, committed: '2026-12-12T01:00:00Z' },
    ];
    assert.match(await sync(), /2 awaiting/);
    // since: the later of the head commit and the last check done (UTC)
    assert.deepEqual(await awaits(), ['pr_1 20261211', 'pr_8 20261212'], 'draft, red check, red status, not mergeable, checks running, mergeable unknown: none waits');
    assert.deepEqual((await ask('m_waits(P)')).map((r) => r[0]).filter((p) => p !== 'none').sort(), ['pr_1', 'pr_8'], 'the library reads it');
    const lists = gh.s.calls.filter((c) => c === '/repos/o/r/pulls').length;
    assert.equal(lists, 1);
    assert.ok(gh.s.calls.length <= 1 + 8 * 4, `calls: ${gh.s.calls.length}`);
    assert.match(await sync(), /sync: 0 new, 0 retired/, 'a scan again changes nothing');

    // pr_1 merged between scans: gone from the open list, so its fact is retired; pr_7's mergeable is known now
    gh.s.pulls = gh.s.pulls.filter((p) => p.number !== 1).map((p) => p.number === 7 ? { ...p, mergeable: true } : p);
    await sync();
    assert.deepEqual(await awaits(), ['pr_7 20261210', 'pr_8 20261212']);

    // GitHub refuses (rate limit), and meanwhile pr_7 was merged: the scan cannot see that, so what the node holds stays
    gh.s.pulls = gh.s.pulls.filter((p) => p.number !== 7);
    gh.s.limited = true;
    const err = await sync();
    assert.equal(err.split('\n').filter((l) => /^github:/.test(l)).length, 1, `one line: ${err}`);
    assert.match(err, /403.*rate limit/);
    assert.deepEqual(await awaits(), ['pr_7 20261210', 'pr_8 20261212'], 'fail-stale: kept, never emptied');
    gh.s.limited = false;
    await sync();
    assert.deepEqual(await awaits(), ['pr_8 20261212'], 'GitHub answers again: pr_7 retired');
  } finally { gh.close(); await n.stop(); }
});

test('watch asks GitHub every poll and publishes only when what awaits changed', async () => {
  const { n, dir, awaits } = await setup('gh-watch');
  const gh = await github();
  const origin = tmpDir('gh-origin'), work = tmpDir('gh-work'), clone = tmpDir('gh-clone');
  const g = (r: string, ...a: string[]) => execFileSync('git', ['-C', r, ...a], { encoding: 'utf8' });
  g(origin, 'init', '-q', '--bare');
  fs.writeFileSync(path.join(work, 'm.rofl'), LIB);
  g(work, 'init', '-q'); g(work, 'add', '.'); g(work, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'lib');
  g(work, 'push', '-q', origin, 'HEAD:main');
  execFileSync('git', ['clone', '-q', '-b', 'main', origin, clone]);
  gh.s.pulls = [{ number: 1, sha: 'b1', checks: [OK] }, { number: 2, sha: 'b2', checks: [{ status: 'queued', conclusion: null, completed_at: null }] }];
  let err = '';
  const watcher = spawn(process.execPath, ['--experimental-strip-types', '--no-warnings', 'scripts/library.ts', 'watch', 'm', clone, 'm.rofl', '--github', 'o/r'],
    { env: { ...process.env, FKTS_URL: n.url, FKTS_DATA: dir, FKTS_GITHUB_API: gh.api, GITHUB_TOKEN: '', FKTS_GITHUB_POLL_MS: '100' }, stdio: ['ignore', 'ignore', 'pipe'] });
  watcher.stderr!.on('data', (c) => { err += c; });
  const until = async (ok: () => boolean | Promise<boolean>, what: string) => {
    for (let i = 0; i < 200; i++) { if (await ok()) return; assert.equal(watcher.exitCode, null, `watch exited: ${err}`); await new Promise((r) => setTimeout(r, 50)); }
    assert.fail(`${what}: ${err}`);
  };
  const head = async () => ((await get(n.url, '/health')).body.heads as Record<string, string>)['gh.agent'];
  const lists = () => gh.s.calls.filter((c) => c === '/repos/o/r/pulls').length;
  try {
    await until(async () => /watch: scanned/.test(err) && (await awaits()).length === 1, 'the first scan');
    assert.deepEqual(await awaits(), ['pr_1 20261210']);
    const h0 = await head(), scans = err.match(/watch: scanned/g)!.length, l0 = lists();
    await until(() => lists() >= l0 + 5, 'five polls');
    assert.equal(await head(), h0, 'quiet polls publish nothing');
    assert.equal(err.match(/watch: scanned/g)!.length, scans, 'and scan nothing');

    // pr_2's checks pass: the next poll sees it, and the scan publishes it
    gh.s.pulls[1]!.checks = [OK];
    await until(async () => /for the pull requests awaiting/.test(err) && (await awaits()).length === 2, 'pr_2 awaits, by a scan the poll made');
    assert.notEqual(await head(), h0);
  } finally { watcher.kill(); gh.close(); await n.stop(); }
});

test('a pull request labelled queue does not wait for the owner: the merge train lands it', async () => {
  const { n, dir, awaits } = await setup('gh-queue');
  const gh = await github();
  const repo = tmpDir('gh-qrepo');
  fs.writeFileSync(path.join(repo, 'm.rofl'), LIB);
  const git = (...a: string[]) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' });
  git('init', '-q'); git('add', '.'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'lib');
  const sync = async () => (await promisify(execFile)(process.execPath, ['--experimental-strip-types', '--no-warnings', 'scripts/library.ts', 'sync', 'm', repo, 'm.rofl', '--github', 'o/r'],
    { env: { ...process.env, FKTS_URL: n.url, FKTS_DATA: dir, FKTS_GITHUB_API: gh.api, GITHUB_TOKEN: '' } })).stderr;
  try {
    gh.s.pulls = [
      { number: 1, sha: 'c1', checks: [OK], labels: ['enhancement'] },
      { number: 2, sha: 'c2', checks: [OK], labels: ['queue'] },
    ];
    await sync();
    assert.deepEqual(await awaits(), ['pr_1 20261210'], 'green, not a draft, mergeable, but labelled queue: not the owner\'s');
    // pr_1 is put on the train: it waits for the owner no more
    gh.s.pulls[0]!.labels = ['enhancement', 'queue'];
    await sync();
    assert.deepEqual(await awaits(), [], 'labelled queue after it waited: retired');
  } finally { gh.close(); await n.stop(); }
});
