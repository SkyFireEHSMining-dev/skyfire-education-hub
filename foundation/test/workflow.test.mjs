import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,existsSync,readFileSync} from "node:fs";
import {request} from "node:http";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createApp} from "../server.mjs";
import {openDatabase} from "../db.mjs";
import {recordValidity,scoreExam,course} from "../training.mjs";
async function client(url,username){
 let cookie="",csrf="";
 async function req(path,{method="GET",body,origin=url,token=csrf,want=200}={}){
  const headers={};if(cookie)headers.Cookie=cookie;
  if(method==="POST"){headers.Origin=origin;headers["Content-Type"]="application/json";if(token)headers["X-CSRF-Token"]=token;}
  const r=await fetch(url+"/api/"+path,{method,headers,body:method==="POST"?JSON.stringify(body??{}):undefined});
  const data=await r.json();
  assert.equal(r.status,want,method+" "+path+" returned "+r.status+": "+JSON.stringify(data));
  if(r.headers.get("set-cookie"))cookie=r.headers.get("set-cookie").split(";")[0];
  if(data.csrf)csrf=data.csrf;return data;
 }
 if(username)await req("login",{method:"POST",body:{username,password:"SkyFireDemo-Only!"}});
 return {get:(path,want)=>req(path,{want:want??200}),post:(path,body,want=200)=>req(path,{method:"POST",body,want}),req};
}
test("complete persistent workflow, private response details, scoped access and simulated synchronization",async()=>{
 const dir=mkdtempSync(join(tmpdir(),"skyfire-edu-"));
 const dbPath=join(dir,"education.sqlite");
 let app=createApp({dbPath});
 try{
  const url=await app.listen();
  const admin=await client(url,"admin"),learner=await client(url,"jordan"),instructor=await client(url,"instructor"),supervisor=await client(url,"supervisor"),other=await client(url,"other"),granite=await client(url,"granite"),avery=await client(url,"avery"),guest=await client(url);
  await guest.get("state",401);
  assert.equal((await admin.get("state")).people.length,2);
  assert.equal((await supervisor.get("state")).people.length,1);
  assert.equal((await learner.get("state")).people.length,1);
  assert.equal((await other.get("state")).people.length,1);
  const assignInput={workerId:"jordan",requirementId:"req-haulage"};
  await admin.req("assign",{method:"POST",body:assignInput,token:"bogus",want:403});
  await admin.req("assign",{method:"POST",body:assignInput,origin:"http://evil.example",want:403});
  await learner.post("assign",assignInput,403);
  await admin.post("assign",{workerId:"granite-worker",requirementId:"req-haulage"},404);
  await supervisor.post("assign",{workerId:"avery",requirementId:"req-haulage"},404);
  const created=await admin.post("assign",assignInput);assert.equal(created.created,true);
  const id=created.id,path="assignment/"+id+"/";
  assert.equal((await admin.post("assign",assignInput)).created,false);
  await other.get("assignment/"+id,404);await granite.get("assignment/"+id,404);await avery.get("assignment/"+id,404);
  await other.post(path+"approve",{confirm:true},404);
  const learnerDetail=await learner.get("assignment/"+id);
  assert.equal(learnerDetail.course.exam[0].correct,undefined);
  assert.equal(learnerDetail.course.lessons[0].practice.correct,undefined);
  const correct={q1:1,q2:0,q3:1,q4:0,q5:2};
  await learner.post(path+"assessment",{answers:correct},409);
  await admin.post(path+"approve",{confirm:true},409);
  await instructor.post(path+"evaluation",{note:"Synthetic note",criteria:{}},409);
  const wrong=await learner.post(path+"practice",{objectiveId:"visibility",choice:0});assert.equal(wrong.correct,false);
  const answers=[["visibility",1],["communication",0],["conditions",2]];
  for(const [objectiveId,choice] of answers){assert.equal((await learner.post(path+"practice",{objectiveId,choice})).correct,true);}
  assert.equal((await instructor.get("assignment/"+id)).practice.length,4);
  assert.equal((await supervisor.get("assignment/"+id)).practice,undefined);
  const criticalFail=await learner.post(path+"assessment",{answers:{...correct,q1:0}});
  assert.equal(criticalFail.percent,80);assert.equal(criticalFail.passed,false);assert.equal(criticalFail.criticalPassed,false);
  const passed=await learner.post(path+"assessment",{answers:correct});assert.equal(passed.percent,100);assert.equal(passed.passed,true);
  await learner.post(path+"assessment",{answers:correct},409);
  await admin.post(path+"approve",{confirm:true},409);
  await supervisor.post(path+"evaluation",{note:"Synthetic",criteria:{}},403);
  const all={recognition:true,separation:true,communication:true,reassess:true};
  assert.equal((await instructor.post(path+"evaluation",{note:"Fictional observation; communication not yet demonstrated.",criteria:{...all,communication:false}})).passed,false);
  await admin.post(path+"approve",{confirm:true},409);
  assert.equal((await instructor.post(path+"evaluation",{note:"Fictional supervised exercise; all four observations met.",criteria:all})).passed,true);
  await instructor.post(path+"approve",{confirm:true},403);
  await admin.post(path+"approve",{confirm:false},400);
  const issued=await admin.post(path+"approve",{confirm:true},201);
  assert.equal(issued.status,"Current");assert.equal(issued.authorization,false);
  await admin.post(path+"approve",{confirm:true},409);
  const record=await supervisor.get(path+"record");assert.equal(record.record.id,issued.id);
  assert.equal((await learner.get("export")).records[0].id,issued.id);
  assert.equal((await avery.get("export")).records.length,0);
  const queued=await admin.get("integration");assert.equal(queued.outbox.length,1);assert.equal(queued.outbox[0].event.answers,undefined);
  assert.equal((await admin.post("integration/sync",{available:false})).pending,1);
  assert.equal((await admin.get("integration")).projection.length,0);
  assert.equal((await admin.post("integration/sync",{available:true})).simulated,1);
  assert.equal((await admin.post("integration/sync",{available:true})).simulated,0);
  await supervisor.get("integration",403);
  assert.equal((await admin.get("integration")).projection[0].status,"Current (demo record only)");
  assert.equal((await admin.post(path+"revoke",{reason:"Synthetic record correction."})).revision,2);
  assert.equal((await admin.get("integration")).projection[0].stale,true);
  await admin.post("integration/sync",{available:true});
  assert.equal((await admin.get("integration")).projection[0].status,"Revoked");
  const renewal=await admin.post("assign",assignInput);assert.equal(renewal.created,true);
  assert.equal((await learner.get("assignment/"+renewal.id)).assignment.cycle,2);
  assert.equal((await learner.get(path+"record")).record.status,"Revoked");
  assert.equal((await instructor.get("assignment/"+id)).assessments.length,2);
  assert.equal((await supervisor.get("assignment/"+id)).assessments,undefined);
  assert.equal((await admin.get("state")).assignments.length,2);
  assert.equal((await other.get("integration")).outbox.length,0);
  await app.close();app=null;
  assert.ok(existsSync(dbPath));
  app=createApp({dbPath});const next=await app.listen(),again=await client(next,"admin");
  assert.equal((await again.get("state")).assignments.length,2);
  assert.equal((await again.get("integration")).projection[0].event.revision,2);
  assert.equal(app.db.prepare("PRAGMA integrity_check").get().integrity_check,"ok");
 }finally{if(app)await app.close();rmSync(dir,{recursive:true,force:true});}
});
test("workforce onboarding, optional requirements, authorization changes and site limitations",async()=>{
 const app=createApp();try{
  const url=await app.listen(),admin=await client(url,"admin"),instructor=await client(url,"instructor"),supervisor=await client(url,"supervisor");
  const created=await admin.post("people",{name:"Fictional Sample",username:"demo-sample",job:"Mine worker",kind:"contractor",supervisorId:"supervisor"},201);
  assert.ok(created.password);assert.equal((await supervisor.get("state")).people.length,2);
  const onboard=await client(url);
  const s=await onboard.post("login",{username:created.username,password:created.password});assert.equal(s.me.id,created.id);assert.equal(s.people.length,1);
  const optional=await admin.post("requirements",{name:"Optional practice",job:"All jobs",required:false,practical:false,dueDays:7,renewalDays:180,threshold:80},201);
  await admin.post("requirements/"+optional.id+"/preview",{},400);
  const plan=await admin.post("requirements/req-haulage/preview",{});
  const batch=await admin.post("requirements/req-haulage/apply",{confirm:true,token:plan.token});
  assert.equal(batch.eligible,2);assert.equal(batch.created,2);
  const next=await admin.post("requirements/req-haulage/preview",{});assert.equal((await admin.post("requirements/req-haulage/apply",{confirm:true,token:next.token})).created,0);
  await instructor.post("assign",{workerId:created.id,requirementId:optional.id},403);
  await admin.post("permissions",{userId:"instructor",assign:true,evaluate:true,approve:false});
  assert.equal((await instructor.post("assign",{workerId:created.id,requirementId:optional.id})).created,true);
  await admin.post("permissions",{userId:"other-admin",assign:true,evaluate:true,approve:true},404);
  await instructor.post("permissions",{userId:"supervisor",assign:true,evaluate:true,approve:true},403);
  const roster=await admin.get("state");assert.ok(roster.people.every(p=>p.password_hash===undefined));
  const anonymousResponse=await fetch(url+"/app.js");assert.equal(anonymousResponse.status,200);
  // Fetch normalizes Host. Use the low-level HTTP client to send the actual crafted header.
  const badHost=await new Promise((resolve,reject)=>{const req=request(url+"/",{headers:{Host:"example.invalid"}},res=>{res.resume();resolve(res.statusCode);});req.on("error",reject);req.end();});assert.equal(badHost,403);
  assert.equal((await fetch(url+"/crest.png")).status,200);assert.equal((await fetch(url+"/haul-truck.webp")).status,200);
 }finally{await app.close();}
});
test("pure scoring, validity, schema version gate",()=>{
 assert.throws(()=>scoreExam(course,{q1:1},80));
 assert.equal(recordValidity({valid_until:"2026-12-24",revoked_at:null},"2026-12-25"),"Expired");
 assert.equal(recordValidity({valid_until:"2026-12-24",revoked_at:null},"2026-12-24"),"Current");
 assert.equal(recordValidity({valid_until:"2027-01-01",revoked_at:"2026-12-24"},"2026-12-24"),"Revoked");
 const dir=mkdtempSync(join(tmpdir(),"skyfire-schema-")),file=join(dir,"v.sqlite");try{const db=openDatabase(file);db.prepare("UPDATE meta SET value='999' WHERE key='schema'").run();db.close();assert.throws(()=>openDatabase(file),/Unsupported schema/);}finally{rmSync(dir,{recursive:true,force:true});}
});

test("offline SQLite backup creates verified independent copy",()=>{
 const dir=mkdtempSync(join(tmpdir(),"skyfire-backup-")),source=join(dir,"source.sqlite"),destination=join(dir,"copy.sqlite");
 try{
   const app=createApp({dbPath:source});app.db.close();
   const result=spawnSync(process.execPath,[fileURLToPath(new URL("../backup.mjs",import.meta.url)),destination],{env:{...process.env,SKYFIRE_EDU_DB:source},encoding:"utf8"});
   assert.equal(result.status,0,result.stderr);
   const manifest=JSON.parse(readFileSync(destination+".json","utf8"));
   assert.equal(manifest.integrity,"ok");assert.equal(manifest.sha256,createHash("sha256").update(readFileSync(destination)).digest("hex"));
   const restored=openDatabase(destination);
   assert.equal(restored.prepare("SELECT count(*) n FROM users").get().n,9);
   assert.equal(restored.prepare("PRAGMA integrity_check").get().integrity_check,"ok");
   restored.close();
 }finally{rmSync(dir,{recursive:true,force:true});}
});
