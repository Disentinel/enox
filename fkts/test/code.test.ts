// CODE (src/code.ts): the owner's questions over a directory of code, under the JS model and the owner's own rules;
// after the start, an edit, a new file and a deletion every question's published rows equal those of the code scanned
// anew and evaluated whole.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { CodeWorld } from '../src/code.ts';
import { DEFAULT_ROFL_BIN } from '../src/engine.ts';
import { decodeCell, type Fact } from '../src/facts.ts';
import { tmpDir } from './helpers.ts';

const CORPUS: Record<string, string> = {
  'lib/a.ts': 'export function f() { return 1; }\nexport function g() { return 2; }\n',
  'lib/b.ts': "export * from './a';\nexport function hb() { return 3; }\n",
  'app/d.ts': "import { f } from '../lib/b';\nexport default function main() { return f(); }\n",
};

test('code: one engine keeps the owner\'s questions answered, its own rules over the JS model\'s, as files change', async () => {
  const root = tmpDir('code-corpus');
  const write = (f: string, t: string) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), t); };
  for (const [f, t] of Object.entries(CORPUS)) write(f, t);
  const mine = path.join(tmpDir('code-rules'), 'mine.rofl');
  fs.writeFileSync(mine, 'api(Name) :- exports_name[code](F, Name, "lib/b.ts").\n');
  // (what is published, as the node would hold it: a row comes at confidence 1 and goes at 0)
  const held = new Map<string, Map<string, string[]>>();
  const publish = async (facts: Fact[]) => {
    for (const f of facts) {
      if (f.relation === 'fkts:rule') continue;
      const [rel, at] = f.relation.slice('row:'.length).split('#');
      const rows = held.get(rel!) ?? new Map<string, string[]>();
      held.set(rel!, rows);
      const row = rows.get(f.source) ?? [];
      row[Number(at) - 1] = f.target;
      if (f.confidence > 0) rows.set(f.source, row); else rows.delete(f.source);
    }
  };
  // (a node of an edited file keeps the id it had, so a scan anew may name it otherwise: rows are compared without ids)
  const seen = (rows: Iterable<string[]>) => [...rows].map((r) => JSON.stringify(r.filter((c) => !/^n[0-9a-f]{16}_/.test(c)))).sort();
  const rows = (rel: string) => seen(held.get(rel)?.values() ?? []);
  // THE ORACLE: a scan of its own to a file of facts, evaluated in a cache of its own.
  const whole = (question: string) => {
    const dir = tmpDir('code-whole');
    const rofl = (...args: string[]) => execFileSync(DEFAULT_ROFL_BIN, args, { cwd: dir, env: { ...process.env, XDG_CACHE_HOME: dir }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    rofl('scan', root, '--out', 'facts.rofl');
    const said = JSON.parse(rofl('ask', '--json', question, '@js', mine, 'facts.rofl')) as { rows: string[][] };
    return seen(said.rows.map((r) => r.map((c) => String(decodeCell(c)))));
  };
  const EXPORTS = 'exports_name(F, Name, File)';
  const { world, published } = await CodeWorld.start(root, { asks: ['api(Name)', EXPORTS], rules: [mine], publish, book: 'b_0000000000000000', dir: tmpDir('code-world') });
  try {
    const check = (names: string[]) => {
      assert.deepEqual(rows('exports_name'), whole(EXPORTS));
      assert.deepEqual(rows('api'), seen(names.map((n) => [n])));
    };
    assert.deepEqual(published.map((p) => [p.added, p.removed])[0], [3, 0]);
    check(['f', 'g', 'hb']);

    write('lib/a.ts', 'export function f() { return 1; }\nexport function h() { return 2; }\n');
    assert.deepEqual((await world.refresh()).map((p) => [p.added, p.removed])[0], [1, 1]);
    check(['f', 'h', 'hb']);

    write('lib/n.ts', 'export function n() { return 4; }\n');
    write('lib/b.ts', "export * from './a';\nexport * from './n';\n");
    await world.refresh();
    check(['f', 'h', 'n']);

    fs.rmSync(path.join(root, 'lib/n.ts'));
    await world.refresh();
    check(['f', 'h']);

    assert.deepEqual((await world.refresh()).map((p) => p.facts), [0, 0], 'nothing moved, nothing published');
  } finally { await world.close(); }
});
