// Hooks (r_hooks): an event from outside becomes the node's facts, and what it
// starts is a rule's business (an intent to an executor, r_intent_loop).
//
// A hook is set up on the node's disk, never by a fact (its secret must not be
// readable): <data>/hooks/<name>.json is
//   {"secret": "<shared with the sender>", "keep": ["ref", "after", "repository.full_name"]}
// POST /hook/<name>, signed X-Hub-Signature-256: sha256=<hex HMAC-SHA256 of the
// body by the secret> (GitHub's form, which any sender can make: a timer, a
// script), becomes one batch the node signs in its own book, perspective
// hook:<name>, the event E = "hook:<name>:<delivery id>":
//   {source: E, relation: "hook:<name>", target: <X-GitHub-Event, or "event">}
//   {source: E, relation: "hook:<path>", target: <value>}   each kept path of the JSON body that holds a string or a number
// Time is a hook too: a timer that POSTs {"at": "..."} to /hook/tick, signed the same way.
// A rule reads them like any facts:
//   intent(Sha, "scanner.example.org", "rescan", Sha) :- edge(F, E, "hook:rofl", "push"), edge(G, E, "hook:after", Sha).
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Refusal, type Fact } from './facts.ts';

const NAME = /^[a-z0-9][a-z0-9_-]{0,63}$/;

interface Hook { secret: string; keep: string[] }

function hookOf(dataDir: string, name: string): Hook {
  if (!NAME.test(name)) throw new Refusal(404, 'not_found', `no hook ${name}`);
  let h: Hook;
  try { h = JSON.parse(fs.readFileSync(path.join(dataDir, 'hooks', `${name}.json`), 'utf8')) as Hook; } catch {
    throw new Refusal(404, 'not_found', `no hook ${name}`);
  }
  if (typeof h.secret !== 'string' || h.secret.length < 16 || !Array.isArray(h.keep)) throw new Refusal(500, 'bad_hook', `hook ${name} is set up wrong: {secret: at least 16 characters, keep: [paths]}`);
  return h;
}

/** The facts of one delivery, or a refusal: no such hook (404), a signature that does not match (401), a body that is no JSON (400). */
export function hookFacts(dataDir: string, name: string, headers: Record<string, string | string[] | undefined>, body: Buffer): Fact[] {
  const h = hookOf(dataDir, name);
  const sig = String(headers['x-hub-signature-256'] ?? '');
  const want = `sha256=${crypto.createHmac('sha256', h.secret).update(body).digest('hex')}`;
  if (sig.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) {
    throw new Refusal(401, 'bad_signature', 'X-Hub-Signature-256 does not match the hook\'s secret');
  }
  let j: unknown;
  try { j = JSON.parse(body.toString('utf8')); } catch { throw new Refusal(400, 'bad_body', 'a hook\'s body is JSON'); }
  const delivery = String(headers['x-github-delivery'] ?? crypto.createHash('sha256').update(body).digest('hex').slice(0, 32));
  const E = `hook:${name}:${delivery}`;
  const P = `hook:${name}`;
  const out: Fact[] = [{ source: E, relation: P, target: String(headers['x-github-event'] ?? 'event'), perspective: P, confidence: 1 }];
  for (const k of h.keep) {
    const v = k.split('.').reduce<unknown>((o, s) => (o !== null && typeof o === 'object' ? (o as Record<string, unknown>)[s] : undefined), j);
    if ((typeof v === 'string' && v !== '') || typeof v === 'number') out.push({ source: E, relation: `hook:${k}`, target: String(v), perspective: P, confidence: 1 });
  }
  return out;
}
