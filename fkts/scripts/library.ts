// A ROFL library kept on a node, with Git as its source.
//
//   library.ts sync PREFIX REPO FILE... [--executor NAME] [--wake NAME] [--github OWNER/REPO]
//                                                               the scanner: the files at REPO as they are, mapped into
//                                                               this identity's rules (a fact of a data file is a rule with no
//                                                               body); edits made on the node lie over them. --wake: each X
//                                                               the library's wake(X) holds is intent(X, NAME, "wake", X)
//                                                               Each pull request the branch holds is PREFIX_landed(pr_N, yyyymmdd).
//                                                               --github: each open pull request of OWNER/REPO that waits for
//                                                               the owner's decision (not a draft, not labelled `queue` (the
//                                                               merge train lands those), every check on its head passed,
//                                                               mergeable) is PREFIX_awaits(pr_N, yyyymmdd since); when
//                                                               GitHub does not answer, the awaits facts the node holds stay
//   library.ts watch PREFIX REPO FILE... [same flags as sync]    sync again each time a rule derives intent(K, <this identity>,
//                                                               "rescan", Sha) (a hook, src/hooks.ts), and at least hourly:
//                                                               REPO is a clone this verb owns, reset to origin/main. --github:
//                                                               asks GitHub every 5 minutes (FKTS_GITHUB_POLL_MS) and syncs only
//                                                               when the pull requests awaiting changed
//   library.ts awaits OWNER/REPO                                what --github would hold now, printed; the node is not touched
//   library.ts wake PREFIX --to URL --token FILE                 the executor of intent(K, <this identity>, "wake", Text): POSTs the
//                                                               texts waiting to URL (a Claude Code routine's /fire) at most every
//                                                               5 minutes, the token read from FILE; answers fkts:result
//   library.ts books REPO                                       the scanner of a tree of books (Disentinel/rofl-packages): each
//                                                               directory of .rofl files with none below it is the book named by
//                                                               its path, `/` read as `.` (npm/debug/4.4.3 is npm.debug.4.4.3),
//                                                               holding its own files and those of the directory above it (a
//                                                               package's advisories in each version's book); each clause one
//                                                               fact {BOOK, rofl:book, clause}, as `rofl` reads enox://HOST/ME/BOOK;
//                                                               the book `meta` says which commit is held: kb_synced(Sha, Day).
//                                                               The books are exported public. `watch --books REPO` keeps them.
//   library.ts edit PREFIX REPO FILE [--add CLAUSE] [--drop CLAUSE]   an edit made on the node, before Git has it
//   library.ts to-git PREFIX REPO [--push]                      the executor: the intents addressed to this identity done as a
//                                                               commit (sync --executor names it, by default sync's own
//                                                               identity; another one reads them by a grant of the book)
//
// The identity is FKTS_DATA's, the node FKTS_URL's. Every relation of the
// library gets PREFIX (no name meets the node's own: live, intent).
//
// What is in Git runs: `sync` publishes each clause of the files as a rule
// (perspective PREFIX-rules) and that Git holds it (PREFIX:in_git), and retires
// what the files no longer hold. An edit made on the node is a rule of
// perspective PREFIX-edit, and the clause it replaces a PREFIX:drops fact; while
// Git does not hold the edit, a rule on the node derives the intent to put it
// there (add_to_git, drop_from_git), and `to-git` does it as a commit. When the
// commit lands, the next `sync` sees it, and the intent is gone by the same rule.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { httpCaller, publish } from '../src/client.ts';
import { bookOf, LocalIdentity } from '../src/identity.ts';
import { RESULT } from '../src/executor.ts';
import type { Fact } from '../src/facts.ts';

const AGG = new Set(['min', 'max', 'count', 'sum', 'concat', 'str_sub', 'str_len', 'str_char', 'abs', 'atom_of']);
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

