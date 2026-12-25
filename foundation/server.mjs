import {portableImport} from "./portability.mjs";
import {developmentRoute,objectiveEvidence,reviewRoute} from "./development.mjs";
import {communityRoute,communityMedia} from "./community.mjs";
import {ruleRoute,createRule,setDepartment,autoAssignNew} from "./rules.mjs";
import {matches} from "./rule-policy.mjs";
import {workforceRoute,evidenceDownload,personalPortfolio} from "./workforce.mjs";
import {courseRoute,pageRoute,richEvidence} from "./course-routes.mjs";
import {rich,redactCourse,gradeRichExam} from "./catalog.mjs";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {fileURLToPath,pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {randomBytes} from "node:crypto";
import {openDatabase,seed,seedCatalog,catalogList,publishedCourse,uid,now,hashToken,passwordHash,verifyPassword,fail,text,integer,tx,audit,safeUser,scope,visiblePeople,person,requirement,siteRequirements,scopedAssignment,latest,summarizeAssignment,publicRecord,assign,enqueueRecord,syncSimulation} from "./db.mjs";
import {course,publicCourse,scoreExam,today,datePlus,recordValidity} from "./training.mjs";
const ROOT=fileURLToPath(new URL(".",import.meta.url));
const assets={
 "/":["public/index.html","text/html; charset=utf-8"],"/app.js":["public/app.js","text/javascript; charset=utf-8"],"/styles.css":["public/styles.css","text/css; charset=utf-8"],"/studio.js":["public/studio.js","text/javascript; charset=utf-8"],"/workforce.js":["public/workforce.js","text/javascript; charset=utf-8"],"/rules.js":["public/rules.js","text/javascript; charset=utf-8"],"/development.js":["public/development.js","text/javascript; charset=utf-8"],"/community.js":["public/community.js","text/javascript; charset=utf-8"],"/haul-road.webp":["../learning-lab/assets/haul-road.webp","image/webp"],"/conveyor.webp":["../learning-lab/assets/conveyor.webp","image/webp"],"/visibility-demo.mp4":["../learning-lab/assets/visibility-demo.mp4","video/mp4"],"/visibility-demo.vtt":["../learning-lab/assets/visibility-demo.vtt","text/vtt"],"/crest.png":["../learning-lab/assets/skyfire-crest.png","image/png"],"/haul-truck.webp":["../learning-lab/assets/haul-truck.webp","image/webp"]
};
const headers={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; media-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'","X-Frame-Options":"DENY"};
function json(res,status,value,extra={}){res.writeHead(status,{...headers,"Content-Type":"application/json; charset=utf-8",...extra});res.end(JSON.stringify(value));}
async function body(req,limit=524288){
 if(!String(req.headers["content-type"]??"").startsWith("application/json"))fail(415,"JSON request expected.");
 let bytes=0;const chunks=[];for await(const chunk of req){bytes+=chunk.length;if(bytes>limit)fail(413,"Request too large.");chunks.push(chunk);}
 try{const parsed=JSON.parse(Buffer.concat(chunks).toString("utf8"));if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw Error();return parsed;}catch{fail(400,"Invalid JSON request.");}
}
const cookie=req=>String(req.headers.cookie??"").split(";").map(v=>v.trim()).find(v=>v.startsWith("sfedu="))?.slice(6);
const setCookie=token=>"sfedu="+token+"; Path=/; Max-Age=28800; HttpOnly; SameSite=Strict";
function current(db,req){
 const token=cookie(req);if(!token||!/^[a-f0-9]{64}$/.test(token))return null;
 return db.prepare("SELECT u.*,s.csrf FROM sessions s JOIN users u ON s.user_id=u.id WHERE s.token_hash=? AND s.expires>? AND u.enabled=1").get(hashToken(token),Date.now())??null;
}
function requireRole(actor,roles){if(!roles.includes(actor.role))fail(403,"This action requires an authorized staff role.");}
function unfinished(db,a){if(db.prepare("SELECT id FROM training_records WHERE assignment_id=?").get(a.id))fail(409,"This cycle has an issued record. Start a new eligible cycle instead.");}
function staffReview(actor){return actor.role==="admin"||actor.role==="instructor";}
function readScope(db,actor){
 const people=visiblePeople(db,actor),ids=new Set(people.map(p=>p.id));
 const assignments=db.prepare("SELECT * FROM assignments WHERE org_id=? AND site_id=? ORDER BY rowid DESC").all(...scope(actor)).filter(a=>ids.has(a.worker_id)).map(a=>summarizeAssignment(db,a));
 return {people:people.map(safeUser),assignments};
}
function state(db,actor){
 const view=readScope(db,actor);
 return {me:safeUser(actor.role==="learner"?person(db,actor,actor.id):actor),csrf:actor.csrf,site:db.prepare("SELECT name FROM sites WHERE id=? AND org_id=?").get(actor.site_id,actor.org_id).name,org:db.prepare("SELECT name FROM organizations WHERE id=?").get(actor.org_id).name,...view,course:publicCourse(),catalog:catalogList(db,actor,false),requirements:actor.role==="learner"?[]:siteRequirements(db,actor),staff:actor.role==="admin"?db.prepare("SELECT * FROM users WHERE org_id=? AND site_id=? AND role<>'learner'").all(...scope(actor)).map(safeUser):[]};
}
function detail(db,actor,a){
 const snapshot=JSON.parse(a.snapshot),attemptCount=db.prepare("SELECT COUNT(*) n FROM assessments WHERE assignment_id=?").get(a.id).n,view={assignment:summarizeAssignment(db,a),course:rich(snapshot)?redactCourse(snapshot,attemptCount):publicCourse(snapshot)};
 if(actor.role==="learner"||staffReview(actor))view.objectiveEvidence=objectiveEvidence(db,a,snapshot);
 if(rich(snapshot)&&(actor.role==="learner"||staffReview(actor)))Object.assign(view,richEvidence(db,a,snapshot,staffReview(actor)));
 if(actor.role==="learner"||staffReview(actor)){
   view.practice=rich(snapshot)?[]:db.prepare("SELECT * FROM practice_attempts WHERE assignment_id=? ORDER BY rowid").all(a.id).map(p=>{const l=snapshot.lessons.find(x=>x.id===p.objective_id);return {id:p.id,objectiveId:p.objective_id,title:l.title,choice:l.practice.options[p.choice],correct:!!p.correct,at:p.at};});
   view.assessments=db.prepare("SELECT * FROM assessments WHERE assignment_id=? ORDER BY rowid").all(a.id).map(x=>({id:x.id,score:x.score,passed:!!x.passed,criticalPassed:!!x.critical_passed,items:JSON.parse(x.answers),at:x.at}));
 }
 if(actor.role!=="learner")view.evaluations=db.prepare("SELECT e.*,u.name evaluator FROM evaluations e JOIN users u ON u.id=e.evaluator_id WHERE assignment_id=? ORDER BY e.rowid").all(a.id).map(x=>({id:x.id,evaluator:x.evaluator,criteria:JSON.parse(x.criteria),passed:!!x.passed,note:x.note,at:x.at}));
 if(staffReview(actor))view.history=db.prepare("SELECT a.event,a.at,a.payload,u.name actor FROM audit a JOIN users u ON u.id=a.actor_id WHERE a.entity_id=? AND a.org_id=? AND a.site_id=? ORDER BY a.rowid").all(a.id,...scope(actor)).map(x=>({...x,payload:JSON.parse(x.payload)}));
 return view;
}
function responseRecord(db,actor,a){
 const record=db.prepare("SELECT * FROM training_records WHERE assignment_id=?").get(a.id);if(!record)fail(404,"No issued record for this assignment.");return {record:publicRecord(record),person:person(db,actor,a.worker_id).name,courseTitle:JSON.parse(a.snapshot).title,issuer:db.prepare("SELECT name FROM users WHERE id=?").get(record.approved_by).name,scope:"Fictional demonstration; not MSHA/OSHA certification or authorization."};
}
export function createApp({dbPath=":memory:",db:provided}={}){
 const db=provided??openDatabase(dbPath);seed(db);seedCatalog(db);
 let attempts=new Map();
 const server=createServer(async(req,res)=>{
  try{
   const host=req.headers.host;
   // Deliberately local-only. Reject names other than the bound loopback address.
   if(!/^127\.0\.0\.1:\d+$/.test(host??"")||host!=="127.0.0.1:"+server.address().port)fail(403,"Use the local loopback address shown at startup.");
   const url=new URL(req.url,"http://"+host),path=url.pathname,method=req.method;
   if(method==="GET"&&assets[path]){const [file,type]=assets[path],content=await readFile(resolve(ROOT,file));
    const h={...headers,"Content-Type":type,"Content-Length":content.length,...(type==="video/mp4"?{"Accept-Ranges":"bytes"}:{})};
    if(type==="video/mp4"&&req.headers.range){const m=String(req.headers.range).match(/^bytes=(\d*)-(\d*)$/);
     if(!m||(!m[1]&&!m[2])){res.writeHead(416,{...headers,"Content-Range":"bytes */"+content.length});return res.end();}
     const start=m[1]?Number(m[1]):Math.max(0,content.length-Number(m[2])),end=m[1]&&m[2]?Math.min(content.length-1,Number(m[2])):content.length-1;
     if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>end||start>=content.length){res.writeHead(416,{...headers,"Content-Range":"bytes */"+content.length});return res.end();}
     res.writeHead(206,{...h,"Content-Range":"bytes "+start+"-"+end+"/"+content.length,"Content-Length":end-start+1});return res.end(content.subarray(start,end+1));
    }
    res.writeHead(200,h);return res.end(content);}
   if(!path.startsWith("/api/"))fail(404,"Not found.");
   if(!["GET","POST"].includes(method))fail(405,"Method not allowed.");
   if(method==="POST"&&req.headers.origin!=="http://"+host)fail(403,"Same-origin requests only.");
   if(path==="/api/login"&&method==="POST"){
    const input=await body(req);const username=text(input.username,"Username",80).toLowerCase(),password=text(input.password,"Password",160);
    const attempt=attempts.get(username)??{n:0,until:Date.now()+60000};
    if(Date.now()>attempt.until){attempt.n=0;attempt.until=Date.now()+60000;}
    if(attempt.n>=8)fail(429,"Too many attempts. Try again in one minute.");
    const u=db.prepare("SELECT * FROM users WHERE username=? AND enabled=1").get(username);
    if(!u||!verifyPassword(password,u.password_hash)){attempt.n++;attempts.set(username,attempt);if(attempts.size>1000)attempts=new Map([[username,attempt]]);fail(401,"Invalid fictional account credentials.");}
    attempts.delete(username);
    const token=randomBytes(32).toString("hex"),csrf=randomBytes(24).toString("hex");
    tx(db,()=>{db.prepare("DELETE FROM sessions WHERE expires<=?").run(Date.now());const old=cookie(req);if(old)db.prepare("DELETE FROM sessions WHERE token_hash=?").run(hashToken(old));db.prepare("INSERT INTO sessions VALUES(?,?,?,?)").run(hashToken(token),u.id,csrf,Date.now()+8*3600000);audit(db,u,u.id,"signed_in");});
    return json(res,200,state(db,{...u,csrf}),{"Set-Cookie":setCookie(token)});
   }
   const actor=current(db,req);if(!actor)fail(401,"Sign in with a fictional account.");
   if(method==="POST"&&req.headers["x-csrf-token"]!==actor.csrf)fail(403,"Session verification failed; reload and sign in.");
   if(path==="/api/state"&&method==="GET")return json(res,200,state(db,actor));
   if(path==="/api/logout"&&method==="POST"){
    db.prepare("DELETE FROM sessions WHERE token_hash=?").run(hashToken(cookie(req)));return json(res,200,{ok:true},{"Set-Cookie":"sfedu=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict"});
   }
   if(path==="/api/learning"||path.startsWith("/api/learning/")){
    const m=path.match(/^\/api\/learning\/([a-zA-Z0-9-]+)\/(media|captions)$/);
    if(m&&method==="GET"){
     const f=communityMedia(db,actor,m[1],m[2]==="captions"),n=f.bytes.length,h={...headers,"Content-Type":f.mime,"Accept-Ranges":"bytes","Content-Length":n};
     if(req.headers.range&&m[2]==="media"){
      const range=String(req.headers.range).match(/^bytes=(\d*)-(\d*)$/),start=range?.[1]?Number(range[1]):Math.max(0,n-Number(range?.[2])),end=range?.[1]&&range?.[2]?Math.min(n-1,Number(range[2])):n-1;
      if(!range||(!range[1]&&!range[2])||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>end||start>=n){res.writeHead(416,{...headers,"Content-Range":"bytes */"+n});return res.end();}
      res.writeHead(206,{...h,"Content-Range":"bytes "+start+"-"+end+"/"+n,"Content-Length":end-start+1});return res.end(f.bytes.subarray(start,end+1));
     }
     res.writeHead(200,h);return res.end(f.bytes);
    }
    const r=communityRoute(db,actor,path,method,method==="POST"?await body(req,path.endsWith("/media")?11500000:524288):null);return json(res,r.status,r.data);
   }
   if(path==="/api/pathway"&&method==="GET"){requireRole(actor,["learner"]);return json(res,200,db.prepare("SELECT * FROM assignments WHERE org_id=? AND site_id=? AND worker_id=? ORDER BY rowid DESC").all(...scope(actor),actor.id).map(a=>({id:a.id,courseTitle:JSON.parse(a.snapshot).title,courseVersion:a.course_version,cycle:a.cycle,evidence:objectiveEvidence(db,a,JSON.parse(a.snapshot))})));}
   if(/^\/api\/(insights|coaching|feedback)(?:\/|$)/.test(path)){const r=developmentRoute(db,actor,path,method,method==="POST"?await body(req):null);return json(res,r.status,r.data);}
   const review=path.match(/^\/api\/assignment\/([a-zA-Z0-9-]+)\/review\/([a-zA-Z0-9_-]+)$/);
   if(review){const a=scopedAssignment(db,actor,review[1]);return json(res,200,reviewRoute(db,actor,a,JSON.parse(a.snapshot),method,method==="POST"?await body(req):null,review[2]));}
   if((path==="/api/workforce/portfolio/preview"||path==="/api/workforce/portfolio/import")&&method==="POST")return json(res,200,portableImport(db,actor,await body(req),path.endsWith("/import")));
   if(path==="/api/workforce/portfolio"&&method==="GET"){return json(res,200,personalPortfolio(db,actor),{"Content-Disposition":"attachment; filename=\"skyfire-personal-portfolio-demo.json\""});}
   if(path==="/api/workforce"||path.startsWith("/api/workforce/")){
    const attachment=path.match(/^\/api\/workforce\/attachment\/([a-zA-Z0-9-]+)$/);
    if(attachment&&method==="GET"){const f=evidenceDownload(db,actor,attachment[1]);res.writeHead(200,{...headers,"Content-Type":"application/octet-stream","Content-Disposition":"attachment; filename=\""+f.filename+"\"","Content-Length":f.bytes.length});return res.end(f.bytes);}
    const result=workforceRoute(db,actor,path,method,method==="POST"?await body(req,1500000):null);return json(res,result.status,result.data);
   }
   if(path==="/api/courses"||path.startsWith("/api/course/")||path==="/api/electives"||path==="/api/electives/enroll"){
    const result=courseRoute(db,actor,path,method,method==="POST"?await body(req):null);
    if(result)return json(res,result.status,result.data);
   }
   if((path.startsWith("/api/requirements/")||path.startsWith("/api/people/"))&&method==="POST"){const result=ruleRoute(db,actor,path,method,await body(req));if(result)return json(res,result.status,result.data);fail(404,"Not found.");}
   if(path==="/api/people"&&method==="POST"){
    requireRole(actor,["admin"]);const input=await body(req),name=text(input.name,"Fictional learner name"),job=text(input.job,"Job",100),username=text(input.username,"Username",80).toLowerCase(),kind=input.kind;
    if(!/^demo-[a-z0-9-]{2,40}$/.test(username))fail(400,"Use a unique username beginning demo-.");
    if(!["employee","contractor"].includes(kind))fail(400,"Select employee or contractor.");
    if(db.prepare("SELECT id FROM users WHERE username=?").get(username))fail(409,"Username already exists.");
    let supervisor=null;if(input.supervisorId){const s=db.prepare("SELECT id FROM users WHERE id=? AND role='supervisor' AND org_id=? AND site_id=? AND enabled=1").get(input.supervisorId,...scope(actor));if(!s)fail(400,"Supervisor is outside your scope.");supervisor=s.id;}
    const id=uid(),password=randomBytes(12).toString("base64url");
    const autoAssigned=tx(db,()=>{db.prepare("INSERT INTO users(id,org_id,site_id,name,username,password_hash,role,job,supervisor_id,kind) VALUES(?,?,?,?,?,?,'learner',?,?,?)").run(id,...scope(actor),name,username,passwordHash(password),job,supervisor,kind);const department=setDepartment(db,id,input.department);audit(db,actor,id,"fictional_learner_created",{job,kind,department});return autoAssignNew(db,actor,person(db,actor,id)).length;});
    return json(res,201,{id,username,password,autoAssigned});
   }
   if(path==="/api/permissions"&&method==="POST"){
    requireRole(actor,["admin"]);const input=await body(req);
    const u=db.prepare("SELECT * FROM users WHERE id=? AND org_id=? AND site_id=? AND role IN ('instructor','supervisor')").get(input.userId??"",...scope(actor));if(!u)fail(404,"Staff member not found.");
    for(const k of ["assign","evaluate","approve"])if(typeof input[k]!=="boolean")fail(400,"Permission toggles must be explicit.");
    tx(db,()=>{db.prepare("UPDATE users SET can_assign=?,can_evaluate=?,can_approve=? WHERE id=?").run(+input.assign,+input.evaluate,+input.approve,u.id);audit(db,actor,u.id,"permissions_updated",{assign:input.assign,evaluate:input.evaluate,approve:input.approve});});
    return json(res,200,{ok:true});
   }
   if(path==="/api/requirements"&&method==="POST"){return json(res,201,createRule(db,actor,await body(req),course.id));}
   if(path==="/api/assign"&&method==="POST"){
    const input=await body(req);return json(res,200,tx(db,()=>assign(db,actor,input.workerId,input.requirementId,false,input.renewEarly===true)));
   }
   const m=path.match(/^\/api\/assignment\/([a-zA-Z0-9-]+)(?:\/(practice|activity|reflection|complete-page|assessment|evaluation|approve|revoke|record))?$/);
   if(m){
    const a=scopedAssignment(db,actor,m[1]),snapshot=JSON.parse(a.snapshot),action=m[2];
    if(method==="GET"&&!action)return json(res,200,detail(db,actor,a));
    if(method==="GET"&&action==="record")return json(res,200,responseRecord(db,actor,a));
    if(method!=="POST"||!action)fail(405,"Method not allowed.");
    const input=await body(req);
    if(["activity","reflection","complete-page"].includes(action))return json(res,200,pageRoute(db,actor,a,snapshot,action,input));
    if(action==="practice"){
     if(rich(snapshot))fail(400,"Use page activities for this learning format.");
     requireRole(actor,["learner"]);unfinished(db,a);if(latest(db,"assessments",a.id)?.passed)fail(409,"Assessment already passed. Review existing evidence.");
     const l=snapshot.lessons.find(x=>x.id===input.objectiveId);if(!l)fail(400,"Unknown objective.");
     const choice=integer(input.choice,"Answer",0,l.practice.options.length-1),correct=choice===l.practice.correct;
     tx(db,()=>{db.prepare("INSERT INTO practice_attempts VALUES(?,?,?,?,?,?)").run(uid(),a.id,l.id,choice,+correct,now());audit(db,actor,a.id,"practice_attempt",{objective:l.id,correct});});
     return json(res,200,{correct,explanation:l.practice.explanation});
    }
    if(action==="assessment"){
     requireRole(actor,["learner"]);unfinished(db,a);
     const s=summarizeAssignment(db,a);
     if(s.completedObjectives.length!==snapshot.lessons.length)fail(409,"Complete practice for each objective before assessment.");
     if(s.assessmentPassed)fail(409,"The independent assessment has already passed.");
     let result;try{result=rich(snapshot)?gradeRichExam(snapshot,input.formId,input.answers,db.prepare("SELECT COUNT(*) n FROM assessments WHERE assignment_id=?").get(a.id).n,a.threshold):scoreExam(snapshot,input.answers,a.threshold);}catch(e){fail(400,e.message);}
     tx(db,()=>{db.prepare("INSERT INTO assessments VALUES(?,?,?,?,?,?,?)").run(uid(),a.id,result.percent,+result.criticalPassed,+result.passed,JSON.stringify(result.items),now());audit(db,actor,a.id,"assessment_submitted",{score:result.percent,criticalPassed:result.criticalPassed,passed:result.passed});});
     return json(res,200,result);
    }
    if(action==="evaluation"){
     if(actor.role==="learner"||!actor.can_evaluate)fail(403,"Designated evaluator permission required.");unfinished(db,a);
     if(!a.practical)fail(409,"This training cycle does not require practical evaluation.");
     if(!latest(db,"assessments",a.id)?.passed)fail(409,"Independent assessment has not passed.");
     if(latest(db,"evaluations",a.id)?.passed)fail(409,"A passing evaluation is already recorded.");
     const note=text(input.note,"Fictional observation context",2000),c=input.criteria;
     if(!c||Object.keys(c).length!==snapshot.criteria.length||!snapshot.criteria.every(x=>typeof c[x.id]==="boolean"))fail(400,"Mark every practical criterion.");
     const passed=snapshot.criteria.every(x=>c[x.id]);
     tx(db,()=>{db.prepare("INSERT INTO evaluations VALUES(?,?,?,?,?,?,?)").run(uid(),a.id,actor.id,JSON.stringify(c),+passed,note,now());audit(db,actor,a.id,"practical_evaluated",{passed});});
     return json(res,200,{passed});
    }
    if(action==="approve"){
     if(actor.role==="learner"||!actor.can_approve)fail(403,"Designated record approval permission required.");unfinished(db,a);
     if(input.confirm!==true)fail(400,"Confirm this is an illustrative record, not official certification.");
     const assessment=latest(db,"assessments",a.id),evaluation=latest(db,"evaluations",a.id);
     if(!assessment?.passed||(a.practical&&!evaluation?.passed))fail(409,"Required learning or practical evidence is incomplete.");
     const id=uid();
     const r=tx(db,()=>{db.prepare("INSERT INTO training_records(id,assignment_id,org_id,site_id,worker_id,course_id,course_version,issued_at,valid_until,approved_by,assessment_id,evaluation_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").run(id,a.id,a.org_id,a.site_id,a.worker_id,a.course_id,a.course_version,now(),datePlus(today(),a.renewal_days),actor.id,assessment.id,evaluation?.id??null);const record=db.prepare("SELECT * FROM training_records WHERE id=?").get(id);enqueueRecord(db,actor,record,"issued");audit(db,actor,a.id,"demo_record_approved",{recordId:id});return record;});
     return json(res,201,publicRecord(r));
    }
    if(action==="revoke"){
     if(actor.role==="learner"||!actor.can_approve)fail(403,"Designated record approval permission required.");
     const reason=text(input.reason,"Reason for revocation",1000),record=db.prepare("SELECT * FROM training_records WHERE assignment_id=?").get(a.id);
     if(!record||record.revoked_at)fail(409,"There is no active record to revoke.");
     const r=tx(db,()=>{db.prepare("UPDATE training_records SET revoked_at=?,revoked_by=?,revoke_reason=?,revision=revision+1 WHERE id=?").run(now(),actor.id,reason,record.id);const updated=db.prepare("SELECT * FROM training_records WHERE id=?").get(record.id);enqueueRecord(db,actor,updated,"revoked");audit(db,actor,a.id,"demo_record_revoked",{recordId:record.id,reason});return updated;});
     return json(res,200,publicRecord(r));
    }
   }
   if(path==="/api/export"&&method==="GET"){
    const {people,assignments}=readScope(db,actor);
    // Deliberately do not export formative answers, internal evaluation notes, passwords, or documents.
    return json(res,200,{schema:"skyfire.training-portfolio.demo.v1",exportedAt:now(),scope:"Fictional summary; not accepted credentials, certification or restore package",people:people.map(p=>({id:p.id,name:p.name,job:p.job})),records:assignments.filter(a=>a.record).map(a=>a.record)},{"Content-Disposition":"attachment; filename=\"skyfire-fictional-training-records.json\""});
   }
   if(path==="/api/integration"&&method==="GET"){
    requireRole(actor,["admin"]);const outbox=db.prepare("SELECT * FROM outbox WHERE org_id=? AND site_id=? ORDER BY rowid DESC").all(...scope(actor)).map(r=>({id:r.id,recordId:r.record_id,revision:r.revision,state:r.state,createdAt:r.created_at,deliveredAt:r.delivered_at,event:JSON.parse(r.payload)}));
    const projection=db.prepare("SELECT * FROM intelligence_projection WHERE org_id=? AND site_id=? ORDER BY verified_at DESC").all(...scope(actor)).map(r=>{const v=JSON.parse(r.payload),pending=outbox.some(e=>e.recordId===r.record_id&&e.state==="pending");return {recordId:r.record_id,event:v,verifiedAt:r.verified_at,stale:pending,status:pending?"Stale — update pending":v.revokedAt?"Revoked":v.validUntil<today()?"Expired":"Current (demo record only)"};});
    return json(res,200,{mode:"local simulation only; no external service is configured",outbox,projection});
   }
   if(path==="/api/integration/sync"&&method==="POST"){
    const input=await body(req);if(typeof input.available!=="boolean")fail(400,"Choose simulator availability.");
    return json(res,200,tx(db,()=>syncSimulation(db,actor,input.available)));
   }
   fail(404,"Not found.");
  }catch(e){const code=e.status??500;if(code===500)console.error("Foundation request failed:",e.message);if(!res.headersSent)json(res,code,{error:code===500?"Unexpected local server error. See development console.":e.message});else res.end();}
 });
 return {db,server,listen(port=0){return new Promise((res,rej)=>{server.once("error",rej);server.listen(port,"127.0.0.1",()=>{server.off("error",rej);res("http://127.0.0.1:"+server.address().port);});});},async close(){if(server.listening)await new Promise((res,rej)=>server.close(e=>e?rej(e):res()));if(!provided)db.close();}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const dbPath=process.env.SKYFIRE_EDU_DB||resolve(ROOT,"data/education.sqlite");
 const port=Number(process.env.PORT||8081);if(!Number.isInteger(port)||port<1||port>65535)throw Error("Invalid port");
 const app=createApp({dbPath});const url=await app.listen(port);
 console.log("SkyFire Education v0.8 local fictional development:",url,"\nDo not enter real data or expose this server to any network.");
 for(const sig of ["SIGINT","SIGTERM"])process.once(sig,async()=>{await app.close();process.exit(0);});
}
