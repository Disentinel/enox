// HTTP, GENERATED from the operation table (src/ops.ts): POST /op/<name> for
// every operation that is not local-only, each op's wire alias, and the MCP
// transport at /mcp — and, behind a public URL, the OAuth routes of
// src/oauth.ts. There is no other route. JSON in, JSON out; a refusal is
// {error: <reason>, message, ...detail} with the refusal's status.
//
// Who is calling: an RFC 9421 signature (any identity), or the operator's
// bearer token (the node's own identity), or at /mcp an OAuth access token
// (the node's own identity, through a grant), or nobody. A credential that is
// present but wrong is a 401, never an anonymous call.
import * as crypto from 'node:crypto';
import * as http from 'node:http';
import { Refusal } from './facts.ts';
import { hookFacts } from './hooks.ts';
import { handleRpc } from './mcp.ts';
import { serveOAuth } from './oauth.ts';
import { callOp, isLocal, OPS, viewQuery, type Ctx, type Op } from './ops.ts';
import type { FktsNode } from './node.ts';
import type { Frame, Sink } from './subscribe.ts';
import { VIEW_HEADERS, VIEW_PAGE } from './view.ts';
import { linkOf } from './viewlink.ts';

const MAX_BODY = 16 * 1024 * 1024;

function send(res: http.ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}): void {
  const text = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(text), ...headers });
  res.end(text);
}

function readRaw(req: http.IncomingMessage): Promise<Buffer> {
  return new Promise((ok, no) => {
    const parts: Buffer[] = [];
    let n = 0;
    req.on('data', (b: Buffer) => {
      n += b.length;
      if (n > MAX_BODY) { no(new Refusal(413, 'too_large', `a body is at most ${MAX_BODY} bytes`)); req.destroy(); return; }
      parts.push(b);
    });
    req.on('end', () => ok(Buffer.concat(parts)));
    req.on('error', no);
  });
}

function json(raw: Buffer): unknown {
  if (raw.length === 0) return {};
  try { return JSON.parse(raw.toString('utf8')); } catch { throw new Refusal(400, 'malformed_body', 'the body is not JSON'); }
}

const LOOPBACK = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];

/** The URIs a request may have been signed for (RFC 9421 @target-uri): only
 *  the node's own addresses. Without a public URL, the Host it was sent to.
 *  With one (behind a proxy), that origin — never the scheme or Host a proxy
 *  hands us — and, for a request from this machine that arrived on a
 *  loopback socket, not through a proxy, and names that socket's own address,
 *  the local origin too:
 *  the host's own tools sign for 127.0.0.1:<port> (r_public_url_local). */
export function targetsOf(node: FktsNode, req: http.IncomingMessage): string[] {
  const p = req.url ?? '/';
  if (!node.publicUrl) return [`http://${req.headers.host}${p}`];
  const out = [`${node.publicUrl}${p}`];
  const s = req.socket;
  const host = (req.headers.host ?? '').toLowerCase();
  const proxied = Object.keys(req.headers).some((h) => h === 'forwarded' || h.startsWith('x-forwarded-'));
  if (!proxied && LOOPBACK.includes(s.localAddress ?? '') && LOOPBACK.includes(s.remoteAddress ?? '')
    && [`127.0.0.1:${s.localPort}`, `localhost:${s.localPort}`, `[::1]:${s.localPort}`].includes(host)) out.push(`http://${host}${p}`);
  return out;
}

/** Who is calling. At /mcp (`mcp`), a bearer token may also be an OAuth
 *  access token minted for this node's /mcp: it acts as the node's own
 *  identity through its grant (r_mcp_oauth). Nowhere else. */
export function callerOf(node: FktsNode, method: string, target: string | readonly string[], headers: http.IncomingHttpHeaders, raw: Buffer | null, mcp = false): string | null {
  const auth = headers.authorization;
  if (linkOf(auth) !== null) throw new Refusal(401, 'bad_view_link', 'a view link opens only the view it names, at GET /view/<owner>/<name>');
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    const presented = auth.slice('Bearer '.length).trim();
    const given = Buffer.from(presented);
    const want = Buffer.from(node.operatorToken());
    const operator = given.length === want.length && crypto.timingSafeEqual(given, want);
    if (!node.identity || !(operator || (mcp && node.oauth.admits(presented)))) {
      throw new Refusal(401, 'bad_token', 'the bearer token is not this node\'s operator token or a live token for its MCP endpoint');
    }
    return node.identity.name;
  }
  return node.authenticate(method, target, headers, raw);
}

/** The OAuth client an /mcp bearer token was issued to (its approved name),
 *  or null: the operator token, a signature, or nobody (r_claimed_author). */
