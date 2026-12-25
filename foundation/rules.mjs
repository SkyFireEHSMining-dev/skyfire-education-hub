import {matches} from "./rule-policy.mjs";
import {uid,now,scope,visiblePeople,person,requirement,siteRequirements,publishedCourse,assignmentDecision,assign,fail,text,integer,tx,audit} from "./db.mjs";
import {today,datePlus} from "./training.mjs";
import {createHash} from "node:crypto";
const admin=a=>{if(a.role!=="admin")fail(403,"Training administrator required.");};
const optional=(v,name)=>v==null||v===""?"":text(v,name,100);
const validKind=v=>{if(!["employee","contractor","all"].includes(v))fail(400,"Choose a workforce relationship.");return v;};
function settings(input,old={}){
 const dept=optional(input.department,"Department"),kind=validKind(input.workerKind??"all");
 const auto=input.autoAssign??false,window=input.renewalWindow??30;
 if(typeof auto!=="boolean")fail(400,"Automatic assignment requires an explicit choice.");
 return {department:dept,worker_kind:kind,auto_assign:+auto,renewal_window:integer(window,"Renewal planning days",0,90),active:old.active??1};
}
function savePolicy(db,id,p,revision){
 db.prepare("INSERT INTO requirement_policies VALUES(?,?,?,?,?,?,?) ON CONFLICT(requirement_id) DO UPDATE SET department=excluded.department,worker_kind=excluded.worker_kind,auto_assign=excluded.auto_assign,renewal_window=excluded.renewal_window,active=excluded.active,revision=excluded.revision").run(id,p.department,p.worker_kind,p.auto_assign,p.renewal_window,p.active,revision);
}
export function createRule(db,a,input,defaultCourse){
 admin(a);const name=text(input.name,"Requirement name"),job=text(input.job,"Job",100),p=settings(input);
 if(typeof input.required!=="boolean"||typeof input.practical!=="boolean")fail(400,"Specify required and practical settings.");
 if(p.auto_assign&&!input.required)fail(400,"Optional learning cannot be automatically assigned.");
 const due=integer(input.dueDays,"Due days",0,730),renew=integer(input.renewalDays,"Renewal days",1,3650),threshold=integer(input.threshold,"Assessment threshold",50,100),id=uid(),c=publishedCourse(db,a,input.courseId??defaultCourse);
 tx(db,()=>{db.prepare("INSERT INTO requirements VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)").run(id,...scope(a),name,job,c.id,+input.required,due,renew,threshold,+input.practical,a.id,now());savePolicy(db,id,p,1);audit(db,a,id,"requirement_created",{job,...p,required:input.required,due,renew,threshold,practical:input.practical});});
 return {id};
}
export function setDepartment(db,id,department){
 const dept=optional(department,"Department");db.prepare("INSERT INTO worker_departments VALUES(?,?) ON CONFLICT(worker_id) DO UPDATE SET department=excluded.department").run(id,dept);return dept;
}
// Called only in the administrator's existing transaction. Automation starts only the first cycle.
export function autoAssignNew(db,a,p,previous=null){
 const rules=siteRequirements(db,a).filter(r=>r.required&&r.auto_assign&&matches(r,p)&&(!previous||!matches(r,previous)));
 const created=[];for(const r of rules){if(assignmentDecision(db,p,r).previous)continue;const result=assign(db,a,p.id,r.id,false,false,"onboarding_or_profile_change");if(result.created)created.push({requirementId:r.id,assignmentId:result.id});}return created;
}
function preview(db,a,id,renewEarly){
 admin(a);if(typeof renewEarly!=="boolean")fail(400,"Choose whether to include upcoming renewals.");
 const r=requirement(db,a,id);if(!r.active||!r.required)fail(400,"Only active mandatory requirements can be applied in bulk.");
 const course=publishedCourse(db,a,r.course_id);
 const rows=visiblePeople(db,a).filter(p=>matches(r,p)).map(p=>{
  const d=assignmentDecision(db,p,r,renewEarly),due=datePlus(today(),r.due_days);
  const dueDate=d.reason==="Refresher due soon"&&d.last.valid_until<due?d.last.valid_until:due;
  return {workerId:p.id,name:p.name,job:p.job,department:p.department,kind:p.kind,create:d.create,reason:d.reason,dueDate:d.create?dueDate:d.previous.due_date,previous:d.previous?.id??null,record:d.last?{id:d.last.id,revision:d.last.revision,validUntil:d.last.valid_until,revokedAt:d.last.revoked_at}:null};
 });
 const plan={requirementId:r.id,revision:r.revision,courseVersion:course.version,asOf:today(),renewEarly,rows};const token=createHash("sha256").update(JSON.stringify(plan)).digest("hex");
 return {...plan,token,eligible:rows.length,created:rows.filter(x=>x.create).length,unchanged:rows.filter(x=>!x.create).length};
}
export function ruleRoute(db,a,path,method,input){
 const m=path.match(/^\/api\/requirements\/([a-zA-Z0-9-]+)\/(preview|apply|policy|retire)$/);
 if(m&&method==="POST"){
  admin(a);const [,id,action]=m,r=requirement(db,a,id);
  if(action==="preview")return {status:200,data:preview(db,a,id,input.renewEarly??false)};
  if(action==="apply")return {status:200,data:tx(db,()=>{
   const plan=preview(db,a,id,input.renewEarly??false);
   if(input.confirm!==true||input.token!==plan.token)fail(409,"Review a current preview before applying; the plan may have changed.");
   const results=plan.rows.filter(x=>x.create).map(x=>assign(db,a,x.workerId,id,false,plan.renewEarly,"reviewed_bulk_rule"));
   audit(db,a,id,"requirement_applied",{eligible:plan.eligible,created:results.filter(x=>x.created).length,renewEarly:plan.renewEarly,revision:r.revision});
   return {eligible:plan.eligible,created:results.filter(x=>x.created).length,unchanged:plan.unchanged};
  })};
  if(!r.active)fail(409,"This requirement is retired.");if(input.expectedRevision!==r.revision)fail(409,"Rule changed. Reload settings.");
  if(action==="retire"){
   if(input.confirm!==true)fail(400,"Confirm retirement; existing assignments and records will remain.");
   const reason=text(input.reason,"Retirement reason",1000);
   tx(db,()=>{savePolicy(db,id,{...r,active:0,auto_assign:0},r.revision+1);audit(db,a,id,"requirement_retired",{reason,previousRevision:r.revision});});
  }else{
   const p=settings(input,r);if(p.auto_assign&&!r.required)fail(400,"Optional learning cannot be automatically assigned.");
   const job=text(input.job,"Job",100);if(input.confirm!==true)fail(400,"Confirm applicability changes before saving.");
   tx(db,()=>{db.prepare("UPDATE requirements SET job=? WHERE id=?").run(job,id);savePolicy(db,id,p,r.revision+1);audit(db,a,id,"requirement_policy_updated",{previous:{job:r.job,department:r.department,kind:r.worker_kind,auto:r.auto_assign,window:r.renewal_window},current:{job,...p},revision:r.revision+1});});
  }
  return {status:200,data:requirement(db,a,id)};
 }
 const worker=path.match(/^\/api\/people\/([a-zA-Z0-9-]+)\/profile$/);
 if(worker&&method==="POST"){
  admin(a);const p=person(db,a,worker[1]),job=text(input.job,"Job",100),kind=validKind(input.kind);
  if(kind==="all")fail(400,"Select employee or contractor.");if(input.confirm!==true)fail(400,"Confirm profile change.");
  const department=optional(input.department,"Department");
  const result=tx(db,()=>{
   db.prepare("UPDATE users SET job=?,kind=? WHERE id=?").run(job,kind,p.id);setDepartment(db,p.id,department);
   audit(db,a,p.id,"worker_profile_updated",{previous:{job:p.job,department:p.department,kind:p.kind},current:{job,department,kind}});
   return autoAssignNew(db,a,person(db,a,p.id),p);
  });
  return {status:200,data:{autoAssigned:result.length}};
 }
 return null;
}
