// An engine at its memory wall refuses every operation; the node says so
// (503 engine_out_of_memory, health) instead of blaming the question (r_engine_memory_wall).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { DEFAULT_ROFL_BIN } from '../src/engine.ts';
import { batch, fact, get, post, start, tmpDir } from './helpers.ts';

test('an engine at its memory wall: 503 engine_out_of_memory and a health warning, never bad_query; answers again once memory is freed', async () => {
  const dir = tmpDir('memwall');
  const flag = path.join(dir, 'wall');
  process.env.FKTS_REAL_ROFL = DEFAULT_ROFL_BIN;
  process.env.FKTS_MEMWALL = flag;
  const n = await start(dir, 'node-a', { bin: path.join(import.meta.dirname, 'memwall-rofl.mjs') });
  try {
    assert.equal((await post(n.url, '/batches', batch(n.me, [fact('alice', 'knows', 'bob')], null, new Date(n.clock.t).toISOString()))).status, 201);
    const ask = (q: string) => post(n.url, '/ask', { query: q });
    assert.equal((await ask('edge(F, S, "knows", T)')).body.rows instanceof Array, true);

    fs.writeFileSync(flag, '');
    for (const q of ['edge(F, S, "knows", T)', 'derived_thing(X)']) {
      const r = await ask(q);
      assert.equal(r.status, 503, q);
      assert.equal(r.body.error, 'engine_out_of_memory', q);
    }
    const paged = await post(n.url, '/ask', { query: 'edge(F, S, "knows", T)', limit: 2 });
    assert.equal(paged.body.error, 'engine_out_of_memory');
    assert.equal(paged.status, 503);
    const h = (await get(n.url, '/health')).body;
    assert.equal(typeof (h.engine as Record<string, unknown>).memory_full_since, 'string');
    assert.ok((h.warnings as string[]).some((w) => w.startsWith('ENGINE AT ITS MEMORY WALL')));

    fs.rmSync(flag);
    const r = await ask('edge(F, S, "knows", T)');
    assert.equal(r.status, 200);
    assert.equal((r.body.rows as unknown[]).length, 1);
    const h2 = (await get(n.url, '/health')).body;
    assert.equal((h2.engine as Record<string, unknown>).memory_full_since, undefined);
    assert.ok(!(h2.warnings as string[]).some((w) => w.startsWith('ENGINE AT ITS MEMORY WALL')));
  } finally {
    await n.stop();
  }
});
