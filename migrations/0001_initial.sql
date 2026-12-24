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
INSERT INTO ads(title,type,media_url,click_url,body,active,placement)
SELECT 'Welcome sponsor','text','','https://example.com','Your brand could be here. Contact us to advertise.',1,'pre-roll'
WHERE NOT EXISTS (SELECT 1 FROM ads);
INSERT INTO ads(title,type,media_url,click_url,body,active,placement)
SELECT 'Global banner','text','','https://example.com','Reach a global audience with SocialVideo.',1,'banner'
WHERE NOT EXISTS (SELECT 1 FROM ads WHERE placement='banner');
