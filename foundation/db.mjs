import {developmentSchema} from "./development-schema.mjs";
import {communitySchema} from "./community-schema.mjs";
import {ruleSchema,policySelect,policyJoin,matches} from "./rule-policy.mjs";
import {workforceSchema} from "./workforce-schema.mjs";
import {DatabaseSync} from "node:sqlite";
import {randomBytes,randomUUID,scryptSync,timingSafeEqual,createHash} from "node:crypto";
import {mkdirSync} from "node:fs";
import {dirname} from "node:path";
import {rich,seedTemplate,templateId,fingerprint} from "./catalog.mjs";
import {course,datePlus,today,recordValidity,recordEvent} from "./training.mjs";
export const uid=()=>randomUUID(), now=()=>new Date().toISOString();
export const hashToken=v=>createHash("sha256").update(v).digest("hex");
export const passwordHash=(p,s=randomBytes(16).toString("hex"))=>s+":"+scryptSync(p,s,64).toString("hex");
export function verifyPassword(p,h){try{const [s,expected]=h.split(":");return timingSafeEqual(scryptSync(p,s,64),Buffer.from(expected,"hex"));}catch{return false;}}
export function fail(status,message){throw Object.assign(new Error(message),{status});}
export function text(v,label,max=160){if(typeof v!=="string"||!v.trim()||v.length>max)fail(400,label+" is required (max "+max+" characters).");return v.trim();}
export function integer(v,label,min,max){if(!Number.isInteger(v)||v<min||v>max)fail(400,label+" must be between "+min+" and "+max+".");return v;}
export function tx(db,fn){db.exec("BEGIN IMMEDIATE");try{const result=fn();db.exec("COMMIT");return result;}catch(e){db.exec("ROLLBACK");throw e;}}
export function openDatabase(path){
 if(path!==":memory:")mkdirSync(dirname(path),{recursive:true});
 const db=new DatabaseSync(path);db.exec("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;");
 db.exec("CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY,value TEXT NOT NULL)");
 const version=db.prepare("SELECT value FROM meta WHERE key='schema'").get();
 if(version&&!["1","2","3","4","5","6"].includes(version.value)){db.close();throw Error("Unsupported schema. Refusing to alter existing database.");}
 db.exec(
 "CREATE TABLE IF NOT EXISTS organizations(id TEXT PRIMARY KEY,name TEXT NOT NULL);"+
 "CREATE TABLE IF NOT EXISTS sites(id TEXT PRIMARY KEY,org_id TEXT NOT NULL REFERENCES organizations(id),name TEXT NOT NULL);"+
 "CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,org_id TEXT NOT NULL REFERENCES organizations(id),site_id TEXT NOT NULL REFERENCES sites(id),name TEXT NOT NULL,username TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('admin','instructor','supervisor','learner')),job TEXT NOT NULL,supervisor_id TEXT REFERENCES users(id),kind TEXT NOT NULL CHECK(kind IN ('employee','contractor')),can_assign INTEGER NOT NULL DEFAULT 0,can_evaluate INTEGER NOT NULL DEFAULT 0,can_approve INTEGER NOT NULL DEFAULT 0,enabled INTEGER NOT NULL DEFAULT 1);"+
 "CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),csrf TEXT NOT NULL,expires INTEGER NOT NULL);"+
 "CREATE TABLE IF NOT EXISTS requirements(id TEXT PRIMARY KEY,org_id TEXT NOT NULL REFERENCES organizations(id),site_id TEXT NOT NULL REFERENCES sites(id),name TEXT NOT NULL,job TEXT NOT NULL,course_id TEXT NOT NULL,required INTEGER NOT NULL CHECK(required IN (0,1)),due_days INTEGER NOT NULL,renewal_days INTEGER NOT NULL,threshold INTEGER NOT NULL,practical INTEGER NOT NULL CHECK(practical IN (0,1)),created_by TEXT NOT NULL REFERENCES users(id),created_at TEXT NOT NULL);"+
 "CREATE TABLE IF NOT EXISTS assignments(id TEXT PRIMARY KEY,org_id TEXT NOT NULL REFERENCES organizations(id),site_id TEXT NOT NULL REFERENCES sites(id),worker_id TEXT NOT NULL REFERENCES users(id),requirement_id TEXT NOT NULL REFERENCES requirements(id),cycle INTEGER NOT NULL,assigned_at TEXT NOT NULL,due_date TEXT NOT NULL,renewal_days INTEGER NOT NULL,threshold INTEGER NOT NULL,practical INTEGER NOT NULL,course_id TEXT NOT NULL,course_version INTEGER NOT NULL,snapshot TEXT NOT NULL,assigned_by TEXT NOT NULL REFERENCES users(id),UNIQUE(worker_id,requirement_id,cycle));"+
 "CREATE TABLE IF NOT EXISTS practice_attempts(id TEXT PRIMARY KEY,assignment_id TEXT NOT NULL REFERENCES assignments(id),objective_id TEXT NOT NULL,choice INTEGER NOT NULL,correct INTEGER NOT NULL,at TEXT NOT NULL);"+
 "CREATE TABLE IF NOT EXISTS assessments(id TEXT PRIMARY KEY,assignment_id TEXT NOT NULL REFERENCES assignments(id),score REAL NOT NULL,critical_passed INTEGER NOT NULL,passed INTEGER NOT NULL,answers TEXT NOT NULL,at TEXT NOT NULL);"+
 "CREATE TABLE IF NOT EXISTS evaluations(id TEXT PRIMARY KEY,assignment_id TEXT NOT NULL REFERENCES assignments(id),evaluator_id TEXT NOT NULL REFERENCES users(id),criteria TEXT NOT NULL,passed INTEGER NOT NULL,note TEXT NOT NULL,at TEXT NOT NULL);"+
 "CREATE TABLE IF NOT EXISTS training_records(id TEXT PRIMARY KEY,assignment_id TEXT UNIQUE NOT NULL REFERENCES assignments(id),org_id TEXT NOT NULL REFERENCES organizations(id),site_id TEXT NOT NULL REFERENCES sites(id),worker_id TEXT NOT NULL REFERENCES users(id),course_id TEXT NOT NULL,course_version INTEGER NOT NULL,issued_at TEXT NOT NULL,valid_until TEXT NOT NULL,approved_by TEXT NOT NULL REFERENCES users(id),assessment_id TEXT NOT NULL REFERENCES assessments(id),evaluation_id TEXT REFERENCES evaluations(id),revision INTEGER NOT NULL DEFAULT 1,revoked_at TEXT,revoked_by TEXT REFERENCES users(id),revoke_reason TEXT);"+
 "CREATE TABLE IF NOT EXISTS audit(id TEXT PRIMARY KEY,org_id TEXT NOT NULL,site_id TEXT NOT NULL,actor_id TEXT NOT NULL REFERENCES users(id),entity_id TEXT NOT NULL,event TEXT NOT NULL,payload TEXT NOT NULL,at TEXT NOT NULL);"+
 "CREATE TABLE IF NOT EXISTS outbox(id TEXT PRIMARY KEY,org_id TEXT NOT NULL,site_id TEXT NOT NULL,record_id TEXT NOT NULL REFERENCES training_records(id),revision INTEGER NOT NULL,payload TEXT NOT NULL,state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','simulated')),created_at TEXT NOT NULL,delivered_at TEXT,UNIQUE(record_id,revision));"+
 "CREATE TABLE IF NOT EXISTS intelligence_projection(record_id TEXT PRIMARY KEY,org_id TEXT NOT NULL,site_id TEXT NOT NULL,revision INTEGER NOT NULL,payload TEXT NOT NULL,verified_at TEXT NOT NULL);"+
 "CREATE INDEX IF NOT EXISTS scope_people ON users(org_id,site_id,supervisor_id);"+
 "CREATE INDEX IF NOT EXISTS scope_assignments ON assignments(org_id,site_id,worker_id);"+
 "CREATE INDEX IF NOT EXISTS scope_records ON training_records(org_id,site_id,worker_id);"+
 "CREATE INDEX IF NOT EXISTS scope_audit ON audit(org_id,site_id,entity_id);");
 tx(db,()=>{
 db.exec(`CREATE TABLE IF NOT EXISTS catalog_courses(org_id TEXT NOT NULL,site_id TEXT NOT NULL,id TEXT NOT NULL,PRIMARY KEY(org_id,site_id,id));
 CREATE TABLE IF NOT EXISTS catalog_versions(org_id TEXT NOT NULL,site_id TEXT NOT NULL,course_id TEXT NOT NULL,version INTEGER NOT NULL,content TEXT NOT NULL,digest TEXT NOT NULL,published_by TEXT NOT NULL REFERENCES users(id),published_at TEXT NOT NULL,PRIMARY KEY(org_id,site_id,course_id,version),FOREIGN KEY(org_id,site_id,course_id) REFERENCES catalog_courses(org_id,site_id,id));
 CREATE TABLE IF NOT EXISTS catalog_drafts(org_id TEXT NOT NULL,site_id TEXT NOT NULL,course_id TEXT NOT NULL,revision INTEGER NOT NULL,content TEXT NOT NULL,updated_by TEXT NOT NULL REFERENCES users(id),updated_at TEXT NOT NULL,PRIMARY KEY(org_id,site_id,course_id),FOREIGN KEY(org_id,site_id,course_id) REFERENCES catalog_courses(org_id,site_id,id));
 CREATE TABLE IF NOT EXISTS page_completions(assignment_id TEXT NOT NULL REFERENCES assignments(id),page_id TEXT NOT NULL,at TEXT NOT NULL,PRIMARY KEY(assignment_id,page_id));
 CREATE TABLE IF NOT EXISTS activity_attempts(id TEXT PRIMARY KEY,assignment_id TEXT NOT NULL REFERENCES assignments(id),page_id TEXT NOT NULL,block_id TEXT NOT NULL,response TEXT NOT NULL,correct INTEGER NOT NULL,at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS reflections(assignment_id TEXT NOT NULL REFERENCES assignments(id),block_id TEXT NOT NULL,response TEXT NOT NULL,at TEXT NOT NULL,PRIMARY KEY(assignment_id,block_id));`);
 db.exec(workforceSchema);
 db.exec(ruleSchema);
 db.exec(communitySchema);
 db.exec(developmentSchema);
 db.prepare("INSERT INTO meta VALUES('schema','6') ON CONFLICT(key) DO UPDATE SET value='6'").run();
 });return db;
}
export function audit(db,actor,entity,event,payload={}){
 db.prepare("INSERT INTO audit VALUES(?,?,?,?,?,?,?,?)").run(uid(),actor.org_id,actor.site_id,actor.id,entity,event,JSON.stringify(payload),now());
}
export function safeUser(u){return {id:u.id,org_id:u.org_id,site_id:u.site_id,name:u.name,username:u.username,role:u.role,job:u.job,department:u.department??"",kind:u.kind,supervisor_id:u.supervisor_id,can_assign:!!u.can_assign,can_evaluate:!!u.can_evaluate,can_approve:!!u.can_approve};}
export function seed(db){
 if(db.prepare("SELECT value FROM meta WHERE key='seeded'").get())return;
 tx(db,()=>{
   db.prepare("INSERT INTO organizations VALUES(?,?)").run("demo-org","SkyFire demonstration company");
   db.prepare("INSERT INTO organizations VALUES(?,?)").run("separate-org","Independent fictional operator");
   for(const s of [["juniper","demo-org","Juniper Ridge"],["granite","demo-org","Granite Basin"],["other","separate-org","Other operation"]])db.prepare("INSERT INTO sites VALUES(?,?,?)").run(...s);
   const add=db.prepare("INSERT INTO users(id,org_id,site_id,name,username,password_hash,role,job,supervisor_id,kind,can_assign,can_evaluate,can_approve) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)");
   const pw=passwordHash("SkyFireDemo-Only!");
   const accounts=[
    ["admin","demo-org","juniper","Demo Training Administrator","admin","admin","Training administrator",null,"employee",1,0,1],
    ["supervisor","demo-org","juniper","Demo Crew Supervisor","supervisor","supervisor","Supervisor",null,"employee",1,0,0],
    ["instructor","demo-org","juniper","Demo Instructor","instructor","instructor","Instructor",null,"employee",0,1,0],
    ["jordan","demo-org","juniper","Jordan Reyes","jordan","learner","Mine worker","supervisor","employee",0,0,0],
    ["avery","demo-org","juniper","Avery Chen","avery","learner","Maintenance technician",null,"contractor",0,0,0],
    ["granite-admin","demo-org","granite","Granite Administrator","granite","admin","Training administrator",null,"employee",1,0,1],
    ["granite-worker","demo-org","granite","Granite Worker","graniteworker","learner","Mine worker",null,"employee",0,0,0],
    ["other-admin","separate-org","other","Other Operator Administrator","other","admin","Training administrator",null,"employee",1,0,1],
    ["other-worker","separate-org","other","Other Operator Worker","otherworker","learner","Mine worker",null,"employee",0,0,0]
   ];
   for(const [id,org,site,name,username,role,job,sup,kind,assign,evaluate,approve] of accounts)add.run(id,org,site,name,username,pw,role,job,sup,kind,assign,evaluate,approve);
   db.prepare("INSERT INTO requirements VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)").run("req-haulage","demo-org","juniper","Mobile equipment awareness","Mine worker",course.id,1,14,365,80,1,"admin",now());
   db.prepare("INSERT INTO meta VALUES('seeded','1')").run();
 });
}
export function seedCatalog(db){
 if(db.prepare("SELECT value FROM meta WHERE key='catalog_seeded'").get())return;
 const c=seedTemplate();
 tx(db,()=>{for(const a of db.prepare("SELECT * FROM users WHERE role='admin'").all()){
 db.prepare("INSERT OR IGNORE INTO catalog_courses VALUES(?,?,?)").run(...scope(a),c.id);
 db.prepare("INSERT OR IGNORE INTO catalog_versions VALUES(?,?,?,?,?,?,?,?)").run(...scope(a),c.id,1,JSON.stringify(c),fingerprint(c),a.id,now());
 db.prepare("INSERT OR IGNORE INTO requirements VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)").run("optional-haulage-"+a.site_id,...scope(a),"Powered Haulage Safety — elective","All jobs",c.id,0,90,365,80,1,a.id,now());
 }db.prepare("INSERT INTO meta VALUES('catalog_seeded','1')").run();});
}
export function publishedCourse(db,actor,id){
 if(id===course.id)return course;
 const row=db.prepare("SELECT content FROM catalog_versions WHERE org_id=? AND site_id=? AND course_id=? ORDER BY version DESC LIMIT 1").get(...scope(actor),id);
 if(!row)fail(404,"Published course not found in your site.");return JSON.parse(row.content);
}
export function catalogList(db,actor,staff=false){
 const rows=db.prepare("SELECT * FROM catalog_courses WHERE org_id=? AND site_id=? ORDER BY id").all(...scope(actor));
 const items=rows.map(r=>{
 const pub=db.prepare("SELECT version,content FROM catalog_versions WHERE org_id=? AND site_id=? AND course_id=? ORDER BY version DESC LIMIT 1").get(...scope(actor),r.id);
 const draft=staff?db.prepare("SELECT revision,content FROM catalog_drafts WHERE org_id=? AND site_id=? AND course_id=?").get(...scope(actor),r.id):null;
 if(!pub&&!draft)return null;
 const c=JSON.parse(draft?.content??pub.content);
 return {id:r.id,title:c.title,duration:c.duration,tags:c.tags,lessonCount:c.lessons.length,version:pub?.version??null,draftRevision:draft?.revision??null};
 }).filter(Boolean);
 return [{id:course.id,title:course.title,duration:course.duration,tags:course.tags,lessonCount:course.lessons.length,version:course.version,legacy:true},...items];
}
export function scope(actor){return [actor.org_id,actor.site_id];}
export function visiblePeople(db,actor){
 return db.prepare("SELECT u.*,COALESCE(d.department,'') department FROM users u LEFT JOIN worker_departments d ON u.id=d.worker_id WHERE u.org_id=? AND u.site_id=? AND u.role='learner' AND u.enabled=1 ORDER BY u.name").all(...scope(actor)).filter(p=>actor.role==="learner"?p.id===actor.id:actor.role==="supervisor"?p.supervisor_id===actor.id:true);
}
export function person(db,actor,id){
 const p=visiblePeople(db,actor).find(p=>p.id===id);if(!p)fail(404,"Learner not found in your scope.");return p;
}
export function scopedAssignment(db,actor,id){
 const a=db.prepare("SELECT * FROM assignments WHERE id=? AND org_id=? AND site_id=?").get(id,...scope(actor));if(!a)fail(404,"Assignment not found.");person(db,actor,a.worker_id);return a;
}
export function siteRequirements(db,actor){return db.prepare("SELECT "+policySelect+" "+policyJoin+" WHERE r.org_id=? AND r.site_id=? ORDER BY r.name,r.id").all(...scope(actor));}
export function requirement(db,actor,id){
 const r=db.prepare("SELECT "+policySelect+" "+policyJoin+" WHERE r.id=? AND r.org_id=? AND r.site_id=?").get(id,...scope(actor));if(!r)fail(404,"Requirement not found.");return r;
}
export function latest(db,table,id){
 if(!["assessments","evaluations"].includes(table))throw Error("Invalid history");
 return db.prepare("SELECT * FROM "+table+" WHERE assignment_id=? ORDER BY rowid DESC LIMIT 1").get(id);
}
export function summarizeAssignment(db,a){
 const snapshot=JSON.parse(a.snapshot);
 const completedPages=rich(snapshot)?db.prepare("SELECT page_id FROM page_completions WHERE assignment_id=?").all(a.id).map(r=>r.page_id):[];
 const practice=rich(snapshot)?snapshot.lessons.filter(l=>l.pages.every(p=>completedPages.includes(p.id))).map(l=>l.id):db.prepare("SELECT DISTINCT objective_id FROM practice_attempts WHERE assignment_id=? AND correct=1").all(a.id).map(r=>r.objective_id);
 const assessment=latest(db,"assessments",a.id),evaluation=latest(db,"evaluations",a.id);
 const record=db.prepare("SELECT * FROM training_records WHERE assignment_id=?").get(a.id);
 const recordStatus=record?recordValidity(record):null;
 const status=record?recordStatus:assessment?.passed?(a.practical&&!evaluation?.passed?"Practical evaluation":"Approval pending"):practice.length===snapshot.lessons.length?"Assessment ready":(practice.length||completedPages.length)?"In progress":"Assigned";
 return {id:a.id,worker_id:a.worker_id,requirement_id:a.requirement_id,cycle:a.cycle,courseTitle:snapshot.title,courseId:snapshot.id,courseVersion:a.course_version,assignedAt:a.assigned_at,dueDate:a.due_date,renewalDays:a.renewal_days,threshold:a.threshold,practical:!!a.practical,completedPages,totalPages:rich(snapshot)?snapshot.lessons.reduce((n,l)=>n+l.pages.length,0):snapshot.lessons.length,completedObjectives:practice,totalObjectives:snapshot.lessons.length,score:assessment?.score??null,criticalPassed:assessment?!!assessment.critical_passed:null,assessmentPassed:!!assessment?.passed,evaluationPassed:!!evaluation?.passed,status,overdue:!record&&a.due_date<today(),record:record?publicRecord(record):null};
}
export function publicRecord(r){return {id:r.id,assignmentId:r.assignment_id,personId:r.worker_id,courseId:r.course_id,courseVersion:r.course_version,issuedAt:r.issued_at,validUntil:r.valid_until,approvedBy:r.approved_by,revision:r.revision,revokedAt:r.revoked_at,status:recordValidity(r),evidenceType:"Fictional training record",authorization:false};}
export function assignmentDecision(db,p,r,renewEarly=false){
 const previous=db.prepare("SELECT * FROM assignments WHERE worker_id=? AND requirement_id=? ORDER BY cycle DESC LIMIT 1").get(p.id,r.id);
 const last=previous?db.prepare("SELECT * FROM training_records WHERE assignment_id=?").get(previous.id):null;
 if(!previous)return {previous,last,create:true,reason:"New assignment"};
 if(!last)return {previous,last,create:false,reason:"Existing open cycle"};
 const validity=recordValidity(last);
 if(validity==="Current"){
  if(renewEarly&&r.required&&r.renewal_window>0&&last.valid_until<=datePlus(today(),r.renewal_window))return {previous,last,create:true,reason:"Refresher due soon"};
  return {previous,last,create:false,reason:"Current record"};
 }
 return {previous,last,create:true,reason:validity==="Revoked"?"Revoked record — new cycle":"Expired record — renewal"};
}
export function assign(db,actor,workerId,requirementId,self=false,renewEarly=false,source="manual"){
 const p=person(db,actor,workerId),r=requirement(db,actor,requirementId);
 if(self?(actor.role!=="learner"||actor.id!==workerId||r.required):(!actor.can_assign||actor.role==="learner"))fail(403,"Assignment permission required.");
 if(!matches(r,p))fail(400,"The active requirement does not apply to this learner's job, department or relationship.");
 const d=assignmentDecision(db,p,r,renewEarly&&!self);
 if(!d.create)return {created:false,id:d.previous.id};
 const id=uid(),cycle=(d.previous?.cycle??0)+1,c=publishedCourse(db,actor,r.course_id);
 const due=datePlus(today(),r.due_days),dueDate=d.reason==="Refresher due soon"&&d.last.valid_until<due?d.last.valid_until:due;
 db.prepare("INSERT INTO assignments VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run(id,actor.org_id,actor.site_id,p.id,r.id,cycle,now(),dueDate,r.renewal_days,r.threshold,r.practical,c.id,c.version,JSON.stringify(c),actor.id);
 audit(db,actor,id,"assigned",{workerId:p.id,requirementId:r.id,ruleRevision:r.revision,audience:{job:r.job,department:r.department,kind:r.worker_kind},cycle,earlyRenewal:d.reason==="Refresher due soon",source});return {created:true,id};
}
export function enqueueRecord(db,actor,record,kind){
 const id=uid(),at=now(),payload=recordEvent({...record,event_id:id},kind,at);
 db.prepare("INSERT INTO outbox(id,org_id,site_id,record_id,revision,payload,created_at) VALUES(?,?,?,?,?,?,?)").run(id,...scope(actor),record.id,record.revision,JSON.stringify(payload),at);
 return id;
}
export function syncSimulation(db,actor,available){
 if(actor.role!=="admin")fail(403,"Administrator required.");
 const rows=db.prepare("SELECT * FROM outbox WHERE org_id=? AND site_id=? AND state='pending' ORDER BY rowid").all(...scope(actor));
 if(!available)return {simulated:0,pending:rows.length,state:"simulated_unavailable"};
 for(const e of rows){
   const at=now();
   db.prepare("INSERT INTO intelligence_projection VALUES(?,?,?,?,?,?) ON CONFLICT(record_id) DO UPDATE SET revision=excluded.revision,payload=excluded.payload,verified_at=excluded.verified_at WHERE excluded.revision>intelligence_projection.revision").run(e.record_id,e.org_id,e.site_id,e.revision,e.payload,at);
   db.prepare("UPDATE outbox SET state='simulated',delivered_at=? WHERE id=?").run(at,e.id);
 }
 audit(db,actor,"integration-simulator","simulated_delivery",{events:rows.length});
 return {simulated:rows.length,pending:0,state:"simulation_only"};
}
