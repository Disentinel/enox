#!/usr/bin/env -S node --experimental-strip-types --no-warnings --max-old-space-size=1024
// fkts — the CLI, GENERATED from the operation table (src/ops.ts):
//
//   fkts <operation> [--<property> <value>]... [positional...]
//
// every operation is a subcommand and its flags are its schema's properties.
// Operations that are not local-only are sent to the node at --url as
// POST /op/<name>, signed as this machine's identity; local-only operations
// run here. Beside the operations there are two TRANSPORTS, which are ways to
// run a node, not operations:
//
//   fkts serve [--port P] [--host H] [--public-url U] [--freshness S]
//                  [--checkpoint-window S] [--backup-to DIR --backup-every S]
//   fkts stdio                             MCP over stdin/stdout, no server
//   fkts code DIR --ask 'rel(Args)' [--ask …] [--rules F.rofl[,G.rofl]] [--pods N] [--budget N]
//                                          a running node's questions over the JS/TS code in DIR, kept answered as
//                                          the code changes (src/code.ts)
//
// The recovery code printed ONCE when the identity is created is the only key
// material the CLI ever shows, and `recover` the only operation that takes
// any (r_recovery). --data DIR (FKTS_DATA, default ~/.fkts) is the
// data directory; --url U (FKTS_URL, default http://127.0.0.1:7380) the node.
//
// The memory budget is declared on the #! line (and in `npm run fkts`):
// the node's JavaScript heap is capped at 1 GB, so V8 collects instead of
// growing, and a node past it fails loudly rather than swelling. The engine
// is a separate process; together a node holding 200000 facts stays under
// 1.5 GB resident while idle (r_bounded_memory, test/perf/memory.test.ts).
import * as os from 'node:os';
import * as path from 'node:path';
import { LocalIdentity } from './identity.ts';
import { FktsNode } from './node.ts';
import { backup } from './backup.ts';
import { createServer, listen } from './http.ts';
import { httpCaller } from './client.ts';
import { callOp, createIdentity, isLocal, OP, OPS, type Op } from './ops.ts';
import { serveStdio } from './stdio.ts';
import { alive, DataLock, holderOf, refusal } from './lock.ts';
import { CodeWorld } from './code.ts';
import { bookOf } from './identity.ts';

const GLOBAL = new Set(['data', 'url']);
const SERVE = ['port', 'host', 'public-url', 'freshness', 'checkpoint-window', 'backup-to', 'backup-every', 'name', 'domain-vouch'];

function parse(argv: string[]): { pos: string[]; f: Record<string, string> } {
  const pos: string[] = [];
  const f: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a.startsWith('--')) f[a.slice(2)] = argv[++i] ?? '';
    else pos.push(a);
  }
  return { pos, f };
}

/** A flag's text as the value its schema property wants. */
function coerce(op: Op, key: string, v: string): unknown {
  const p = op.input.properties[key];
  if (!p) throw new Error(`${op.name} takes no --${key}`);
  if (p.type === 'string') return v;
  if (p.type === 'number' || p.type === 'integer') return Number(v);
  if (p.type === 'boolean') return v === 'true';
  try { return JSON.parse(v); } catch { return v; }
}

export function usage(): string {
  const lines = ['usage: fkts <operation> [--flag value]... [--data DIR] [--url URL]', '', 'operations:'];
  for (const o of OPS) {
    const flags = Object.entries(o.input.properties).map(([k, p]) => ` --${k} <${p.type ?? 'json'}>`).join('');
    const where = isLocal(o) ? ` [local: ${(o.access as { local: string }).local}]` : '';
    lines.push(`  ${o.name}${flags}  — ${o.description}${where}`);
  }
  lines.push('', 'transports:', `  serve${SERVE.map((k) => ` [--${k}]`).join('')}`, '  stdio', "  code DIR --ask 'rel(Args)' [--ask …] [--rules F.rofl[,G.rofl]]");
  return lines.join('\n');
}

