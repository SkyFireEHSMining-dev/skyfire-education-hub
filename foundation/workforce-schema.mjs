// Additive schema; earlier assignment and training record rows remain unchanged.
export const workforceSchema = `
CREATE TABLE IF NOT EXISTS learning_sessions(
 id TEXT PRIMARY KEY,org_id TEXT NOT NULL REFERENCES organizations(id),site_id TEXT NOT NULL REFERENCES sites(id),
 kind TEXT NOT NULL CHECK(kind IN ('classroom','toolbox')),title TEXT NOT NULL,scheduled_on TEXT NOT NULL,
 planned_minutes INTEGER NOT NULL,location TEXT NOT NULL,facilitator TEXT NOT NULL,topic TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('scheduled','open','closed','cancelled')),revision INTEGER NOT NULL DEFAULT 1,
 created_by TEXT NOT NULL REFERENCES users(id),created_at TEXT NOT NULL,opened_at TEXT,closed_at TEXT,held_on TEXT,actual_minutes INTEGER,
 closing_note TEXT,cancel_reason TEXT);
CREATE TABLE IF NOT EXISTS session_roster(
 session_id TEXT NOT NULL REFERENCES learning_sessions(id),worker_id TEXT NOT NULL REFERENCES users(id),
 checkin_at TEXT,attendance TEXT NOT NULL DEFAULT 'unmarked' CHECK(attendance IN ('unmarked','present','partial','absent')),
 attended_minutes INTEGER,marked_by TEXT REFERENCES users(id),marked_at TEXT,
 PRIMARY KEY(session_id,worker_id));
CREATE TABLE IF NOT EXISTS field_observations(
 id TEXT PRIMARY KEY,org_id TEXT NOT NULL REFERENCES organizations(id),site_id TEXT NOT NULL REFERENCES sites(id),
 worker_id TEXT NOT NULL REFERENCES users(id),assignment_id TEXT REFERENCES assignments(id),
 task TEXT NOT NULL,observed_on TEXT NOT NULL,minutes INTEGER NOT NULL,outcome TEXT NOT NULL
 CHECK(outcome IN ('observed','coaching','not_demonstrated')),context TEXT NOT NULL,followup TEXT NOT NULL,
 recorded_by TEXT NOT NULL REFERENCES users(id),recorded_at TEXT NOT NULL,voided_at TEXT,voided_by TEXT REFERENCES users(id),void_reason TEXT);
CREATE TABLE IF NOT EXISTS external_credentials(
 id TEXT PRIMARY KEY,org_id TEXT NOT NULL REFERENCES organizations(id),site_id TEXT NOT NULL REFERENCES sites(id),
 worker_id TEXT NOT NULL REFERENCES users(id),title TEXT NOT NULL,issuer TEXT NOT NULL,issued_on TEXT NOT NULL,
 expires_on TEXT,reference TEXT NOT NULL,submitted_by TEXT NOT NULL REFERENCES users(id),submitted_at TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('submitted','accepted','rejected','revoked')),revision INTEGER NOT NULL DEFAULT 1,
 reviewed_by TEXT REFERENCES users(id),reviewed_at TEXT,review_note TEXT);
CREATE TABLE IF NOT EXISTS evidence_attachments(
 id TEXT PRIMARY KEY,org_id TEXT NOT NULL REFERENCES organizations(id),site_id TEXT NOT NULL REFERENCES sites(id),
 worker_id TEXT NOT NULL REFERENCES users(id),kind TEXT NOT NULL CHECK(kind IN ('credential','observation')),
 entity_id TEXT NOT NULL UNIQUE,filename TEXT NOT NULL,media_type TEXT NOT NULL,sha256 TEXT NOT NULL,
 bytes BLOB NOT NULL,uploaded_by TEXT NOT NULL REFERENCES users(id),uploaded_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS learning_session_scope ON learning_sessions(org_id,site_id,scheduled_on);
CREATE INDEX IF NOT EXISTS session_roster_worker ON session_roster(worker_id,session_id);
CREATE INDEX IF NOT EXISTS observations_scope ON field_observations(org_id,site_id,worker_id);
CREATE INDEX IF NOT EXISTS credentials_scope ON external_credentials(org_id,site_id,worker_id);
`;
