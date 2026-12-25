import test from "node:test";
import assert from "node:assert/strict";
import {createApp} from "../server.mjs";
import {datePlus,today} from "../training.mjs";
async function client(url,user,password="SkyFireDemo-Only!"){
 let cookie,csrf;
 const req=async(path,body,want=200)=>{
  const headers=body===undefined?{}:{"Content-Type":"application/json",Origin:url,"X-CSRF-Token":csrf??""};
  if(cookie)headers.Cookie=cookie;
  const r=await fetch(url+"/api/"+path,{headers,method:body===undefined?"GET":"POST",body:body===undefined?undefined:JSON.stringify(body)});
  const data=await r.json();assert.equal(r.status,want,path+": "+JSON.stringify(data).slice(0,500));
  if(r.headers.get("set-cookie"))cookie=r.headers.get("set-cookie").split(";")[0];if(data.csrf)csrf=data.csrf;return data;
 };
 await req("login",{username:user,password});return req;
}
const base={name:"Fictional maintenance induction",job:"All jobs",department:"Maintenance",workerKind:"contractor",autoAssign:true,renewalWindow:10,required:true,practical:false,dueDays:14,renewalDays:365,threshold:80};
const profile={job:"Maintenance technician",department:"Maintenance",kind:"contractor",confirm:true};
test("rule scope, opt-in onboarding and profile transitions, historical cycles and retirement",async()=>{
 const app=createApp();try{
 const url=await app.listen(),admin=await client(url,"admin"),supervisor=await client(url,"supervisor"),avery=await client(url,"avery"),other=await client(url,"other"),granite=await client(url,"granite");
 await supervisor("requirements",base,403);await admin("requirements",{...base,required:false},400);
 const {id}=await admin("requirements",base,201),p="requirements/"+id+"/";
 assert.equal((await admin(p+"preview",{})).eligible,0);await other(p+"preview",{},404);await supervisor(p+"preview",{},403);
 await admin("assign",{workerId:"avery",requirementId:id},400);
 assert.equal((await admin("people/avery/profile",profile)).autoAssigned,1);
 assert.equal((await admin("people/avery/profile",profile)).autoAssigned,0);
 const qualifying=(await avery("state")).assignments.find(a=>a.requirement_id===id);assert.ok(qualifying);
 assert.equal((await avery("workforce")).readiness.rows.filter(x=>x.requirementId===id).length,1);
 const wrong=await admin("people",{name:"Fictional employee",username:"demo-ineligible",job:"Maintenance technician",department:"Maintenance",kind:"employee"},201);assert.equal(wrong.autoAssigned,0);
 const newHire=await admin("people",{name:"Fictional contractor",username:"demo-eligible",job:"Maintenance technician",department:"maintenance",kind:"contractor"},201);assert.equal(newHire.autoAssigned,1);
 assert.equal((await admin(p+"preview",{})).unchanged,2);
 assert.equal((await granite("workforce")).readiness.rows.filter(x=>x.requirementId===id).length,0);
 await admin("people/granite-worker/profile",profile,404);
 await admin("people/avery/profile",{...profile,department:"Operations"});
 assert.equal((await avery("workforce")).readiness.rows.filter(x=>x.requirementId===id).length,0);
 assert.equal((await avery("state")).assignments.find(a=>a.id===qualifying.id).cycle,1);
 await admin(p+"policy",{...base,department:"Operations",expectedRevision:1,confirm:true});
 await admin(p+"policy",{...base,expectedRevision:1,confirm:true},409);
 assert.equal((await admin(p+"preview",{})).unchanged,1);
 await admin(p+"retire",{expectedRevision:2,confirm:true,reason:"Replaced by updated program"});
 await admin(p+"preview",{},400);await admin("assign",{workerId:"avery",requirementId:id},400);
 assert.ok((await avery("state")).assignments.find(a=>a.id===qualifying.id));
 assert.equal((await avery("workforce")).readiness.rows.filter(x=>x.requirementId===id).length,0);
 const audit=app.db.prepare("SELECT event FROM audit WHERE entity_id=?").all(id).map(x=>x.event);assert.ok(audit.includes("requirement_policy_updated")&&audit.includes("requirement_retired"));
 }finally{await app.close();}
});
test("preview requires exact current plan; elective scope, no automatic learning and early renewal deadline",async()=>{
 const app=createApp();try{
 const url=await app.listen(),admin=await client(url,"admin"),jordan=await client(url,"jordan"),avery=await client(url,"avery");
 const {id}=await admin("requirements",{...base,name:"Fictional required all",department:"",workerKind:"all",autoAssign:false},201),p="requirements/"+id+"/";
 const old=await admin(p+"preview",{});assert.equal(old.created,2);
 await admin(p+"apply",{confirm:true,token:"incorrect"},409);
 await admin("assign",{workerId:"jordan",requirementId:id});
 await admin(p+"apply",{confirm:true,token:old.token},409);
 const plan=await admin(p+"preview",{});assert.equal(plan.created,1);
 assert.equal((await admin(p+"apply",{confirm:true,token:plan.token})).created,1);
 await admin(p+"apply",{confirm:true,token:plan.token},409);
 const elective=await admin("requirements",{...base,name:"Optional course",required:false,autoAssign:false},201);
 assert.ok(!(await avery("electives")).find(x=>x.id===elective.id));
 await admin("people/avery/profile",profile);
 assert.ok((await avery("electives")).find(x=>x.id===elective.id));
 await jordan("electives/enroll",{requirementId:elective.id},400);
 const a=(await jordan("state")).assignments.find(a=>a.requirement_id===id);
 // Seed fictional prior approved evidence for the renewal state-machine test; other suites exercise approval end-to-end.
 const db=app.db;db.prepare("INSERT INTO assessments VALUES(?,?,?,?,?,?,?)").run("test-assessment",a.id,100,1,1,"[]",new Date().toISOString());
 db.prepare("INSERT INTO training_records(id,assignment_id,org_id,site_id,worker_id,course_id,course_version,issued_at,valid_until,approved_by,assessment_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)").run("test-record",a.id,"demo-org","juniper","jordan",a.courseId,a.courseVersion,new Date().toISOString(),datePlus(today(),5),"admin","test-assessment");
 const ordinary=await admin(p+"preview",{});assert.equal(ordinary.created,0);
 const renewal=await admin(p+"preview",{renewEarly:true});assert.equal(renewal.created,1);assert.equal(renewal.rows.find(r=>r.create).dueDate,datePlus(today(),5));
 await admin(p+"apply",{confirm:true,token:renewal.token,renewEarly:true});
 const rows=(await jordan("state")).assignments.filter(a=>a.requirement_id===id);assert.equal(rows.length,2);assert.equal(rows.find(a=>a.cycle===1).record.status,"Current");assert.equal(rows.find(a=>a.cycle===2).dueDate,datePlus(today(),5));
 assert.equal((await jordan("workforce")).readiness.rows.find(x=>x.requirementId===id).status,"Renewal in progress");
 assert.equal((await admin(p+"preview",{renewEarly:true})).created,0);
 }finally{await app.close();}
});