function clientOf(node: FktsNode, headers: http.IncomingHttpHeaders): string | null {
  const auth = headers.authorization;
  return typeof auth === 'string' && auth.startsWith('Bearer ') ? node.oauth.clientOf(auth.slice('Bearer '.length).trim()) : null;
}

/** The OAuth grant an /mcp bearer token belongs to: the session whose
 *  identity signs its writes (r_session_identity); null for any other caller. */
function sessionOf(node: FktsNode, headers: http.IncomingHttpHeaders): string | null {
  const auth = headers.authorization;
  return typeof auth === 'string' && auth.startsWith('Bearer ') ? node.oauth.grantOf(auth.slice('Bearer '.length).trim()) : null;
}

/** Match an op's alias path; `:x` segments become args. */
function matchAlias(op: Op, method: string, path: string): Record<string, string> | null {
  if (!op.http || op.http.method !== method) return null;
  const want = op.http.path.split('/');
  const got = path.split('/');
  if (want.length !== got.length) return null;
  const args: Record<string, string> = {};
  for (let i = 0; i < want.length; i++) {
    if (want[i]!.startsWith(':')) args[want[i]!.slice(1)] = decodeURIComponent(got[i]!);
    else if (want[i] !== got[i]) return null;
  }
  return args;
}

export function createServer(node: FktsNode): http.Server {
  const network = OPS.filter((o) => !isLocal(o));
  // Open event streams end when the server closes: a subscriber never holds it open.
  const streams = new Set<http.ServerResponse>();
  const server = http.createServer(async (req, res) => {
    try {
      // Routed on the request's own path: one that a URL parser would read
      // otherwise — `//host/…` or `/\host/…` (a host), `.` or `..` segments,
      // percent-encoded or not — is refused, never routed as the path it
      // normalises to (a page served at //evil/view/… would read its stream
      // from evil).
      const rawUrl = req.url ?? '/';
      const url = new URL(rawUrl, 'http://local');
      if (!rawUrl.startsWith('/') || url.host !== 'local' || url.pathname !== rawUrl.split('?')[0]) {
        return send(res, 400, { error: 'bad_path', message: 'a request path is one absolute path: no leading //, no backslash, no "." or ".." segment' });
      }
      const p = url.pathname;
      const method = req.method ?? 'GET';
      const target = targetsOf(node, req);
      const raw = method === 'POST' ? await readRaw(req) : null;
      const ctx = (caller: string | null, agent: string | null = null, session: string | null = null): Ctx => ({
        node, caller, dataDir: null, now: () => Date.now(), agent, session,
        call: (op, args) => callOp(op, args, ctx(caller, agent, session), 'network'),
      });

      if (node.publicUrl && serveOAuth(node.oauth, req, res, url, raw)) return;

      if (p === '/mcp') {
        if (method !== 'POST') return send(res, 405, { error: 'method_not_allowed', message: 'POST JSON-RPC; no SSE stream is offered' });
        // Behind a public URL, /mcp answers only a proven caller; the 401 says
        // where to get a token (RFC 9728), so a hosted client can start OAuth.
        let caller: string | null;
        try { caller = callerOf(node, method, target, req.headers, raw, true); } catch (e) {
          if (e instanceof Refusal && e.status === 401 && node.publicUrl) {
            return send(res, 401, { error: e.reason, message: e.message }, { 'www-authenticate': node.oauth.challenge(true) });
          }
          throw e;
        }
        if (caller === null && node.publicUrl) {
          return send(res, 401, { error: 'unauthenticated', message: 'this endpoint needs a bearer token or a signed request' }, { 'www-authenticate': node.oauth.challenge(false) });
        }
        let msg: unknown;
        try { msg = JSON.parse(raw!.toString('utf8')); } catch {
          return send(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } });
        }
        const agent = clientOf(node, req.headers);
        const session = sessionOf(node, req.headers);
        const replies = (await Promise.all((Array.isArray(msg) ? msg : [msg]).map((m) => handleRpc(ctx(caller, agent, session), m, 'network')))).filter((r) => r !== null);
        if (replies.length === 0) { res.writeHead(202).end(); return; }
        return send(res, 200, Array.isArray(msg) ? replies : replies[0]);
      }

      // An event from outside (src/hooks.ts): proven by its hook's secret, it becomes the node's own facts.
      if (p.startsWith('/hook/')) {
        if (method !== 'POST') return send(res, 405, { error: 'method_not_allowed', message: 'a hook is POSTed' });
        const facts = hookFacts(node.dataDir, p.slice('/hook/'.length), req.headers, raw!);
        const r = await node.signAsSelf(facts);
        return send(res, 202, { admitted: !r.held, facts: facts.length, digest: r.receipt.digest });
      }

      let op: Op | undefined;
      let args: Record<string, unknown> = {};
      if (method === 'POST' && p.startsWith('/op/')) {
        op = network.find((o) => o.name === p.slice('/op/'.length));
        if (op) args = json(raw!) as Record<string, unknown>;
      } else {
        for (const o of network) {
          const m = matchAlias(o, method, p);
          if (!m) continue;
          op = o;
          if (method === 'GET') for (const [k, v] of url.searchParams) args[k] = v;
          const body = raw && raw.length ? json(raw) : {};
          args = { ...(o.http!.body ? { [o.http!.body]: body } : body as Record<string, unknown>), ...args, ...m };
          break;
        }
      }
      if (!op) return send(res, 404, { error: 'not_found', message: `${method} ${p}` });
      // A view link (src/viewlink.ts) is a caller only on the stream of the view it names.
      const token = linkOf(req.headers.authorization);
      const accept = String(req.headers.accept ?? '');
      const alias = op.stream && method === 'GET' && !p.startsWith('/op/');
      if (token !== null && !(alias && op.name === 'view' && !accept.includes('text/html') && accept.includes('text/event-stream'))) {
        callerOf(node, method, target, req.headers, raw);
      }
      // A subscription's alias (r_subscribe): its page, or its stream, by what the reader accepts.
      if (alias) {
        if (op.stream!.page && accept.includes('text/html')) {
          res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...VIEW_HEADERS });
          res.end(VIEW_PAGE);
          return;
        }
        if (accept.includes('text/event-stream')) {
          if (token !== null) {
            return await stream(req, res, streams, async (sink, over) => {
              const l = await node.subscribeLink(token, String(args.owner), String(args.name), sink, over);
              return { close: l.close, exp: l.claims.exp };
            }, node);
          }
          const caller = callerOf(node, method, target, req.headers, raw);
          const query = op.name === 'view' ? await viewQuery(node, args, caller) : String(args.query ?? '');
          return await stream(req, res, streams, async (sink) => ({ close: await node.subscribe(query, caller, sink) }), node);
        }
      }
      const caller = callerOf(node, method, target, req.headers, raw);
      const result = await callOp(op.name, args, ctx(caller), 'network');
      return send(res, op.http && !p.startsWith('/op/') ? op.http.status ?? 200 : 200, result);
    } catch (e) {
      if (e instanceof Refusal) return send(res, e.status, { error: e.reason, message: e.message, ...e.detail });
      if (res.headersSent) { res.end(); return; }
      return send(res, 500, { error: 'internal', message: (e as Error).message });
    }
  });
  const close = server.close.bind(server);
  server.close = ((cb?: (err?: Error) => void) => { for (const r of streams) r.end(); return close(cb); }) as typeof server.close;
  return server;
}

