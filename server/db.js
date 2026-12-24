import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

const dbPath = process.env.DATABASE_PATH || "./data/socialvideo.sqlite";
fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
export const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS ads (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 title TEXT NOT NULL,
 type TEXT NOT NULL CHECK(type IN ('image','video','text')),
 media_url TEXT DEFAULT '',
 click_url TEXT DEFAULT '',
 body TEXT DEFAULT '',
 active INTEGER NOT NULL DEFAULT 1,
 placement TEXT NOT NULL DEFAULT 'pre-roll',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS events (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 event_type TEXT NOT NULL,
 ad_id INTEGER,
 platform TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`);
const count = db.prepare("SELECT COUNT(*) n FROM ads").get().n;
if (!count) {
 const add = db.prepare("INSERT INTO ads(title,type,media_url,click_url,body,active,placement) VALUES(?,?,?,?,?,?,?)");
 add.run("Welcome sponsor", "text", "", "https://example.com", "Your brand could be here. Contact us to advertise.", 1, "pre-roll");
 add.run("Global banner", "text", "", "https://example.com", "Reach a global audience with SocialVideo.", 1, "banner");
}
