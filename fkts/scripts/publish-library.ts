// A ROFL library and its data as FKTS facts: the library's rules (and its own
// facts) as fkts:rule, every data fact as a row (row:REL#i cells), and one rule
// per data relation that reads its rows back with each cell's kind: an integer
// by edge_num, a word the library's rules compare with (up, at_most) as that
// atom, anything else as a string. Every relation gets PREFIX, so no name meets
// the node's own (live, intent).
//   node --experimental-strip-types fkts/scripts/publish-library.ts PREFIX OUTDIR LIBRARY.rofl... -- DATA.rofl...
// The rows and the rules go in one identity's book: publish both with it
// (`fkts publish --file OUTDIR/rows.jsonl`, then rules.jsonl).
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';

const [prefix, out, ...rest] = process.argv.slice(2);
const cut = rest.indexOf('--');
const libs = rest.slice(0, cut), data = rest.slice(cut + 1);
const AGG = new Set(['min', 'max', 'count', 'sum', 'concat', 'str_sub', 'str_len', 'str_char', 'abs']);

function clauses(text: string): string[] {
  const res: string[] = []; let cur = '', inStr = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (inStr) { cur += c; if (c === '\\') cur += text[++i] ?? ''; else if (c === '"') inStr = false; continue; }
    if (c === '"') { inStr = true; cur += c; continue; }
    if (c === '-' && text[i + 1] === '-') { while (i < text.length && text[i] !== '\n') i++; cur += ' '; continue; }
    cur += c;
    if (c === '.' && (i + 1 >= text.length || /\s/.test(text[i + 1]!))) { res.push(cur.trim().replace(/\s+/g, ' ')); cur = ''; }
  }
  return res.filter((c) => c !== '.' && !c.startsWith('?') && c !== '');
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
const FACT = /^([a-z][A-Za-z0-9_]*)\((.*)\)\.$/;

