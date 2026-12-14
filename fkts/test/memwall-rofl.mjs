#!/usr/bin/env node
// The real engine behind a switch: while the file $FKTS_MEMWALL exists every
// operation but `close` is refused as `rofl serve` refuses it at its memory wall.
import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as readline from 'node:readline';

const real = spawn(process.env.FKTS_REAL_ROFL, process.argv.slice(2), { stdio: ['pipe', 'inherit', 'inherit'] });
real.on('exit', (code, sig) => process.exit(code ?? (sig ? 1 : 0)));
readline.createInterface({ input: process.stdin }).on('line', (line) => {
  const r = JSON.parse(line);
  if (r.op !== 'close' && fs.existsSync(process.env.FKTS_MEMWALL)) {
    process.stdout.write(`${JSON.stringify({ id: r.id, ok: false, error: `${r.op} refused: the process is at the memory it may use; close a session or give it more memory` })}\n`);
  } else real.stdin.write(`${line}\n`);
});
process.stdin.on('end', () => real.stdin.end());