async function serve(data: string, f: Record<string, string>): Promise<number> {
  // The data directory first, before anything in it is read (r_single_writer).
  const lock = DataLock.acquire(data, 'serve');
  if (!LocalIdentity.load(data)) createIdentity(data, f.name);
  const node = await FktsNode.open({
    dataDir: data,
    freshnessSec: f.freshness ? Number(f.freshness) : undefined,
    publicUrl: f['public-url'] ?? process.env.FKTS_PUBLIC_URL,
    checkpointWindowSec: f['checkpoint-window'] ? Number(f['checkpoint-window']) : undefined,
    domainVouch: f['domain-vouch'] === 'on',
  });
  for (const r of node.log.recovered) process.stderr.write(`recovered: ${r}\n`);
  for (const w of node.warnings) process.stderr.write(`WARNING: ${w}\n`);
  const server = createServer(node);
  const at = await listen(server, Number(f.port ?? 7380), f.host ?? '127.0.0.1');
  lock.note(at);
  process.stdout.write(`serving ${node.identity!.name} at ${at}\n`);
  if (f['backup-to']) {
    // A backup on a schedule (r_backup): at most one period of writes is lost.
    const every = Number(f['backup-every'] ?? 3600) * 1000;
    const run = () => backup(data, f['backup-to']!).then(
      (r) => process.stderr.write(`backup: ${r.receipts} receipts to ${r.dir}\n`),
      (e: Error) => process.stderr.write(`backup failed: ${e.message}\n`));
    void run();
    setInterval(run, every).unref();
  }
  const stop = async () => {
    server.close();
    await node.close();
    lock.release();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  return new Promise(() => {}); // runs until signalled
}

/** `fkts code`: the questions over a directory of code, answered by the engine and published through the running
 *  node as its own facts; a file written or removed under the directory is taken as an edit. */
async function code(data: string, url: string, argv: string[]): Promise<number> {
  const asks: string[] = [], rules: string[] = [];
  let dir: string | undefined, pods = 0, budget: number | undefined;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!, v = () => argv[++i] ?? '';
    if (a === '--ask') asks.push(v());
    else if (a === '--rules') rules.push(...v().split(',').filter(Boolean));
    else if (a === '--pods') pods = Number(v());
    else if (a === '--budget') budget = Number(v());
    else if (!a.startsWith('--')) dir = a;
    else v();
  }
  if (!dir || asks.length === 0) { process.stderr.write("usage: fkts code DIR --ask 'rel(Args)' [--ask …] [--rules F.rofl[,G.rofl]]\n"); return 2; }
  const me = LocalIdentity.load(data);
  if (!me) { process.stderr.write(`fkts code: no identity in ${data}: run init and serve first\n`); return 2; }
  const node = httpCaller(url, me);
  const t0 = performance.now();
  const { world, published } = await CodeWorld.start(path.resolve(dir), {
    asks, rules, pods, ...(budget ? { budget } : {}), book: bookOf(me.name),
    publish: async (facts) => { if (facts.length) await node('assert', { facts }); },
  });
  const said = (p: { added: number; removed: number; by: string }[]) => p.map((x, i) => `${asks[i]}: +${x.added} -${x.removed} (${x.by})`).join('; ');
  process.stdout.write(`${world.files.length} files of ${dir} answered in ${((performance.now() - t0) / 1000).toFixed(1)} s: ${said(published)}\n`);
  world.watch((file, r) => process.stdout.write(r instanceof Error ? `${file}: ${r.message}\n` : `${file}: ${said(r.published)} in ${(r.published[0]!.ms.engine / 1000).toFixed(1)} s\n`));
  const stop = async () => { await world.close(); process.exit(0); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  return new Promise(() => {}); // runs until signalled
}

async function main(argv: string[]): Promise<number> {
  const [cmd, ...rest] = argv;
  const { pos, f } = parse(rest);
  const data = f.data ?? process.env.FKTS_DATA ?? path.join(os.homedir(), '.fkts');
  const url = (f.url ?? process.env.FKTS_URL ?? 'http://127.0.0.1:7380').replace(/\/$/, '');
  if (cmd === undefined || cmd === '--help' || cmd === 'help') { process.stdout.write(`${usage()}\n`); return 0; }
  if (cmd === 'serve') return serve(data, f);
  if (cmd === 'stdio') return serveStdio(data);
  if (cmd === 'code') return code(data, url, rest);

  const op = OP.get(cmd);
  if (!op) { process.stderr.write(`fkts: unknown operation ${cmd}\n${usage()}\n`); return 2; }
  if (f.help !== undefined || pos[0] === '--help') { process.stdout.write(`${usage()}\n`); return 0; }
  const args: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(f)) if (!GLOBAL.has(k)) args[k] = coerce(op, k, v);
  (op.positional ?? []).forEach((k, i) => { if (pos[i] !== undefined && args[k] === undefined) args[k] = coerce(op, k, pos[i]!); });

  // A local operation that signs owns the data directory while it runs
  // (r_single_writer) — or, when a serve owns it and this op talks to that
  // serve's URL, goes through it: the op writes nothing in the directory, and
  // the serve signs its batches (the `assert` op). The op itself then signs
  // only its requests, to authenticate as this machine.
  let lock: DataLock | null = null;
  if (op.signs) {
    const h = holderOf(data);
    const through = h !== null && alive(h) && h.url !== undefined && new URL(h.url).origin === new URL(url).origin;
    // Only the holder signs: what it does not sign for us (a key change, a
    // checkpoint) waits until it has stopped.
    if (through && op.alone) throw refusal(data, h!);
    if (!through) lock = DataLock.acquire(data, `fkts ${op.name}`);
  }
  try {
    return await runOp(op, args, data, url);
  } finally { lock?.release(); }
}

async function runOp(op: Op, args: Record<string, unknown>, data: string, url: string): Promise<number> {
  const me = LocalIdentity.load(data) ?? undefined;
  const remote = httpCaller(url, me);
  const result = isLocal(op)
    ? await callOp(op.name, args, { node: null, caller: me?.name ?? null, dataDir: data, now: Date.now, call: remote, url }, 'local')
    : await remote(op.name, args);
  process.stdout.write(`${op.say ? op.say(result) : op.text ? op.text(result) : JSON.stringify(result, null, 2)}\n`);
  return 0;
}

// Exit once what was written has left: a pipe takes 64 KB at a time, and an exit before it drains cuts the answer.
const exit = (code: number) => process.stdout.write('', () => process.stderr.write('', () => process.exit(code)));
main(process.argv.slice(2)).then(exit, (e: Error) => {
  process.stderr.write(`fkts: ${e.message}\n`);
  exit(1);
});