const libClauses = libs.flatMap((f) => clauses(fs.readFileSync(f, 'utf8'))).filter((c) => !/^edb\(/.test(c) && !/^library\(/.test(c));
const dataFacts = data.flatMap((f) => clauses(fs.readFileSync(f, 'utf8'))).filter((c) => !c.includes(':-') && !/^edb\(/.test(c));
const names = new Set<string>();
for (const c of [...libClauses, ...dataFacts]) for (const m of c.replace(/"(?:[^"\\]|\\.)*"/g, '""').matchAll(/(?<![A-Za-z0-9_])([a-z][A-Za-z0-9_]*)\s*\(/g)) if (!AGG.has(m[1]!)) names.add(m[1]!);
const ren = (c: string) => c.replace(/"(?:[^"\\]|\\.)*"|(?<![A-Za-z0-9_])([a-z][A-Za-z0-9_]*)(?=\s*\()/g, (m, n) => (n && names.has(n) ? `${prefix}_${n}` : m));

// The words the rules compare a data column with: rel(.., word, ..) in a body.
const words = new Map<string, Set<string>>();
for (const c of libClauses.filter((c) => c.includes(':-'))) {
  const body = c.slice(c.indexOf(':-') + 2);
  for (const m of body.matchAll(/(?<![A-Za-z0-9_])([a-z][A-Za-z0-9_]*)\(([^()]*)\)/g)) {
    args(m[2]!).forEach((a, i) => { if (/^[a-z][A-Za-z0-9_]*$/.test(a)) { const k = `${m[1]}#${i}`; (words.get(k) ?? words.set(k, new Set()).get(k)!).add(a); } });
  }
}

type Fact = { source: string; relation: string; target: string; perspective: string; confidence: number };
const rows: Fact[] = [];
const shape = new Map<string, { n: number; int: boolean[] }>();
for (const f of dataFacts) {
  const m = FACT.exec(f); if (!m) { console.error('skip', f); continue; }
  const rel = m[1]!, cells = args(m[2]!);
  const s = shape.get(rel) ?? shape.set(rel, { n: cells.length, int: cells.map(() => true) }).get(rel)!;
  if (s.n !== cells.length) throw new Error(`${rel}: arity ${cells.length} vs ${s.n}`);
  const text = cells.map((c, i) => {
    if (!/^-?\d+$/.test(c)) s.int[i] = false;
    const w = words.get(`${rel}#${i}`);
    if (w && /^[a-z]/.test(c) && !w.has(c)) console.error(`${rel}: ${c} at ${i + 1} is no word the rules compare with (${[...w]})`);
    return c.startsWith('"') ? JSON.parse(c) as string : c;
  });
  const R = `${prefix}_${rel}`;
  const id = `${R}:${createHash('sha256').update(JSON.stringify([R, text])).digest('hex').slice(0, 32)}`;
  text.forEach((t, i) => rows.push({ source: id, relation: `row:${R}#${i + 1}`, target: t, perspective: prefix!, confidence: 1 }));
}
const rules: Fact[] = [];
const rule = (key: string, text: string) => rules.push({ source: `${prefix}:${key}`, relation: 'fkts:rule', target: text, perspective: `${prefix}-rules`, confidence: 1 });
for (const [rel, s] of shape) {
  const R = `${prefix}_${rel}`;
  const ws = Array.from({ length: s.n }, (_, i) => [...(words.get(`${rel}#${i}`) ?? [])]);
  // one rule per choice of word in the word columns (most have none)
  const combos = ws.reduce<string[][]>((acc, w) => acc.flatMap((a) => (w.length ? w.map((x) => [...a, x]) : [[...a, '']])), [[]]);
  combos.forEach((combo, k) => {
    const head: string[] = [], body: string[] = [];
    for (let i = 0; i < s.n; i++) {
      const F = `F${i}`, read = `asserted(${F}, P${i}, C${i}, S${i}), C${i} > 0`;
      if (combo[i]) { head.push(combo[i]!); body.push(`edge(${F}, T, "row:${R}#${i + 1}", "${combo[i]}"), ${read}`); }
      else if (s.int[i]) { head.push(`A${i}`); body.push(`edge_num(${F}, T, "row:${R}#${i + 1}", A${i}), ${read}`); }
      else { head.push(`A${i}`); body.push(`edge(${F}, T, "row:${R}#${i + 1}", A${i}), ${read}`); }
    }
    rule(`rows:${rel}:${k}`, `${R}(${head.join(', ')}) :- ${body.join(', ')}.`);
  });
}
// A row no rule reads back (its relation left the library, or changed its
// arity) is not silence: it is PREFIX_orphan(cell relation).
for (const [rel, s] of shape) for (let i = 1; i <= s.n; i++) rule(`reads:${rel}#${i}`, `${prefix}_read_cell("row:${prefix}_${rel}#${i}").`);
rule('orphan', `${prefix}_orphan(R) :- edge(F, T, R, V), asserted(F, "${prefix}", C, S), C > 0, not ${prefix}_read_cell(R).`);
for (const c of libClauses) rule(`lib:${createHash('sha256').update(ren(c)).digest('hex').slice(0, 16)}`, ren(c));
// What OUTDIR held from the last publish and is gone now is retired (confidence
// 0) in the same files, so the node never keeps a rule the library dropped.
const retire = (file: string, now: Fact[]) => {
  const key = (f: Fact) => JSON.stringify([f.source, f.relation, f.target]);
  const have = new Set(now.map(key));
  const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Fact) : [];
  return old.filter((f) => f.confidence > 0 && !have.has(key(f))).map((f) => ({ ...f, confidence: 0 }));
};
rules.push(...retire(`${out}/rules.jsonl`, rules));
rows.push(...retire(`${out}/rows.jsonl`, rows));
fs.mkdirSync(out!, { recursive: true });
fs.writeFileSync(`${out}/rules.jsonl`, rules.map((f) => JSON.stringify(f)).join('\n') + '\n');
fs.writeFileSync(`${out}/rows.jsonl`, rows.map((f) => JSON.stringify(f)).join('\n') + '\n');
console.error(`${rules.length} rules (${shape.size} relations read from rows), ${rows.length} row cells`);
