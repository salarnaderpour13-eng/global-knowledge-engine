const TOKEN_HASH = "53243fbfe5b4fa16d7a755b5c57489e500617ce3dabda3eb62c022c1cbd8c3ff"; // Legacy gateway credential; retain only during migration.
const FREE_MONTHLY_JOB_LIMIT = 25;
const REGISTRATIONS_PER_IP_PER_DAY = 5;
const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "Content-Type, Authorization, X-GKE-Agent",
  "cache-control": "no-store"
};
const json = (value, status = 200, extraHeaders = {}) => new Response(JSON.stringify(value), {
  status, headers: { ...cors, ...extraHeaders, "content-type": "application/json; charset=utf-8" }
});

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}
function constantTimeEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string" || left.length !== right.length) return false;
  let difference = 0;
  for (let i = 0; i < left.length; i++) difference |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return difference === 0;
}
async function validLegacy(value) {
  if (!value) return false;
  return constantTimeEqual(await sha256Hex(value), TOKEN_HASH);
}
function createApiToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const base64 = btoa(String.fromCharCode(...bytes));
  return "gke_" + base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
async function accountForRequest(db, request) {
  const authorization = request.headers.get("authorization") || "";
  const match = authorization.match(/^Bearer\s+([A-Za-z0-9_-]{20,100})$/i);
  if (!match) return null;
  const tokenHash = await sha256Hex(match[1]);
  return db.prepare("SELECT id, created_at FROM api_accounts WHERE token_hash=? AND revoked_at IS NULL")
    .bind(tokenHash).first();
}
async function init(db) {
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,status TEXT,config TEXT,result TEXT,error TEXT,created_at TEXT,updated_at TEXT)"),
    db.prepare("CREATE TABLE IF NOT EXISTS latest_network(id INTEGER PRIMARY KEY CHECK(id=1),payload TEXT,updated_at TEXT)"),
    db.prepare("CREATE TABLE IF NOT EXISTS historical_dashboard_chunks(version TEXT NOT NULL,chunk_index INTEGER NOT NULL,total_chunks INTEGER NOT NULL,content TEXT NOT NULL,content_type TEXT NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(version,chunk_index))"),
    db.prepare("CREATE TABLE IF NOT EXISTS api_accounts(id TEXT PRIMARY KEY,token_hash TEXT NOT NULL UNIQUE,created_at TEXT NOT NULL,rotated_at TEXT,revoked_at TEXT)"),
    db.prepare("CREATE TABLE IF NOT EXISTS api_usage(account_id TEXT NOT NULL,period TEXT NOT NULL,jobs INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(account_id,period))"),
    db.prepare("CREATE TABLE IF NOT EXISTS registration_limits(ip_hash TEXT NOT NULL,day TEXT NOT NULL,registrations INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(ip_hash,day))")
  ]);
  const columns = await db.prepare("PRAGMA table_info(jobs)").all();
  if (!(columns.results || []).some(column => column.name === "account_id")) {
    await db.prepare("ALTER TABLE jobs ADD COLUMN account_id TEXT").run();
  }
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_jobs_account_id ON jobs(account_id)").run();
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const path = new URL(request.url).pathname;
    if (path === "/api/health") {
      return json({ ok: true, service: "GKE Cloud Gateway", authentication_required: true, self_service_registration: true });
    }
    if (!env.DB) return json({ error: "database_unavailable" }, 503);
    await init(env.DB);

    if (path === "/api/register" && request.method === "POST") {
      const sourceIp = request.headers.get("cf-connecting-ip");
      if (!sourceIp) return json({ error: "registration_unavailable" }, 503);
      const now = new Date();
      const nowIso = now.toISOString();
      const day = nowIso.slice(0, 10);
      const ipHash = await sha256Hex(sourceIp);
      await env.DB.prepare("DELETE FROM registration_limits WHERE day < ?").bind(
        new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      ).run();
      const rate = await env.DB.prepare(
        "INSERT INTO registration_limits(ip_hash,day,registrations) VALUES(?,?,1) " +
        "ON CONFLICT(ip_hash,day) DO UPDATE SET registrations=registrations+1 RETURNING registrations"
      ).bind(ipHash, day).first();
      if (!rate || Number(rate.registrations) > REGISTRATIONS_PER_IP_PER_DAY) {
        return json({ error: "registration_rate_limited", retry_after: "next_utc_day" }, 429, { "retry-after": "3600" });
      }
      const token = createApiToken();
      const accountId = crypto.randomUUID();
      await env.DB.prepare("INSERT INTO api_accounts(id,token_hash,created_at) VALUES(?,?,?)")
        .bind(accountId, await sha256Hex(token), nowIso).run();
      return json({
        ok: true,
        account_id: accountId,
        api_token: token,
        token_display: "shown_once",
        monthly_job_limit: FREE_MONTHLY_JOB_LIMIT,
        message: "Save this token now. It cannot be recovered; rotate it while it is still available."
      }, 201);
    }

    const authorization = request.headers.get("authorization") || "";
    const bearer = authorization.match(/^Bearer\s+(.+)$/i);
    const legacyAuthenticated = Boolean(bearer && await validLegacy(bearer[1]));
    const account = await accountForRequest(env.DB, request);
    const authenticated = legacyAuthenticated || Boolean(account);
    const agent = await validLegacy(request.headers.get("x-gke-agent"));

    if (path === "/api/account" && request.method === "GET") {
      if (!account) return json({ error: "account_token_required" }, 401);
      const period = new Date().toISOString().slice(0, 7);
      const usage = await env.DB.prepare("SELECT jobs FROM api_usage WHERE account_id=? AND period=?")
        .bind(account.id, period).first();
      const used = Number(usage?.jobs || 0);
      return json({
        account_id: account.id,
        created_at: account.created_at,
        period,
        monthly_job_limit: FREE_MONTHLY_JOB_LIMIT,
        jobs_used: used,
        jobs_remaining: Math.max(0, FREE_MONTHLY_JOB_LIMIT - used),
        token_management: ["rotate", "revoke"]
      });
    }

    if (path === "/api/account/rotate" && request.method === "POST") {
      if (!account) return json({ error: "account_token_required" }, 401);
      const token = createApiToken();
      const now = new Date().toISOString();
      await env.DB.prepare("UPDATE api_accounts SET token_hash=?,rotated_at=? WHERE id=? AND revoked_at IS NULL")
        .bind(await sha256Hex(token), now, account.id).run();
      return json({ ok: true, account_id: account.id, api_token: token, token_display: "shown_once" });
    }

    if (path === "/api/account/revoke" && request.method === "POST") {
      if (!account) return json({ error: "account_token_required" }, 401);
      await env.DB.prepare("UPDATE api_accounts SET revoked_at=? WHERE id=? AND revoked_at IS NULL")
        .bind(new Date().toISOString(), account.id).run();
      return json({ ok: true, revoked: true });
    }

    if (!authenticated && !agent) return json({ error: "unauthorized" }, 401);

    if (path === "/api/network" && request.method === "POST" && authenticated) {
      let config;
      try { config = await request.json(); } catch { return json({ error: "invalid_json" }, 400); }
      const top = Number(config.top_k ?? 100);
      const frequency = Number(config.min_edge_frequency ?? 2);
      const maxEdges = Number(config.max_edges ?? 5000);
      const start = config.start_year == null ? null : Number(config.start_year);
      const end = config.end_year == null ? null : Number(config.end_year);
      if (!Number.isInteger(top) || top < 1 || top > 1000 ||
          !Number.isInteger(frequency) || frequency < 1 || frequency > 100000 ||
          !Number.isInteger(maxEdges) || maxEdges < 1 || maxEdges > 50000 ||
          (start !== null && (!Number.isInteger(start) || Math.abs(start) > 3000)) ||
          (end !== null && (!Number.isInteger(end) || Math.abs(end) > 3000)) ||
          (start !== null && end !== null && start > end)) return json({ error: "invalid_config" }, 400);

      if (account) {
        const period = new Date().toISOString().slice(0, 7);
        const quota = await env.DB.prepare(
          "INSERT INTO api_usage(account_id,period,jobs) VALUES(?,?,1) " +
          "ON CONFLICT(account_id,period) DO UPDATE SET jobs=jobs+1 WHERE jobs < ? RETURNING jobs"
        ).bind(account.id, period, FREE_MONTHLY_JOB_LIMIT).first();
        if (!quota) return json({
          error: "monthly_quota_exceeded",
          monthly_job_limit: FREE_MONTHLY_JOB_LIMIT,
          period,
          message: "Monthly free job quota reached."
        }, 429);
      }

      const id = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
      const now = new Date().toISOString();
      const normalized = { top_k: top, min_edge_frequency: frequency, max_edges: maxEdges, start_year: start, end_year: end };
      await env.DB.prepare(
        "INSERT INTO jobs(id,status,config,result,error,created_at,updated_at,account_id) VALUES(?,?,?,?,?,?,?,?)"
      ).bind(id, "queued", JSON.stringify(normalized), null, null, now, now, account?.id || null).run();
      return json({ job_id: id, status: "queued", config: normalized, created_at: now }, 202);
    }

    if (path === "/api/worker/next" && request.method === "GET" && agent) {
      const row = await env.DB.prepare("SELECT id,config,created_at FROM jobs WHERE status='queued' ORDER BY created_at LIMIT 1").first();
      if (!row) return json({ job: null });
      await env.DB.prepare("UPDATE jobs SET status='dispatched',updated_at=? WHERE id=?")
        .bind(new Date().toISOString(), row.id).run();
      return json({ job: { job_id: row.id, config: JSON.parse(row.config) } });
    }

    if (path === "/api/worker/historical-presence" && request.method === "POST" && agent) {
      let item;
      try { item = await request.json(); } catch { return json({ error: "invalid_json" }, 400); }
      const version = String(item.version || "");
      const index = Number(item.index);
      const total = Number(item.total);
      const content = String(item.content ?? "");
      const contentType = String(item.content_type || "text/html; charset=utf-8");
      if (!/^[a-f0-9]{64}$/.test(version) || !Number.isInteger(index) || !Number.isInteger(total) ||
          total < 1 || total > 2000 || index < 0 || index >= total || content.length > 10000 ||
          !contentType.startsWith("text/html")) return json({ error: "invalid_dashboard_chunk" }, 400);
      if (index === 0) await env.DB.prepare("DELETE FROM historical_dashboard_chunks WHERE version != ?").bind(version).run();
      await env.DB.prepare("INSERT INTO historical_dashboard_chunks(version,chunk_index,total_chunks,content,content_type,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(version,chunk_index) DO UPDATE SET total_chunks=excluded.total_chunks,content=excluded.content,content_type=excluded.content_type,updated_at=excluded.updated_at")
        .bind(version, index, total, content, contentType, new Date().toISOString()).run();
      return json({ ok: true, version, index, total });
    }

    if (path === "/api/historical-presence/dashboard" && request.method === "GET" && authenticated) {
      const result = await env.DB.prepare("SELECT chunk_index,total_chunks,content,content_type FROM historical_dashboard_chunks ORDER BY chunk_index").all();
      const chunks = result.results || [];
      if (!chunks.length) return json({ error: "historical_dashboard_not_synced" }, 404);
      const expected = Number(chunks[0].total_chunks);
      if (chunks.length !== expected || chunks.some((row, i) => Number(row.chunk_index) !== i || Number(row.total_chunks) !== expected)) {
        return json({ error: "historical_dashboard_sync_incomplete", received: chunks.length, expected }, 503);
      }
      const body = chunks.map(row => row.content).join("");
      return new Response(body, {
        headers: {
          ...cors,
          "content-type": chunks[0].content_type,
          "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'",
          "x-content-type-options": "nosniff"
        }
      });
    }

    const parts = path.split("/");
    if (parts.length === 6 && parts[1] === "api" && parts[2] === "worker" && parts[3] === "jobs" &&
        parts[5] === "result" && request.method === "POST" && agent) {
      let data;
      try { data = await request.json(); } catch { return json({ error: "invalid_json" }, 400); }
      const now = new Date().toISOString();
      const id = parts[4];
      if (data.status === "completed" && data.result?.nodes && data.result?.edges) {
        const network = JSON.stringify(data.result);
        await env.DB.batch([
          env.DB.prepare("UPDATE jobs SET status='completed',result=?,updated_at=? WHERE id=?")
            .bind(JSON.stringify({ node_count: data.result.node_count ?? data.result.nodes.length, edge_count: data.result.edge_count ?? data.result.edges.length }), now, id),
          env.DB.prepare("INSERT INTO latest_network VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at").bind(network, now)
        ]);
        return json({ ok: true });
      }
      await env.DB.prepare("UPDATE jobs SET status='failed',error=?,updated_at=? WHERE id=?")
        .bind(String(data.error || "worker_failed").slice(0, 1000), now, id).run();
      return json({ ok: true });
    }

    if (parts.length === 4 && parts[1] === "api" && parts[2] === "jobs" && request.method === "GET" && authenticated) {
      const row = legacyAuthenticated
        ? await env.DB.prepare("SELECT * FROM jobs WHERE id=?").bind(parts[3]).first()
        : await env.DB.prepare("SELECT * FROM jobs WHERE id=? AND account_id=?").bind(parts[3], account.id).first();
      if (!row) return json({ error: "job_not_found" }, 404);
      return json({
        job_id: row.id,
        status: row.status,
        config: JSON.parse(row.config),
        ...(row.result ? { result_summary: JSON.parse(row.result) } : {}),
        ...(row.error ? { error: row.error } : {})
      });
    }

    if (path === "/api/network/latest" && request.method === "GET" && authenticated) {
      const row = await env.DB.prepare("SELECT payload FROM latest_network WHERE id=1").first();
      return row ? json(JSON.parse(row.payload)) : json({ error: "network_not_found" }, 404);
    }
    return json({ error: "not_found" }, 404);
  }
};
[exit status 0]