/** One subscription as server-sent events: `event: full|delta|refused`,
 *  `data:` the frame as JSON (src/subscribe.ts). A refusal before the first
 *  frame is an ordinary JSON error with its status. `open` starts it with the
 *  sink and a call that ends it with a reason; a link's stream also ends at
 *  the link's `exp`. */
async function stream(req: http.IncomingMessage, res: http.ServerResponse, streams: Set<http.ServerResponse>,
  open: (sink: Sink, over: (error: string, message: string) => void) => Promise<{ close: () => Promise<void>; exp?: number }>, node: FktsNode): Promise<void> {
  let started = false;
  const held: Frame[] = [];
  const write = (f: Frame) => {
    if (res.writableEnded) return;
    res.write(`event: ${f.kind}\ndata: ${JSON.stringify(f)}\n\n`);
    if (f.kind === 'refused') res.end();
  };
  const deliver = (f: Frame) => { if (started) write(f); else held.push(f); };
  const over = (error: string, message: string) => deliver({ kind: 'refused', head: null, cause: null, error, message });
  const sub = await open(deliver, over);
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
  started = true;
  for (const f of held.splice(0)) write(f);
  streams.add(res);
  let t: NodeJS.Timeout | null = null;
  if (sub.exp !== undefined) {
    t = setTimeout(() => over('link_expired', 'the view link has expired'), Math.max(0, sub.exp * 1000 - node.clockMs()));
    t.unref();
  }
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    streams.delete(res);
    if (t) clearTimeout(t);
    void sub.close().catch(() => {});
  };
  req.on('close', close);
  res.on('close', close);
  if (res.writableEnded) close();
}

export function listen(server: http.Server, port: number, host = '127.0.0.1'): Promise<string> {
  return new Promise((ok, no) => {
    server.once('error', no);
    server.listen(port, host, () => {
      const a = server.address() as { port: number };
      ok(`http://${host}:${a.port}`);
    });
  });
}
