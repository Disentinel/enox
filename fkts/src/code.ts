// CODE: a node's questions over a directory of JS/TS code, kept answered as the code changes.
//
// The directory is a world of the engine (Disentinel/rofl docs/cli.md, *A world file*): the JS model, the directory it
// scans and the owner's own rules, asked by `rofl ask`. The engine scans the files, keeps the world on disk and live
// in memory, and takes an edited, a new or a removed file by delta; nothing of that is done here. What is done here:
// the answers are published as the owner's facts (Answers), so a view on the node shows them and a subscriber gets
// what moved.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { DEFAULT_ROFL_BIN } from './engine.ts';
import { decodeCell, roflString, type Fact } from './facts.ts';

export const ROW = 'row:';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

/** The rule that reads a relation's rows back from the facts `book` publishes, by their current assertion. */
export function decodeRule(rel: string, arity: number, book: string): string {
  const vars = Array.from({ length: arity }, (_, i) => `A${i}`);
  const reads = vars.map((v, i) => `edge[${book}](F${i}, T, ${roflString(`${ROW}${rel}#${i + 1}`)}, ${v}), asserted[${book}](F${i}, P${i}, C${i}, S${i}), C${i} > 0`);
  return `${rel}(${vars.join(', ')}) :- ${reads.join(', ')}.`;
}

/** A row's facts: the same row, the same facts. */
export function rowFacts(rel: string, cells: string[], confidence: number): Fact[] {
  const id = `${rel}:${sha(JSON.stringify([rel, cells])).slice(0, 32)}`;
  return cells.map((c, i) => {
    if (c.trim() === '') throw new Error(`${rel}: a blank cell at ${i + 1} cannot be published (a fact's target is never blank)`);
    return { source: id, relation: `${ROW}${rel}#${i + 1}`, target: c, perspective: 'answers', confidence };
  });
}

/** What a step published: the rows that came and went, and how long the engine and the publishing took. */
export interface Published { added: number; removed: number; facts: number; ms: { engine: number; publish: number } }

/** The answers to one question, as the owner's signed facts: each step publishes the rows that came and re-asserts at
 *  confidence 0 those that went. */
export class Answers {
  private readonly rel: string;
  private readonly publish: (facts: Fact[]) => Promise<void>;
  private readonly batch: number;
  private held = new Map<string, string[]>();

  constructor(rel: string, publish: (facts: Fact[]) => Promise<void>, batch = 20_000) { this.rel = rel; this.publish = publish; this.batch = batch; }

  async step(rows: string[][], engine: number): Promise<Published> {
    const t0 = performance.now();
    const now = new Map(rows.map((r) => [JSON.stringify(r), r]));
    const facts: Fact[] = [];
    let added = 0, removed = 0;
    for (const [k, r] of now) if (!this.held.has(k)) { facts.push(...rowFacts(this.rel, r, 1)); added++; }
    for (const [k, r] of this.held) if (!now.has(k)) { facts.push(...rowFacts(this.rel, r, 0)); removed++; }
    for (let i = 0; i < facts.length; i += this.batch) await this.publish(facts.slice(i, i + this.batch));
    this.held = now;
    return { added, removed, facts: facts.length, ms: { engine, publish: performance.now() - t0 } };
  }
}

/** A question: one positive literal, `rel(Args)`. */
export function questionOf(lit: string): { rel: string; arity: number } {
  const m = /^\s*([a-z][A-Za-z0-9_]*)\s*\(([\s\S]*)\)\s*$/.exec(lit);
  if (!m) throw new Error(`a question is one literal, rel(Args): ${lit}`);
  const arity = m[2]!.trim() === '' ? 0 : m[2]!.split(',').length;
  return { rel: m[1]!, arity };
}

export interface CodeOptions {
  /** The owner's rules beside the JS model: `.rofl` files. */
  rules?: string[];
  /** The questions kept answered, one literal each, of different relations. */
  asks: string[];
  /** How the answers are published, as the owner's facts. */
  publish: (facts: Fact[]) => Promise<void>;
  /** The owner's book, which the rule reading the answers back names. */
  book: string;
  /** Where the world file and the worlds the engine keeps are; a directory of the same code opens its kept world. */
  dir: string;
  bin?: string;
}

/** The files a scan of JS reads: its sources, and what tells where an import leads. */
const READ = /\.([mc]?[jt]sx?|json)$/;

export class CodeWorld {
  readonly root: string;
  private readonly dir: string;
  private readonly env: NodeJS.ProcessEnv;
  private readonly answers: { lit: string; a: Answers }[];
  private queue: Promise<unknown> = Promise.resolve();

  private constructor(root: string, o: CodeOptions) {
    this.root = root;
    this.dir = o.dir;
    this.answers = o.asks.map((lit) => ({ lit, a: new Answers(questionOf(lit).rel, o.publish) }));
    const bin = path.join(o.dir, 'bin');
    fs.mkdirSync(bin, { recursive: true });
    // (the world's scanner is called as `rofl scan`: by the engine that asks, and by no other on the PATH)
    fs.rmSync(path.join(bin, 'rofl'), { force: true });
    fs.symlinkSync(path.resolve(o.bin ?? DEFAULT_ROFL_BIN), path.join(bin, 'rofl'));
    this.env = { ...process.env, PATH: `${bin}${path.delimiter}${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH ?? ''}`, XDG_CACHE_HOME: o.dir };
    fs.writeFileSync(path.join(o.dir, 'code.world.rofl'), ['uses(js).', `scan_root(js, ${roflString(root)}).`,
      ...(o.rules ?? []).map((r) => `loads(${roflString(path.resolve(r))}).`)].join('\n') + '\n');
  }

  /** Stand it up over the code at `root`, publish the rule that reads the answers back and the first answers. */
  static async start(root: string, o: CodeOptions): Promise<{ world: CodeWorld; published: Published[] }> {
    const asked = o.asks.map(questionOf);
    if (new Set(asked.map((q) => q.rel)).size !== asked.length) throw new Error('two questions of one relation: ask each relation once');
    const w = new CodeWorld(root, o);
    const published = await w.refresh();
    await o.publish(asked.map((q) => ({ source: `answers:${q.rel}`, relation: 'fkts:rule', target: decodeRule(q.rel, q.arity, o.book), perspective: 'rules', confidence: 1 })));
    return { world: w, published };
  }

  /** The questions asked of the code as it is on disk now; the answers that moved are published. One at a time. */
  refresh(): Promise<Published[]> {
    const r = this.queue.then(async () => {
      const out: Published[] = [];
      for (const { lit, a } of this.answers) {
        const t0 = performance.now();
        const rows = await this.rows(lit);
        out.push(await a.step(rows, performance.now() - t0));
      }
      return out;
    });
    this.queue = r.catch(() => {});
    return r;
  }

  private async rows(lit: string): Promise<string[][]> {
    const said = await this.rofl(['ask', '--json', lit, 'code.world.rofl']);
    let r: { ok: boolean; rows?: string[][]; partial?: boolean };
    try { r = JSON.parse(said.out); } catch { throw new Error(`${lit}: ${said.err.trim() || `rofl exited with ${said.code}`}`); }
    if (!r.ok || r.partial || !r.rows) throw new Error(`${lit}: ${r.partial ? 'answered in part only: ' : ''}${said.err.trim()}`);
    return r.rows.map((row) => row.map((t) => String(decodeCell(t))));
  }

  private rofl(args: string[]): Promise<{ code: number | string; out: string; err: string }> {
    return new Promise((done) => {
      execFile(path.join(this.dir, 'bin/rofl'), args, { cwd: this.dir, env: this.env, maxBuffer: 1 << 30 },
        (e, out, err) => done({ code: e?.code ?? 0, out, err: err || (e?.message ?? '') }));
    });
  }

  /** Follow the directory: what is written or removed under it is asked about once it has been still for `ms`. */
  watch(say: (r: Published[] | Error) => void, ms = 300): fs.FSWatcher {
    let due: NodeJS.Timeout | undefined;
    return fs.watch(this.root, { recursive: true }, (_e, name) => {
      if (!name || !READ.test(name) || name.split(path.sep).includes('node_modules')) return;
      clearTimeout(due);
      due = setTimeout(() => { this.refresh().then(say, say); }, ms);
    });
  }

  /** The live world is lowered; the one kept on disk stays for the next start. */
  async close(): Promise<void> {
    await this.queue;
    await this.rofl(['down']);
  }
}
