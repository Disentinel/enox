// A ROFL library kept on a node, with Git as its source.
//
//   library.ts rows PREFIX OUTDIR LIB.rofl... -- DATA.rofl...   the data as rows (rows.jsonl), once, to publish by hand
//   library.ts sync PREFIX REPO FILE... [--executor NAME]       the scanner: the files at REPO as they are, mapped into this
//                                                               identity's rules; edits made on the node lie over them
//   library.ts watch PREFIX REPO FILE... [--executor NAME]      sync again each time a rule derives intent(K, <this identity>,
//                                                               "rescan", Sha) (a hook, src/hooks.ts), and at least hourly:
//                                                               REPO is a clone this verb owns, reset to origin/main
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
import { ask, httpCaller, publish } from '../src/client.ts';
import { LocalIdentity } from '../src/identity.ts';
import { RESULT } from '../src/executor.ts';
import type { Fact } from '../src/facts.ts';

const AGG = new Set(['min', 'max', 'count', 'sum', 'concat', 'str_sub', 'str_len', 'str_char', 'abs']);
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
function args(s: string): string[] {
  const out: string[] = []; let cur = '', inStr = false, d = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (inStr) { cur += c; if (c === '\\') cur += s[++i] ?? ''; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    if (c === '(') d++; if (c === ')') d--;
    if (c === ',' && d === 0) { out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  out.push(cur.trim()); return out;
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
  // The words the rules compare a column with: rel(.., word, ..) in a body.
  const words = new Map<string, Set<string>>();
  for (const c of byFile.flatMap((f) => f.clauses.map((x) => x.text)).filter((c) => c.includes(':-'))) {
    for (const m of c.slice(c.indexOf(':-') + 2).matchAll(/(?<![A-Za-z0-9_])([a-z][A-Za-z0-9_]*)\(([^()]*)\)/g)) {
      args(m[2]!).forEach((a, i) => { if (/^[a-z][A-Za-z0-9_]*$/.test(a)) { const k = `${prefix}_${m[1]}#${i}`; (words.get(k) ?? words.set(k, new Set()).get(k)!).add(a); } });
    }
  }
  return { byFile, ren, back, words };
}

type Shape = Map<string, { n: number; int: boolean[] }>;
/** One rule per row relation reading its cells back by kind, and the rules that say an orphan row. */
function decodeRules(prefix: string, shape: Shape, words: Map<string, Set<string>>): string[] {
  const out: string[] = [];
  for (const [R, s] of shape) {
    const ws = Array.from({ length: s.n }, (_, i) => [...(words.get(`${R}#${i}`) ?? [])]);
    const combos = ws.reduce<string[][]>((acc, w) => acc.flatMap((a) => (w.length ? w.map((x) => [...a, x]) : [[...a, '']])), [[]]);
    for (const combo of combos) {
      const head: string[] = [], body: string[] = [];
      for (let i = 0; i < s.n; i++) {
        const F = `F${i}`, read = `asserted(${F}, P${i}, C${i}, S${i}), C${i} > 0`, cell = `"row:${R}#${i + 1}"`;
        if (combo[i]) { head.push(combo[i]!); body.push(`edge(${F}, T, ${cell}, "${combo[i]}"), ${read}`); }
        else if (s.int[i]) { head.push(`A${i}`); body.push(`edge_num(${F}, T, ${cell}, A${i}), ${read}`); }
        else { head.push(`A${i}`); body.push(`edge(${F}, T, ${cell}, A${i}), ${read}`); }
      }
      out.push(`${R}(${head.join(', ')}) :- ${body.join(', ')}.`);
    }
    for (let i = 1; i <= s.n; i++) out.push(`${prefix}_read_cell("row:${R}#${i}").`);
  }
  out.push(`${prefix}_orphan(R) :- edge(F, T, R, V), asserted(F, "${prefix}", C, S), C > 0, not ${prefix}_read_cell(R).`);
  return out;
}

/** The rules that keep the node and Git one: what Git holds, and the intents an edit not yet in Git derives. */
function syncRules(prefix: string, me: string): string[] {
  const live = (F: string, P: string) => `asserted(${F}, ${P}, C${F}, S${F}), C${F} > 0`;
  return [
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

/** This identity's current facts of a relation, all pages: [id, source, target, perspective, confidence]. */
async function mine(url: string, id: LocalIdentity, relation: string, perspective?: string): Promise<{ F: string; S: string; T: string }[]> {
  const r = await ask(url, { query: `edge(F, S, ${JSON.stringify(relation)}, T)`, ...(perspective ? { perspective } : {}) }, id) as { rows: { identity: string; cells: string[] }[] };
  return r.rows.filter((x) => x.identity === id.name).map((x) => ({ F: String(x.cells[0]), S: String(x.cells[1]), T: String(x.cells[2]) }));
}
/** Which of this identity's facts stand now (current, confidence above 0). */
async function standing(url: string, id: LocalIdentity): Promise<Set<string>> {
  const r = await ask(url, { query: 'asserted(F, P, C, S)' }, id) as { rows: { identity: string; cells: (string | number)[] }[] };
  return new Set(r.rows.filter((x) => x.identity === id.name && Number(x.cells[2]) > 0).map((x) => String(x.cells[0])));
}

async function sync(prefix: string, repo: string, files: string[], executor?: string) {
  const url = URL_(), id = me();
  const on = await standing(url, id);
  const rules = (await mine(url, id, 'fkts:rule')).filter((r) => on.has(r.F));
  const drops = (await mine(url, id, `${prefix}:drops`)).filter((r) => on.has(r.F));
  const inGit = (await mine(url, id, `${prefix}:in_git`)).filter((r) => on.has(r.F));
  const edits = new Set((await mine(url, id, 'fkts:rule', `${prefix}-edit`)).filter((r) => on.has(r.F)).map((r) => r.T));
  const lib = library(prefix, read(repo, files));
  const dropped = new Set(drops.map((d) => d.T));

  // The rows' shape, as the node holds them now.
  const shape: Shape = new Map();
  const cells = (await ask(url, { query: 'edge(F, S, R, T)', perspective: prefix }, id) as { rows: { identity: string; cells: string[] }[] }).rows
    .filter((x) => x.identity === id.name && on.has(String(x.cells[0])));
  for (const x of cells) {
    const m = /^row:(.+)#(\d+)$/.exec(String(x.cells[2])); if (!m) continue;
    const s = shape.get(m[1]!) ?? shape.set(m[1]!, { n: 0, int: [] }).get(m[1]!)!;
    const i = Number(m[2]) - 1;
    s.n = Math.max(s.n, i + 1);
    s.int[i] = (s.int[i] ?? true) && /^-?(0|[1-9]\d{0,14})$/.test(String(x.cells[3]));
  }

  const want: Fact[] = [];
  for (const f of lib.byFile) for (const c of f.clauses) {
    const t = lib.ren(c.text);
    want.push(fact(f.file, `${prefix}:in_git`, t, `${prefix}-git`));
    if (!dropped.has(t)) want.push(fact(`${prefix}:lib:${sha(t).slice(0, 16)}`, 'fkts:rule', t, `${prefix}-rules`));
  }
  for (const t of [...decodeRules(prefix, shape, lib.words), ...syncRules(prefix, executor ?? id.name)]) want.push(fact(`${prefix}:gen:${sha(t).slice(0, 16)}`, 'fkts:rule', t, `${prefix}-gen`));
  const key = (f: { S: string; T: string }) => `${f.S}\u0000${f.T}`;
  const have = new Set([...rules, ...inGit].map(key));
  const keep = new Set(want.map((f) => key({ S: f.source, T: f.target })));
  const gitTexts = new Set(want.filter((f) => f.relation === `${prefix}:in_git`).map((f) => f.target));
  const out = want.filter((f) => !have.has(key({ S: f.source, T: f.target })));
  // Retire what the files and the rows no longer make; an edit stays until Git holds it.
  for (const r of rules) if (!keep.has(key(r)) && !(edits.has(r.T) && !gitTexts.has(r.T) && r.S.startsWith('edit:'))) out.push(fact(r.S, 'fkts:rule', r.T, r.S.startsWith('edit:') ? `${prefix}-edit` : `${prefix}-rules`, 0));
  for (const r of inGit) if (!keep.has(key(r))) out.push(fact(r.S, `${prefix}:in_git`, r.T, `${prefix}-git`, 0));
  // A drop whose edit Git now holds is done.
  for (const d of drops) if (!gitTexts.has(d.T) && rules.some((r) => r.S === d.S && gitTexts.has(r.T))) out.push(fact(d.S, `${prefix}:drops`, d.T, `${prefix}-edit`, 0));
  // Publish in one batch, so no state between the old library and the new is ever seen.
  // (A rule of perspective -gen and -rules are distinct sources; an edit's source starts with edit:.)
  for (const f of out) if (f.relation === 'fkts:rule' && f.confidence === 0 && f.source.includes(':gen:')) f.perspective = `${prefix}-gen`;
  if (out.length) await publish(url, id, out);
  console.error(`sync: ${out.filter((f) => f.confidence > 0).length} new, ${out.filter((f) => f.confidence === 0).length} retired; ${shape.size} row relations; ${dropped.size} dropped by edits`);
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
  for (const r of (await ask(url, { query: `edge(F, K, ${JSON.stringify(RESULT)}, V)` }, id) as { rows: { identity: string; cells: string[] }[] }).rows) {
    if (r.identity === id.name) results.set(String(r.cells[1]), [...(results.get(String(r.cells[1])) ?? []), String(r.cells[2])]);
  }
  const dropped = (v: string) => {
    const m = /github\.com\/([^/]+\/[^/]+)\/pull\/(\d+)$/.exec(v);
    return m !== null && push && gh('api', `repos/${m[1]}/pulls/${m[2]}`, '--jq', '[.state, .merged] | join(" ")') === 'closed false';
  };
  const asked = (await ask(url, { query: `intent(K, ${JSON.stringify(id.name)}, Kind, In)` }, id) as { rows: { cells: (string | number)[] }[] }).rows;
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

async function watch(prefix: string, repo: string, files: string[], executor?: string) {
  const url = URL_(), id = me();
  const call = httpCaller(url, id);
  const q = `intent(K, ${JSON.stringify(id.name)}, "rescan", S)`;
  const git = (...a: string[]) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' }).trim();
  let last = 0;
  for (;;) {
    // Woken by the node's delta the moment a rule derives a rescan; at the latest after a minute.
    try { await call('subscribe', { query: q, wait: 60 }); } catch (e) { console.error(`watch: ${(e as Error).message}`); await new Promise((r) => setTimeout(r, 10_000)); }
    const done = new Set((await ask(url, { query: `edge(F, K, ${JSON.stringify(RESULT)}, V)` }, id) as { rows: { identity: string; cells: string[] }[] }).rows
      .filter((r) => r.identity === id.name).map((r) => String(r.cells[1])));
    const todo = (await ask(url, { query: q }, id) as { rows: { cells: string[] }[] }).rows.map((r) => String(r.cells[0])).filter((k) => !done.has(k));
    if (!todo.length && Date.now() - last < 3_600_000) continue;
    try {
      git('fetch', '-q', 'origin', 'main'); git('reset', '-q', '--hard', 'origin/main');
      await sync(prefix, repo, files, executor);
      const head = git('rev-parse', 'HEAD');
      if (todo.length) await publish(url, id, todo.map((k) => fact(k, RESULT, head, 'results')));
      last = Date.now();
      console.error(`watch: scanned ${head} for ${todo.length ? todo.join(', ') : 'the hour'}`);
    } catch (e) { console.error(`watch: ${(e as Error).message}`); }
  }
}

function rows(prefix: string, out: string, libs: string[], data: string[]) {
  const lib = library(prefix, libs.map((f) => ({ file: f, text: fs.readFileSync(f, 'utf8') })));
  const facts: Fact[] = [];
  for (const f of data.flatMap((d) => clauses(fs.readFileSync(d, 'utf8')).map((c) => c.text)).filter((c) => !c.includes(':-') && isLib(c))) {
    const m = /^([a-z][A-Za-z0-9_]*)\((.*)\)\.$/.exec(f); if (!m) { console.error('skip', f); continue; }
    const R = `${prefix}_${m[1]}`;
    const cells = args(m[2]!).map((c, i) => {
      const w = lib.words.get(`${R}#${i}`);
      if (w && /^[a-z]/.test(c) && !w.has(c)) console.error(`${R}: ${c} at ${i + 1} is no word the rules compare with (${[...w]})`);
      return c.startsWith('"') ? JSON.parse(c) as string : c;
    });
    const id = `${R}:${sha(JSON.stringify([R, cells])).slice(0, 32)}`;
    cells.forEach((t, i) => facts.push(fact(id, `row:${R}#${i + 1}`, t, prefix)));
  }
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(`${out}/rows.jsonl`, facts.map((f) => JSON.stringify(f)).join('\n') + '\n');
  console.error(`${facts.length} row cells`);
}

const [verb, prefix, ...rest] = process.argv.slice(2);
const flag = (n: string) => { const i = rest.indexOf(n); return i < 0 ? undefined : rest.splice(i, 2)[1]; };
if (verb === 'rows') { const cut = rest.indexOf('--'); rows(prefix!, rest[0]!, rest.slice(1, cut), rest.slice(cut + 1)); }
else if (verb === 'sync') { const ex = flag('--executor'); await sync(prefix!, rest[0]!, rest.slice(1), ex); }
else if (verb === 'watch') { const ex = flag('--executor'); await watch(prefix!, rest[0]!, rest.slice(1), ex); }
else if (verb === 'edit') { const add = flag('--add'), drop = flag('--drop'); await edit(prefix!, rest[0]!, rest[1]!, add, drop); }
else if (verb === 'to-git') await toGit(prefix!, rest[0]!, rest.includes('--push'));
else { console.error('library.ts rows|sync|edit|to-git PREFIX ... (see the header)'); process.exit(2); }
