const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const encoder = new TextEncoder();
const b64u = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
const unb64u = (value) => Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4)), c => c.charCodeAt(0));
async function hmac(secret, value) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
}
async function makeToken(payload, secret) {
  const body = b64u(encoder.encode(JSON.stringify(payload)));
  return `${body}.${b64u(await hmac(secret, body))}`;
}
async function verifyToken(token, secret) {
  try {
    const [body, sig] = String(token || "").split(".");
    if (!body || !sig) return false;
    const expected = await hmac(secret, body);
    const actual = unb64u(sig);
    if (actual.length !== expected.length || !actual.every((v, i) => v === expected[i])) return false;
    const payload = JSON.parse(new TextDecoder().decode(unb64u(body)));
    return payload.exp > Date.now();
  } catch { return false; }
}
const safeText = (v, max = 1000) => String(v ?? "").slice(0, max);
async function requireAdmin(request, env) {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  return Boolean(env.SESSION_SECRET && await verifyToken(token, env.SESSION_SECRET));
}
async function api(request, env) {
  const url = new URL(request.url), path = url.pathname, method = request.method;
  const db = env.DB;
  if (path === "/api/health" && method === "GET") return json({ ok: true, service: "SocialVideo Ads", database: "D1" });
  if (path === "/api/ads" && method === "GET") {
    const { results } = await db.prepare("SELECT id,title,type,media_url,click_url,body,placement,active FROM ads WHERE active=1 ORDER BY id DESC").all();
    return json({ ads: results || [] });
  }
  if (path === "/api/events" && method === "POST") {
    const data = await request.json().catch(() => ({}));
    if (!["ad_impression", "video_unlocked", "video_open"].includes(data.eventType)) return json({ error: "Invalid event type" }, 400);
    await db.prepare("INSERT INTO events(event_type,ad_id,platform) VALUES(?,?,?)")
      .bind(data.eventType, Number.isInteger(data.adId) ? data.adId : null, safeText(data.platform, 40)).run();
    return json({ ok: true });
  }
  if (path === "/api/admin/login" && method === "POST") {
    const data = await request.json().catch(() => ({}));
    if (!env.ADMIN_USER || !env.ADMIN_PASSWORD || !env.SESSION_SECRET) return json({ error: "Admin secrets are not configured in Cloudflare" }, 503);
    if (safeText(data.username, 120) !== env.ADMIN_USER || safeText(data.password, 500) !== env.ADMIN_PASSWORD) return json({ error: "Incorrect username or password" }, 401);
    return json({ token: await makeToken({ exp: Date.now() + 8 * 60 * 60 * 1000 }, env.SESSION_SECRET) });
  }
  if (path.startsWith("/api/admin/")) {
    if (!(await requireAdmin(request, env))) return json({ error: "Admin login required or session expired" }, 401);
    if (path === "/api/admin/summary" && method === "GET") {
      const [plays, impressions, events, platforms] = await Promise.all([
        db.prepare("SELECT COUNT(*) AS n FROM events WHERE event_type='video_unlocked'").first(),
        db.prepare("SELECT COUNT(*) AS n FROM events WHERE event_type='ad_impression'").first(),
        db.prepare("SELECT event_type, COUNT(*) AS count FROM events GROUP BY event_type").all(),
        db.prepare("SELECT platform, COUNT(*) AS count FROM events WHERE platform<>'' GROUP BY platform ORDER BY count DESC").all()
      ]);
      return json({ totalPlays: plays?.n || 0, impressions: impressions?.n || 0, events: events.results || [], platforms: platforms.results || [] });
    }
    if (path === "/api/admin/ads" && method === "GET") {
      const { results } = await db.prepare("SELECT * FROM ads ORDER BY id DESC").all();
      return json({ ads: results || [] });
    }
    if (path === "/api/admin/ads" && method === "POST") {
      const d = await request.json().catch(() => ({}));
      if (!safeText(d.title, 120).trim()) return json({ error: "Ad title is required" }, 400);
      if (!["image", "video", "text"].includes(d.type || "text")) return json({ error: "Invalid ad type" }, 400);
      const result = await db.prepare("INSERT INTO ads(title,type,media_url,click_url,body,active,placement) VALUES(?,?,?,?,?,?,?)")
        .bind(safeText(d.title, 120), d.type || "text", safeText(d.media_url, 1000), safeText(d.click_url, 1000), safeText(d.body, 1000), d.active === false ? 0 : 1, safeText(d.placement || "pre-roll", 40)).run();
      return json({ id: result.meta?.last_row_id || null });
    }
    const match = path.match(/^\/api\/admin\/ads\/(\d+)$/);
    if (match && method === "PATCH") {
      const id = Number(match[1]);
      const current = await db.prepare("SELECT * FROM ads WHERE id=?").bind(id).first();
      if (!current) return json({ error: "Ad not found" }, 404);
      const d = await request.json().catch(() => ({}));
      const v = { ...current, ...d };
      if (!safeText(v.title, 120).trim() || !["image", "video", "text"].includes(v.type)) return json({ error: "Invalid ad data" }, 400);
      await db.prepare("UPDATE ads SET title=?,type=?,media_url=?,click_url=?,body=?,active=?,placement=? WHERE id=?")
        .bind(safeText(v.title, 120), v.type, safeText(v.media_url, 1000), safeText(v.click_url, 1000), safeText(v.body, 1000), v.active ? 1 : 0, safeText(v.placement || "pre-roll", 40), id).run();
      return json({ ok: true });
    }
    if (match && method === "DELETE") {
      await db.prepare("DELETE FROM ads WHERE id=?").bind(Number(match[1])).run();
      return json({ ok: true });
    }
  }
  return json({ error: "Not found" }, 404);
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      try { return await api(request, env); }
      catch (error) { console.error("API error", error); return json({ error: "Internal server error" }, 500); }
    }
    return env.ASSETS.fetch(request);
  }
};
