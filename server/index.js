import "dotenv/config";
import express from "express";
import cors from "cors";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db } from "./db.js";

const app = express();
const PORT = Number(process.env.PORT || 4000);
const ADMIN_USER = process.env.ADMIN_USER || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "change-this-password";
const SECRET = process.env.SESSION_SECRET || "development-secret-change-me";
app.use(cors());
app.use(express.json({ limit: "1mb" }));

const sign = (payload) => {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
};
function requireAdmin(req, res, next) {
  const token = (req.headers.authorization || "").replace(/^Bearer\\s+/i, "");
  const [body, sig] = token.split(".");
  if (!body || !sig) return res.status(401).json({ error: "Admin login required" });
  const expected = crypto.createHmac("sha256", SECRET).update(body).digest();
  let actual;
  try { actual = Buffer.from(sig, "base64url"); } catch { return res.status(401).json({ error: "Invalid session" }); }
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return res.status(401).json({ error: "Invalid session" });
  try {
    const session = JSON.parse(Buffer.from(body, "base64url").toString());
    if (session.exp < Date.now()) return res.status(401).json({ error: "Session expired" });
  } catch { return res.status(401).json({ error: "Invalid session" }); }
  next();
}

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "SocialVideo Ads" }));
app.get("/api/ads", (_req, res) => {
  const ads = db.prepare("SELECT id,title,type,media_url,click_url,body,placement FROM ads WHERE active=1 ORDER BY id DESC").all();
  res.json({ ads });
});
app.post("/api/events", (req, res) => {
  const { eventType, adId = null, platform = null } = req.body || {};
  if (!["ad_impression", "video_unlocked", "video_open"].includes(eventType)) return res.status(400).json({ error: "Invalid event type" });
  db.prepare("INSERT INTO events(event_type,ad_id,platform) VALUES(?,?,?)").run(eventType, Number.isInteger(adId) ? adId : null, String(platform || "").slice(0,40));
  res.json({ ok: true });
});
app.post("/api/admin/login", (req, res) => {
  const { username, password } = req.body || {};
  const a = Buffer.from(String(username || ""));
  const b = Buffer.from(ADMIN_USER);
  const p = Buffer.from(String(password || ""));
  const q = Buffer.from(ADMIN_PASSWORD);
  const same = (x,y) => x.length === y.length && crypto.timingSafeEqual(x,y);
  if (!same(a,b) || !same(p,q)) return res.status(401).json({ error: "Incorrect username or password" });
  res.json({ token: sign({ exp: Date.now() + 8 * 60 * 60 * 1000 }) });
});
app.get("/api/admin/summary", requireAdmin, (_req, res) => {
  const totalPlays = db.prepare("SELECT COUNT(*) n FROM events WHERE event_type='video_unlocked'").get().n;
  const impressions = db.prepare("SELECT COUNT(*) n FROM events WHERE event_type='ad_impression'").get().n;
  const events = db.prepare("SELECT event_type, COUNT(*) count FROM events GROUP BY event_type").all();
  const platforms = db.prepare("SELECT platform, COUNT(*) count FROM events WHERE platform<>'' GROUP BY platform ORDER BY count DESC").all();
  res.json({ totalPlays, impressions, events, platforms });
});
app.get("/api/admin/ads", requireAdmin, (_req, res) => res.json({ ads: db.prepare("SELECT * FROM ads ORDER BY id DESC").all() }));
app.post("/api/admin/ads", requireAdmin, (req, res) => {
  const { title, type = "text", media_url = "", click_url = "", body = "", active = true, placement = "pre-roll" } = req.body || {};
  if (!String(title || "").trim()) return res.status(400).json({ error: "Ad title is required" });
  if (!["image","video","text"].includes(type)) return res.status(400).json({ error: "Invalid ad type" });
  const result = db.prepare("INSERT INTO ads(title,type,media_url,click_url,body,active,placement) VALUES(?,?,?,?,?,?,?)")
    .run(String(title).slice(0,120), type, String(media_url).slice(0,1000), String(click_url).slice(0,1000), String(body).slice(0,1000), active ? 1 : 0, String(placement).slice(0,40));
  res.json({ id: result.lastInsertRowid });
});
app.patch("/api/admin/ads/:id", requireAdmin, (req, res) => {
  const current = db.prepare("SELECT * FROM ads WHERE id=?").get(Number(req.params.id));
  if (!current) return res.status(404).json({ error: "Ad not found" });
  const v = { ...current, ...req.body };
  db.prepare("UPDATE ads SET title=?,type=?,media_url=?,click_url=?,body=?,active=?,placement=? WHERE id=?")
    .run(String(v.title).slice(0,120), v.type, String(v.media_url || "").slice(0,1000), String(v.click_url || "").slice(0,1000), String(v.body || "").slice(0,1000), v.active ? 1 : 0, String(v.placement || "pre-roll").slice(0,40), current.id);
  res.json({ ok: true });
});
app.delete("/api/admin/ads/:id", requireAdmin, (req, res) => {
  db.prepare("DELETE FROM ads WHERE id=?").run(Number(req.params.id));
  res.json({ ok: true });
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
if (process.env.NODE_ENV === "production") {
  const dist = path.resolve(__dirname, "../dist");
  app.use(express.static(dist));
  app.get("*", (_req, res) => res.sendFile(path.join(dist, "index.html")));
}
app.listen(PORT, () => console.log(`SocialVideo server listening on http://localhost:${PORT}`));
