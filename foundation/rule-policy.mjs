// Shared applicability used in assignment, elective visibility, readiness and preview.
export const ruleSchema=`
CREATE TABLE IF NOT EXISTS worker_departments(worker_id TEXT PRIMARY KEY REFERENCES users(id),department TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS requirement_policies(requirement_id TEXT PRIMARY KEY REFERENCES requirements(id),department TEXT NOT NULL DEFAULT '',worker_kind TEXT NOT NULL DEFAULT 'all' CHECK(worker_kind IN ('all','employee','contractor')),auto_assign INTEGER NOT NULL DEFAULT 0 CHECK(auto_assign IN (0,1)),renewal_window INTEGER NOT NULL DEFAULT 30 CHECK(renewal_window BETWEEN 0 AND 90),active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),revision INTEGER NOT NULL DEFAULT 1);`;
export const policySelect="r.*,COALESCE(p.department,'') department,COALESCE(p.worker_kind,'all') worker_kind,COALESCE(p.auto_assign,0) auto_assign,COALESCE(p.renewal_window,30) renewal_window,COALESCE(p.active,1) active,COALESCE(p.revision,1) revision";
export const policyJoin="FROM requirements r LEFT JOIN requirement_policies p ON r.id=p.requirement_id";
export const matches=(r,p)=>!!r.active&&(r.job.toLowerCase()==="all jobs"||r.job.toLowerCase()===p.job.toLowerCase())&&(!r.department||r.department.toLowerCase()===(p.department??"").toLowerCase())&&(r.worker_kind==="all"||r.worker_kind===p.kind);
