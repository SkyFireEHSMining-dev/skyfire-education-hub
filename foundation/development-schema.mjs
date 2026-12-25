// Additive evidence and coaching tables; never modify historical training decisions.
export const developmentSchema=`
CREATE TABLE IF NOT EXISTS objective_reviews(
 id TEXT PRIMARY KEY,assignment_id TEXT NOT NULL REFERENCES assignments(id),objective_id TEXT NOT NULL,
 item_id TEXT NOT NULL,response TEXT NOT NULL,correct INTEGER NOT NULL CHECK(correct IN (0,1)),at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS objective_reviews_cycle ON objective_reviews(assignment_id,objective_id,at);
CREATE TABLE IF NOT EXISTS coaching_plans(
 id TEXT PRIMARY KEY,org_id TEXT NOT NULL REFERENCES organizations(id),site_id TEXT NOT NULL REFERENCES sites(id),
 worker_id TEXT NOT NULL REFERENCES users(id),mentor_id TEXT NOT NULL REFERENCES users(id),assignment_id TEXT REFERENCES assignments(id),
 objective_id TEXT,goal TEXT NOT NULL,due_on TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('open','closed','cancelled')),
 revision INTEGER NOT NULL DEFAULT 1,created_by TEXT NOT NULL REFERENCES users(id),created_at TEXT NOT NULL,closed_at TEXT,closing_note TEXT);
CREATE TABLE IF NOT EXISTS coaching_notes(
 id TEXT PRIMARY KEY,plan_id TEXT NOT NULL REFERENCES coaching_plans(id),actor_id TEXT NOT NULL REFERENCES users(id),
 note TEXT NOT NULL,at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS coaching_scope ON coaching_plans(org_id,site_id,worker_id,mentor_id,status);
CREATE TABLE IF NOT EXISTS portable_claims(
 credential_id TEXT PRIMARY KEY REFERENCES external_credentials(id),worker_id TEXT NOT NULL REFERENCES users(id),
 origin_key TEXT NOT NULL,source_payload TEXT NOT NULL,imported_at TEXT NOT NULL,UNIQUE(worker_id,origin_key));
CREATE TABLE IF NOT EXISTS learner_feedback(
 id TEXT PRIMARY KEY,org_id TEXT NOT NULL REFERENCES organizations(id),site_id TEXT NOT NULL REFERENCES sites(id),
 worker_id TEXT NOT NULL REFERENCES users(id),assignment_id TEXT REFERENCES assignments(id),page_id TEXT,
 category TEXT NOT NULL CHECK(category IN ('accuracy','usability','suggestion')),message TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('open','resolved')),
 created_at TEXT NOT NULL,reply TEXT,replied_by TEXT REFERENCES users(id),replied_at TEXT,revision INTEGER NOT NULL DEFAULT 1);
CREATE INDEX IF NOT EXISTS feedback_scope ON learner_feedback(org_id,site_id,worker_id,status);
`;
