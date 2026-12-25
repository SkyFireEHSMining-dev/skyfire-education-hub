// Informal learning content, version-stable publication and personal engagement.
export const communitySchema=`
CREATE TABLE IF NOT EXISTS learning_posts(
 id TEXT PRIMARY KEY,org_id TEXT NOT NULL REFERENCES organizations(id),site_id TEXT NOT NULL REFERENCES sites(id),
 kind TEXT NOT NULL CHECK(kind IN ('announcement','podcast','video','handout','reference','practice')),
 title TEXT NOT NULL,summary TEXT NOT NULL,content TEXT NOT NULL,topic TEXT NOT NULL,
 audience_job TEXT NOT NULL,audience_department TEXT NOT NULL,audience_kind TEXT NOT NULL CHECK(audience_kind IN ('all','employee','contractor')),
 course_id TEXT,source_label TEXT NOT NULL,source_url TEXT NOT NULL,ack_required INTEGER NOT NULL DEFAULT 0 CHECK(ack_required IN (0,1)),
 question TEXT,status TEXT NOT NULL CHECK(status IN ('draft','published','archived')),revision INTEGER NOT NULL DEFAULT 1,
 created_by TEXT NOT NULL REFERENCES users(id),created_at TEXT NOT NULL,updated_at TEXT NOT NULL,published_at TEXT,published_by TEXT REFERENCES users(id),archived_at TEXT,archive_reason TEXT);
CREATE TABLE IF NOT EXISTS learning_media(
 post_id TEXT PRIMARY KEY REFERENCES learning_posts(id),filename TEXT NOT NULL,mime TEXT NOT NULL,sha256 TEXT NOT NULL,bytes BLOB NOT NULL,captions TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS learning_engagement(
 post_id TEXT NOT NULL REFERENCES learning_posts(id),worker_id TEXT NOT NULL REFERENCES users(id),
 saved INTEGER NOT NULL DEFAULT 0,reviewed_at TEXT,acknowledged_at TEXT,PRIMARY KEY(post_id,worker_id));
CREATE TABLE IF NOT EXISTS learning_practice_attempts(
 id TEXT PRIMARY KEY,post_id TEXT NOT NULL REFERENCES learning_posts(id),worker_id TEXT NOT NULL REFERENCES users(id),
 choice INTEGER NOT NULL,correct INTEGER NOT NULL,at TEXT NOT NULL,next_review TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS learning_posts_scope ON learning_posts(org_id,site_id,status,published_at);
CREATE INDEX IF NOT EXISTS learning_attempts_person ON learning_practice_attempts(worker_id,post_id,at);
`;