/** The clauses of a ROFL text, each with its span, comments and line breaks out of its text. */
export function clauses(text: string): { text: string; from: number; to: number }[] {
  const res: { text: string; from: number; to: number }[] = [];
  let cur = '', inStr = false, from = -1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (inStr) { cur += c; if (c === '\\') cur += text[++i] ?? ''; else if (c === '"') inStr = false; continue; }
    if (c === '-' && text[i + 1] === '-') { while (i < text.length && text[i] !== '\n') i++; cur += ' '; continue; }
    if (c === '"') inStr = true;
    if (from < 0 && !/\s/.test(c)) from = i;
    cur += c;
    if (c === '.' && (i + 1 >= text.length || /\s/.test(text[i + 1]!))) {
      const t = cur.trim().replace(/\s+/g, ' ');
      if (t !== '.' && !t.startsWith('?')) res.push({ text: t, from, to: i + 1 });
      cur = ''; from = -1;
    }
  }
  return res;
}
const STR = /"(?:[^"\\]|\\.)*"/g;
const isLib = (c: string) => !/^edb\(/.test(c) && !/^library\(/.test(c);

/** A library: its clauses, the names it defines, and how a clause is renamed into PREFIX and back. */
function library(prefix: string, files: { file: string; text: string }[], extra: string[] = []) {
  const byFile = files.map(({ file, text }) => ({ file, clauses: clauses(text).filter((c) => isLib(c.text)) }));
  const names = new Set<string>();
  for (const c of [...byFile.flatMap((f) => f.clauses.map((x) => x.text)), ...extra]) {
    for (const m of c.replace(STR, '""').matchAll(/(?<![A-Za-z0-9_])([a-z][A-Za-z0-9_]*)\s*\(/g)) if (!AGG.has(m[1]!)) names.add(m[1]!);
  }
  const ren = (c: string) => c.replace(/"(?:[^"\\]|\\.)*"|(?<![A-Za-z0-9_])([a-z][A-Za-z0-9_]*)(?=\s*\()/g, (m, n) => (n && names.has(n) ? `${prefix}_${n}` : m));
  const back = (c: string) => c.replace(new RegExp(`"(?:[^"\\\\]|\\\\.)*"|(?<![A-Za-z0-9_])${prefix}_([a-z][A-Za-z0-9_]*)(?=\\s*\\()`, 'g'), (m, n) => n ?? m);
  return { byFile, ren, back };
}

/** The rules that keep the node and Git one: what Git holds, and the intents an edit not yet in Git derives. */
function syncRules(prefix: string, me: string, waker?: string): string[] {
  const live = (F: string, P: string) => `asserted(${F}, ${P}, C${F}, S${F}), C${F} > 0`;
  return [
    // A rule of another identity reads this book's facts, never what its rules derive: the intent is derived here.
    ...(waker ? [`intent(X, ${JSON.stringify(waker)}, "wake", X) :- ${prefix}_wake(X).`] : []),
    `${prefix}_git_has(T) :- edge(F, File, "${prefix}:in_git", T), ${live('F', 'P')}.`,
    `intent(I, "${me}", "add_to_git", T) :- edge(F, K, "fkts:rule", T), ${live('F', `"${prefix}-edit"`)}, not ${prefix}_git_has(T), not ${prefix}_conflict(K), I is concat(K, "#add").`,
    `intent(I, "${me}", "drop_from_git", T) :- edge(F, K, "${prefix}:drops", T), ${live('F', 'P')}, ${prefix}_git_has(T), I is concat(K, "#drop").`,
    // An edit whose clause Git changed meanwhile: what it replaces is gone, what it brings is not there.
    `${prefix}_conflict(K) :- edge(F, K, "${prefix}:drops", T), ${live('F', 'P')}, not ${prefix}_git_has(T), edge(G, K, "fkts:rule", N), ${live('G', `"${prefix}-edit"`)}, not ${prefix}_git_has(N).`,
  ];
}

const fact = (source: string, relation: string, target: string, perspective: string, confidence = 1): Fact => ({ source, relation, target, perspective, confidence });
const read = (repo: string, files: string[]) => files.map((file) => ({ file, text: fs.readFileSync(path.join(repo, file), 'utf8') }));
function me(): LocalIdentity {
  const dir = process.env.FKTS_DATA ?? path.join(process.env.HOME ?? '.', '.fkts');
  const id = LocalIdentity.load(dir);
  if (!id) throw new Error(`no identity in ${dir}`);
  return id;
}
const URL_ = () => process.env.FKTS_URL ?? 'http://127.0.0.1:7380';
const ms = (name: string, d: number) => { const v = Number(process.env[name]); return Number.isFinite(v) && v > 0 ? v : d; };

/** Pull request number -> yyyymmdd since it waits for the owner's decision. */
type Awaits = Map<number, string>;
const day = (t: number) => new Date(t).toISOString().slice(0, 10).replace(/-/g, '');
/** One GET of GitHub's REST API (FKTS_GITHUB_API, GITHUB_TOKEN if set, else anonymous: 60 calls an hour). */
async function ghGet(p: string): Promise<any> {
  const base = (process.env.FKTS_GITHUB_API ?? 'https://api.github.com').replace(/\/$/, '');
  const headers: Record<string, string> = { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'fkts-library' };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(base + p, { headers, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${res.status} on ${p}${res.headers.get('x-ratelimit-remaining') === '0' ? ' (rate limit)' : ''}`);
  return res.json();
}
/** A head's checks, once all are done: the day since which they passed, or null (failed). A verdict is kept an
 *  hour (a check run again changes it), a head whose checks still run is asked again: so a poll costs one call
 *  for the list and one (mergeable) for each pull request that waits. */
const verdicts = new Map<string, { since: string | null; at: number }>();
async function verdict(gh: string, sha: string): Promise<string | null | undefined> {
  const c = verdicts.get(sha);
  if (c && Date.now() - c.at < 3_600_000) return c.since;
  const runs: { status: string; conclusion: string | null; completed_at: string | null }[] = [];
  for (let page = 1; ; page++) {
    const r = await ghGet(`/repos/${gh}/commits/${sha}/check-runs?per_page=100&page=${page}`) as { total_count: number; check_runs: typeof runs };
    runs.push(...r.check_runs);
    if (runs.length >= r.total_count || !r.check_runs.length) break;
  }
  if (runs.some((r) => r.status !== 'completed')) return undefined;
  let since: string | null = null;
  if (runs.every((r) => ['success', 'neutral', 'skipped'].includes(r.conclusion ?? ''))) {
    const s = await ghGet(`/repos/${gh}/commits/${sha}/status`) as { state: string; total_count: number; statuses: { updated_at?: string }[] };
    if (s.total_count > 0 && s.state === 'pending') return undefined;
    if (s.total_count === 0 || s.state === 'success') {
      const commit = await ghGet(`/repos/${gh}/git/commits/${sha}`) as { committer?: { date?: string } };
      const times = [commit.committer?.date, ...runs.map((r) => r.completed_at), ...s.statuses.map((x) => x.updated_at)]
        .filter((t): t is string => !!t).map(Date.parse).filter(Number.isFinite);
      since = day(Math.max(...times));
    }
  }
  verdicts.set(sha, { since, at: Date.now() });
  return since;
}
/** The open pull requests of OWNER/REPO that wait for the owner's decision: not a draft, not labelled `queue`
 *  (the merge train lands those by itself), every check run on the head completed with success, neutral or
 *  skipped (and the combined status, if any, success), and mergeable.
 *  What GitHub cannot say yet (checks still running, mergeable not computed) keeps what `held` says of it.
 *  null when GitHub did not answer: the caller keeps what it holds, never an empty set. */
async function awaiting(gh: string, held: Awaits): Promise<Awaits | null> {
  try {
    const out: Awaits = new Map();
    // (the first 100 open pull requests, oldest last)
    const pulls = await ghGet(`/repos/${gh}/pulls?state=open&per_page=100`) as { number: number; draft?: boolean; labels?: { name: string }[]; head: { sha: string } }[];
    for (const p of pulls) {
      if (p.draft || p.labels?.some((l) => l.name === 'queue')) continue;
      const keep = () => { if (held.has(p.number)) out.set(p.number, held.get(p.number)!); };
      const since = await verdict(gh, p.head.sha);
      if (since === undefined) { keep(); continue; }
      if (since === null) continue;
      // the list says mergeable null: only the pull request itself says it
      const one = await ghGet(`/repos/${gh}/pulls/${p.number}`) as { mergeable: boolean | null; draft?: boolean; state: string; head: { sha: string } };
      if (one.state !== 'open' || one.draft) continue;
      if (one.head.sha !== p.head.sha || one.mergeable === null) keep();
      else if (one.mergeable) out.set(p.number, since);
    }
    return out;
  } catch (e) {
    console.error(`github: ${gh}: ${(e as Error).message}; the ${held.size} awaits fact(s) held stay`);
    return null;
  }
}

/** This identity's current facts of a relation, all pages: [id, source, target, perspective, confidence]. */
type Row = { identity: string; cells: (string | number)[] };
/** Every row of an answer, page by page, all of one state of the log (an answer is cut at 1000 rows by default).
 *  `own` asks this identity's book alone, not every book a grant opens (the node's own is the whole world). */
async function rowsOf(url: string, id: LocalIdentity, query: string, perspective?: string, own = false): Promise<Row[]> {
  const call = httpCaller(url, id);
  if (own) query = query.replace(/^([a-z_]+)\(/, `$1[${bookOf(id.name)}](`);
  const base = { query, limit: 10_000, ...(perspective ? { perspective } : {}) };
  let r: { rows: Row[]; head?: string; cursor?: string };
  try { r = await call('ask', base) as typeof r; } catch (e) {
    // an identity that has published nothing yet has no book: its own rows are none
    if (own && /unknown_book/.test(String((e as Error).message))) return [];
    throw e;
  }
  const rows = [...r.rows];
  while (r.cursor) {
    r = await call('ask', { ...base, cursor: r.cursor, ...(r.head ? { at: r.head } : {}) }) as typeof r;
    rows.push(...r.rows);
  }
  return rows;
}
async function mine(url: string, id: LocalIdentity, relation: string, perspective?: string): Promise<{ F: string; S: string; T: string }[]> {
  return (await rowsOf(url, id, `edge(F, S, ${JSON.stringify(relation)}, T)`, perspective, true)).filter((x) => x.identity === id.name).map((x) => ({ F: String(x.cells[0]), S: String(x.cells[1]), T: String(x.cells[2]) }));
}
/** Which of this identity's facts stand now (current, confidence above 0). */
async function standing(url: string, id: LocalIdentity): Promise<Set<string>> {
  return new Set((await rowsOf(url, id, 'asserted(F, P, C, S)', undefined, true)).filter((x) => x.identity === id.name && Number(x.cells[2]) > 0).map((x) => String(x.cells[0])));
}

/** Sync; `github` names the repository whose pull requests may await, `asked` what a poll just found (or null:
 *  GitHub did not answer). Returns the awaits it leaves on the node. */
async function sync(prefix: string, repo: string, files: string[], executor?: string, waker?: string, github?: string, asked?: Awaits | null): Promise<Awaits> {
  const url = URL_(), id = me();
  const on = await standing(url, id);
  const rules = (await mine(url, id, 'fkts:rule')).filter((r) => on.has(r.F));
  const drops = (await mine(url, id, `${prefix}:drops`)).filter((r) => on.has(r.F));
  const inGit = (await mine(url, id, `${prefix}:in_git`)).filter((r) => on.has(r.F));
  const edits = new Set((await mine(url, id, 'fkts:rule', `${prefix}-edit`)).filter((r) => on.has(r.F)).map((r) => r.T));
  const lib = library(prefix, read(repo, files));
  const dropped = new Set(drops.map((d) => d.T));

  // Rows an earlier import left (perspective PREFIX): the data is in Git now, so they go.
  const rows = (await rowsOf(url, id, 'edge(F, S, R, T)', prefix, true))
    .filter((x) => x.identity === id.name && on.has(String(x.cells[0]))).map((x) => fact(String(x.cells[1]), String(x.cells[2]), String(x.cells[3]), prefix, 0));

  const want: Fact[] = [];
  for (const f of lib.byFile) for (const c of f.clauses) {
    const t = lib.ren(c.text);
    want.push(fact(f.file, `${prefix}:in_git`, t, `${prefix}-git`));
    if (!dropped.has(t)) want.push(fact(`${prefix}:lib:${sha(t).slice(0, 16)}`, 'fkts:rule', t, `${prefix}-rules`));
  }
  // What landed on the branch: a pull request squashed into it says (#N) at the end of its subject.
  const log = execFileSync('git', ['-C', repo, 'log', '--format=%cs %s', 'HEAD'], { encoding: 'utf8' });
  for (const m of log.matchAll(/^(\d{4})-(\d\d)-(\d\d) .*\(#(\d+)\)$/gm)) {
    want.push(fact(`${prefix}:landed:${m[4]}`, 'fkts:rule', `${prefix}_landed(pr_${m[4]}, ${m[1]}${m[2]}${m[3]}).`, `${prefix}-git`));
  }
  // What waits for the owner's decision: as GitHub says it now; as the node holds it when GitHub does not answer
  // (or no --github is given: this scan did not look, so it does not say they are gone).
  const held: Awaits = new Map();
  for (const r of rules) {
    const n = r.S.startsWith(`${prefix}:awaits:`) ? Number(r.S.slice(prefix.length + 8)) : NaN;
    const d = /, (\d{8})\)\.$/.exec(r.T);
    if (Number.isInteger(n) && d) held.set(n, d[1]!);
  }
  const now = github ? (asked !== undefined ? asked : await awaiting(github, held)) : null;
  const awaits = now ?? held;
  for (const [n, d] of awaits) want.push(fact(`${prefix}:awaits:${n}`, 'fkts:rule', `${prefix}_awaits(pr_${n}, ${d}).`, `${prefix}-git`));
  for (const t of syncRules(prefix, executor ?? id.name, waker)) want.push(fact(`${prefix}:gen:${sha(t).slice(0, 16)}`, 'fkts:rule', t, `${prefix}-gen`));
  const key = (f: { S: string; T: string }) => `${f.S}\u0000${f.T}`;
  const have = new Set([...rules, ...inGit].map(key));
  const keep = new Set(want.map((f) => key({ S: f.source, T: f.target })));
  const gitTexts = new Set(want.filter((f) => f.relation === `${prefix}:in_git`).map((f) => f.target));
  // Retire what the files no longer make; an edit stays until Git holds it.
  const out = [...want.filter((f) => !have.has(key({ S: f.source, T: f.target }))), ...rows];
  const persp = (s: string) => s.startsWith('edit:') ? `${prefix}-edit` : s.startsWith(`${prefix}:landed:`) || s.startsWith(`${prefix}:awaits:`) ? `${prefix}-git` : `${prefix}-rules`;
  for (const r of rules) if (!keep.has(key(r)) && !(edits.has(r.T) && !gitTexts.has(r.T) && r.S.startsWith('edit:'))) out.push(fact(r.S, 'fkts:rule', r.T, persp(r.S), 0));
  for (const r of inGit) if (!keep.has(key(r))) out.push(fact(r.S, `${prefix}:in_git`, r.T, `${prefix}-git`, 0));
  // A drop whose edit Git now holds is done.
  for (const d of drops) if (!gitTexts.has(d.T) && rules.some((r) => r.S === d.S && gitTexts.has(r.T))) out.push(fact(d.S, `${prefix}:drops`, d.T, `${prefix}-edit`, 0));
  // Publish in one batch, so no state between the old library and the new is ever seen.
  // (A rule of perspective -gen and -rules are distinct sources; an edit's source starts with edit:.)
  for (const f of out) if (f.relation === 'fkts:rule' && f.confidence === 0 && f.source.includes(':gen:')) f.perspective = `${prefix}-gen`;
  if (out.length) await publish(url, id, out);
  console.error(`sync: ${out.filter((f) => f.confidence > 0).length} new, ${out.filter((f) => f.confidence === 0).length} retired; ${dropped.size} dropped by edits${github ? `; ${awaits.size} awaiting${now ? '' : ' (kept)'}` : ''}`);
  return awaits;
}

async function edit(prefix: string, repo: string, file: string, add: string | undefined, drop: string | undefined) {
  const url = URL_(), id = me();
  const lib = library(prefix, read(repo, [file]), [add ?? '', drop ?? '']);
  const norm = (c: string) => lib.ren(clauses(c)[0]?.text ?? c.trim());
  const k = `edit:${file}:${sha(JSON.stringify([add ?? null, drop ?? null])).slice(0, 16)}`;
  const facts: Fact[] = [];
  if (add) facts.push(fact(k, 'fkts:rule', norm(add), `${prefix}-edit`));
  if (drop) facts.push(fact(k, `${prefix}:drops`, norm(drop), `${prefix}-edit`));
  await publish(url, id, facts);
  console.error(`edit ${k}: ${facts.length} facts`);
}

async function toGit(prefix: string, repo: string, push: boolean) {
  const url = URL_(), id = me();
  // Its intents not yet answered, and those whose pull request was closed without landing: done again.
  const gh = (...a: string[]) => execFileSync('gh', a, { encoding: 'utf8' }).trim();
  const results = new Map<string, string[]>();
  for (const r of (await rowsOf(url, id, `edge(F, K, ${JSON.stringify(RESULT)}, V)`, undefined, true))) {
    if (r.identity === id.name) results.set(String(r.cells[1]), [...(results.get(String(r.cells[1])) ?? []), String(r.cells[2])]);
  }
  const dropped = (v: string) => {
    const m = /github\.com\/([^/]+\/[^/]+)\/pull\/(\d+)$/.exec(v);
    return m !== null && push && gh('api', `repos/${m[1]}/pulls/${m[2]}`, '--jq', '[.state, .merged] | join(" ")') === 'closed false';
  };
  const asked = (await rowsOf(url, id, `intent(K, ${JSON.stringify(id.name)}, Kind, In)`));
  const todo = asked.map((r) => ({ key: String(r.cells[0]), kind: String(r.cells[1]), input: r.cells[2]! }))
    .filter((it) => (results.get(it.key) ?? []).every(dropped));
  if (!todo.length) { console.error('to-git: nothing to do'); return; }
  const git = (...a: string[]) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' }).trim();
  const branch = `claude/${prefix}-from-node-${Date.now()}`;
  if (push) { git('fetch', '-q', 'origin', 'main'); git('checkout', '-q', '-B', branch, 'origin/main'); }
  const done: { key: string; file: string; kind: string }[] = [];
  // One edit at a time, its drop and its add together: the new clause goes where the old one stood,
  // found anew in the text as the edits before it left it.
  const edits = new Map<string, { drop?: typeof todo[0]; add?: typeof todo[0] }>();
  for (const it of todo) {
    const m = /^(edit:.+:[0-9a-f]{16})#(add|drop)$/.exec(it.key);
    if (!m) { console.error(`to-git: ${it.key} is no edit of mine`); continue; }
    const e = edits.get(m[1]!) ?? edits.set(m[1]!, {}).get(m[1]!)!;
    e[m[2] as 'add' | 'drop'] = it;
  }
  for (const [k, e] of edits) {
    const rel = /^edit:(.+):[0-9a-f]{16}$/.exec(k)![1]!;
    const file = path.join(repo, rel);
    let text = fs.readFileSync(file, 'utf8');
    const lib = library(prefix, [{ file: rel, text }], [String(e.add?.input ?? ''), String(e.drop?.input ?? '')]);
    const add = e.add ? `${lib.back(String(e.add.input))}\n` : '';
    if (e.drop) {
      const c = clauses(text).find((x) => lib.ren(x.text) === String(e.drop!.input));
      if (!c) { console.error(`to-git: ${k}: the clause it replaces is not in ${rel}`); continue; }
      const rest = text.slice(c.to).replace(/^[ \t]*\n/, '');
      text = text.slice(0, c.from) + add + rest;
    } else text = `${text.replace(/\n*$/, '\n')}${add}`;
    fs.writeFileSync(file, text);
    for (const it of [e.drop, e.add]) if (it) done.push({ key: it.key, file: rel, kind: it.kind });
  }
  if (!done.length) return;
  const files = [...new Set(done.map((d) => d.file))];
  git('add', ...files);
  git('-c', 'user.name=FKTS', '-c', 'user.email=noreply@anthropic.com', 'commit', '-q', '-m',
    `${prefix}: ${done.length} edit(s) made on the node ${id.name}\n\n${done.map((d) => `${d.kind} ${d.key}`).join('\n')}`);
  let result = git('rev-parse', 'HEAD');
  if (push) {
    git('push', '-q', '-u', 'origin', branch);
    const slug = git('remote', 'get-url', 'origin').replace(/^.*github\.com[:/]/, '').replace(/\.git$/, '');
    result = gh('api', `repos/${slug}/pulls`, '-f', `title=${prefix}: edits made on the node`, '-f', `head=${branch}`, '-f', 'base=main',
      '-f', `body=Edits made on the node ${id.name} that Git did not hold yet (library.ts to-git):\n\n${done.map((d) => `- ${d.kind} ${d.key}`).join('\n')}`, '--jq', '.html_url');
    const n = result.replace(/.*\//, '');
    gh('api', `repos/${slug}/issues/${n}/labels`, '-f', 'labels[]=queue', '--silent');
  }
  await publish(url, id, done.map((d) => fact(d.key, RESULT, result, 'results')));
  console.error(`to-git: ${done.length} done -> ${result}`);
}

const BOOK = 'rofl:book';
/** The books of a tree: directory path (`/` as `.`) -> the .rofl files it holds and those of the directory above it. */
export function booksOf(repo: string): Map<string, string[]> {
  const rofl = (d: string) => fs.readdirSync(path.join(repo, d), { withFileTypes: true }).filter((e) => e.isFile() && e.name.endsWith('.rofl')).map((e) => path.join(d, e.name)).sort();
  const books = new Map<string, string[]>();
  const walk = (d: string): boolean => {
    const subs = fs.readdirSync(path.join(repo, d), { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.')).map((e) => path.join(d, e.name));
    const below = subs.map(walk).some(Boolean);
    const own = d ? rofl(d) : [];
    const up = path.dirname(d);
    if (own.length && !below) books.set(d.split(path.sep).join('.'), [...(up === '.' ? [] : rofl(up)), ...own]);
    return below || own.length > 0;
  };
  walk('');
  return books;
}

async function books(repo: string) {
  const url = URL_(), id = me();
  const on = await standing(url, id);
  const have = (await mine(url, id, BOOK)).filter((r) => on.has(r.F));
  const head = execFileSync('git', ['-C', repo, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const want = new Map<string, Set<string>>();
  for (const [name, files] of booksOf(repo)) want.set(name, new Set(read(repo, files).flatMap((f) => clauses(f.text).map((c) => c.text))));
  const key = (b: string, t: string) => `${b}\u0000${t}`;
  const held = new Set(have.map((r) => key(r.S, r.T)));
  const keep = new Set([...want].flatMap(([b, cs]) => [...cs].map((c) => key(b, c))));
  const out: Fact[][] = [];
  for (const [b, cs] of want) {
    const batch = [...cs].filter((c) => !held.has(key(b, c))).map((c) => fact(b, BOOK, c, 'rofl'));
    if (batch.length) out.push(batch);
  }
  const gone = have.filter((r) => r.S !== 'meta' && !keep.has(key(r.S, r.T))).map((r) => fact(r.S, BOOK, r.T, 'rofl', 0));
  if (gone.length) out.push(gone);
  const synced = `kb_synced(${JSON.stringify(head)}, ${day}).`;
  if (out.length || !have.some((r) => r.S === 'meta' && r.T === synced)) {
    out.push([...have.filter((r) => r.S === 'meta').map((r) => fact('meta', BOOK, r.T, 'rofl', 0)), fact('meta', BOOK, synced, 'rofl')]);
  }
  if (!(await mine(url, id, 'fkts:export')).some((r) => on.has(r.F) && r.S === BOOK && r.T === 'public')) out.push([fact(BOOK, 'fkts:export', 'public', 'rofl')]);
  // a book's facts in batches of their own: the node withholds a batch that holds a fact it does not publish
  for (const batch of out) await publish(url, id, batch);
  console.error(`books: ${want.size} books at ${head.slice(0, 12)}, ${out.flat().filter((f) => f.confidence > 0 && f.relation === BOOK).length} clauses new, ${gone.length} retired`);
}

async function watch(prefix: string, repo: string, files: string[], executor?: string, waker?: string, github?: string) {
  const url = URL_(), id = me();
  const call = httpCaller(url, id);
  const q = `intent(K, ${JSON.stringify(id.name)}, "rescan", S)`;
  const git = (...a: string[]) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' }).trim();
  const rescan = ms('FKTS_RESCAN_MS', 3_600_000), poll = ms('FKTS_GITHUB_POLL_MS', 300_000);
  const same = (a: Awaits, b: Awaits) => a.size === b.size && [...a].every(([n, d]) => b.get(n) === d);
  let last = 0, polled = 0;
  let held: Awaits | undefined;
  for (let first = true; ; first = false) {
    // Woken by the node's delta the moment a rule derives a rescan; at the latest after a minute, or when GitHub is due.
    // At the start, what waits already.
    const wait = github ? Math.max(0, Math.min(60_000, polled + poll - Date.now())) / 1000 : 60;
    if (!first) try { await call('subscribe', { query: q, wait }); } catch (e) { console.error(`watch: ${(e as Error).message}`); await new Promise((r) => setTimeout(r, 10_000)); }
    const done = new Set((await rowsOf(url, id, `edge(F, K, ${JSON.stringify(RESULT)}, V)`, undefined, true))
      .filter((r) => r.identity === id.name).map((r) => String(r.cells[1])));
    const todo = (await rowsOf(url, id, q)).map((r) => String(r.cells[0])).filter((k) => !done.has(k));
    // GitHub, asked every poll without the node: a scan only when what awaits changed (a quiet poll publishes nothing).
    let asked: Awaits | null | undefined;
    if (github && held && Date.now() - polled >= poll) {
      polled = Date.now();
      asked = await awaiting(github, held);
      if (asked && same(asked, held)) asked = undefined;
    }
    if (!todo.length && !asked && Date.now() - last < rescan) continue;
    try {
      git('fetch', '-q', 'origin', 'main'); git('reset', '-q', '--hard', 'origin/main');
      if (prefix === '--books') await books(repo);
      else { held = await sync(prefix, repo, files, executor, waker, github, asked); if (github && asked === undefined) polled = Date.now(); }
      const head = git('rev-parse', 'HEAD');
      if (todo.length) await publish(url, id, todo.map((k) => fact(k, RESULT, head, 'results')));
      last = Date.now();
      console.error(`watch: scanned ${head} for ${todo.length ? todo.join(', ') : asked ? 'the pull requests awaiting' : 'the hour'}`);
    } catch (e) { console.error(`watch: ${(e as Error).message}`); }
  }
}

async function wake(prefix: string, to: string, tokenFile: string) {
  const url = URL_(), id = me();
  const call = httpCaller(url, id);
  const q = `intent(K, ${JSON.stringify(id.name)}, "wake", T)`;
  for (let first = true; ; first = false) {
    if (!first) {
      try { await call('subscribe', { query: q, wait: 60 }); } catch (e) { console.error(`wake: ${(e as Error).message}`); await new Promise((r) => setTimeout(r, 10_000)); }
    }
    const done = new Set((await rowsOf(url, id, `edge(F, K, ${JSON.stringify(RESULT)}, V)`, undefined, true)).map((r) => String(r.cells[1])));
    const todo = (await rowsOf(url, id, q)).filter((r) => !done.has(String(r.cells[0])));
    if (!todo.length) continue;
    const text = `${prefix}: ${todo.length} change(s) on the node\n${todo.map((r) => `- ${r.cells[1]}`).join('\n')}`;
    try {
      const res = await fetch(to, { method: 'POST', body: JSON.stringify({ text }), headers: {
        authorization: `Bearer ${fs.readFileSync(tokenFile, 'utf8').trim()}`, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' } });
      const body = await res.json().catch(() => ({})) as { claude_code_session_id?: string };
      if (!res.ok) throw new Error(`${res.status} ${JSON.stringify(body).slice(0, 200)}`);
      await publish(url, id, todo.map((r) => fact(String(r.cells[0]), RESULT, body.claude_code_session_id ?? 'woken', 'results')));
      console.error(`wake: ${todo.length} sent`);
    } catch (e) { console.error(`wake: ${(e as Error).message}`); }
    await new Promise((r) => setTimeout(r, 300_000));
  }
}

const [verb, prefix, ...rest] = process.argv.slice(2);
const flag = (n: string) => { const i = rest.indexOf(n); return i < 0 ? undefined : rest.splice(i, 2)[1]; };
if (verb === 'sync') { const ex = flag('--executor'), wk = flag('--wake'), gh = flag('--github'); await sync(prefix!, rest[0]!, rest.slice(1), ex, wk, gh); }
else if (verb === 'watch') { const ex = flag('--executor'), wk = flag('--wake'), gh = flag('--github'); await watch(prefix!, rest[0]!, rest.slice(1), ex, wk, gh); }
else if (verb === 'awaits') {
  const a = await awaiting(prefix!, new Map());
  if (!a) process.exit(1);
  for (const [n, d] of [...a].sort((x, y) => x[0] - y[0])) console.log(`awaits(pr_${n}, ${d}).`);
}
else if (verb === 'edit') { const add = flag('--add'), drop = flag('--drop'); await edit(prefix!, rest[0]!, rest[1]!, add, drop); }
else if (verb === 'wake') { const to = flag('--to'), token = flag('--token'); await wake(prefix!, to!, token!); }
else if (verb === 'books') await books(prefix!);
else if (verb === 'to-git') await toGit(prefix!, rest[0]!, rest.includes('--push'));
else { console.error('library.ts sync|watch|awaits|wake|edit|books|to-git PREFIX ... (see the header)'); process.exit(2); }
