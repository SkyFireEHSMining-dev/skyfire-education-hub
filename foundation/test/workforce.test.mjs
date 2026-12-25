import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createApp} from "../server.mjs";
import {openDatabase} from "../db.mjs";
import {today,datePlus} from "../training.mjs";
async function client(url,user){
 let cookie,csrf;
 async function req(path,body,want=200,binary=false){const headers=body===undefined?{}:{"Content-Type":"application/json",Origin:url,"X-CSRF-Token":csrf??""};if(cookie)headers.Cookie=cookie;const r=await fetch(url+"/api/"+path,{headers,method:body===undefined?"GET":"POST",body:body===undefined?undefined:JSON.stringify(body)});if(binary&&r.ok){assert.match(r.headers.get("content-disposition"),/^attachment;/);assert.equal(r.headers.get("content-type"),"application/octet-stream");return Buffer.from(await r.arrayBuffer());}
 const data=await r.json();assert.equal(r.status,want,path+": "+JSON.stringify(data).slice(0,400));if(r.headers.get("set-cookie"))cookie=r.headers.get("set-cookie").split(";")[0];if(data.csrf)csrf=data.csrf;return data;}
 await req("login",{username:user,password:"SkyFireDemo-Only!"});return req;
}
const sessionInput={kind:"classroom",title:"Fictional classroom teaching",scheduledOn:today(),plannedMinutes:45,location:"Demo classroom",facilitator:"Demo facilitator",topic:"Fixture learning objective",workerIds:["jordan","avery"]};
const file={filename:"fictional-example.pdf",mediaType:"application/pdf",base64:Buffer.from("%PDF-1.4\nfictional test bytes; not a real PDF").toString("base64")};
const root="workforce";
test("session scheduling, privacy, self check-in, confirmed actual participation, correction and cancellation",async()=>{
 const app=createApp();try{
 const url=await app.listen(),admin=await client(url,"admin"),instructor=await client(url,"instructor"),supervisor=await client(url,"supervisor"),jordan=await client(url,"jordan"),avery=await client(url,"avery"),other=await client(url,"other"),granite=await client(url,"granite");
 await jordan(root+"/sessions",sessionInput,403);await supervisor(root+"/sessions",sessionInput,404);await admin(root+"/sessions",{...sessionInput,workerIds:["granite-worker"]},404);
 const created=await instructor(root+"/sessions",sessionInput,201),id=created.id,p=root+"/session/"+id+"/";
 await instructor(p+"open",{expectedRevision:1});
 await jordan(p+"checkin",{});await jordan(p+"checkin",{});
 const j=(await jordan(root)).sessions[0];assert.equal(j.roster.length,1);assert.equal(j.roster[0].workerId,"jordan");assert.equal(j.roster[0].attendance,"unmarked");assert.ok(j.roster[0].checkinAt);
 assert.equal((await avery(root)).sessions[0].roster.length,1);
 assert.equal((await supervisor(root)).sessions[0].roster.length,1);assert.equal((await supervisor(root)).sessions[0].canManage,false);
 assert.equal((await granite(root)).sessions.length,0);assert.equal((await other(root)).sessions.length,0);
 await other(p+"checkin",{},404);await supervisor(p+"attendance",{expectedRevision:2,marks:[]},403);
 await instructor(p+"close",{expectedRevision:2,actualMinutes:45,heldOn:today(),confirm:true},409);
 await instructor(p+"attendance",{expectedRevision:1,marks:[{workerId:"jordan",status:"present",minutes:45}]},409);
 await instructor(p+"attendance",{expectedRevision:2,marks:[{workerId:"jordan",status:"present",minutes:45},{workerId:"avery",status:"partial",minutes:20}]});
 await instructor(p+"close",{expectedRevision:3,actualMinutes:40,heldOn:today(),confirm:true},400);
 await instructor(p+"close",{expectedRevision:3,actualMinutes:45,heldOn:today(),confirm:true});
 await avery(p+"checkin",{},409);await instructor(p+"attendance",{expectedRevision:4,marks:[]},409);
 assert.equal((await jordan(root)).sessions[0].roster[0].minutes,45);assert.equal((await jordan("state")).assignments.length,0);assert.equal((await jordan(root)).readiness.rows[0].status,"Not assigned");
 await instructor(p+"correct",{expectedRevision:4,workerId:"jordan",status:"partial",minutes:35,reason:"Fixture correction"},403);
 await admin(p+"correct",{expectedRevision:4,workerId:"jordan",status:"partial",minutes:35,reason:"Fictional late arrival correction"});
 const after=(await admin(root)).sessions[0];assert.equal(after.corrections[0].previous.minutes,45);assert.equal(after.corrections[0].current.minutes,35);
 assert.equal((await jordan(root)).sessions[0].roster[0].minutes,35);
 const toolbox=await supervisor(root+"/sessions",{...sessionInput,title:"Fictional toolbox talk",kind:"toolbox",workerIds:["jordan"],plannedMinutes:10},201);
 await supervisor(root+"/session/"+toolbox.id+"/cancel",{expectedRevision:1,reason:"Fictional reschedule"});
 assert.equal((await jordan(root)).sessions.find(x=>x.id===toolbox.id).status,"cancelled");
 assert.equal(app.db.prepare("SELECT COUNT(*) n FROM training_records").get().n,0);
 }finally{await app.close();}
});
test("scoped field coaching, download-only attachments, external credential review and private personal export",async()=>{
 const dir=mkdtempSync(join(tmpdir(),"sf-workforce-")),dbPath=join(dir,"workforce.sqlite");let app=createApp({dbPath});
 try{
 let url=await app.listen(),admin=await client(url,"admin"),instructor=await client(url,"instructor"),supervisor=await client(url,"supervisor"),jordan=await client(url,"jordan"),avery=await client(url,"avery"),other=await client(url,"other");
 const {id:assignment}=await admin("assign",{workerId:"jordan",requirementId:"req-haulage"});
 const obs={workerId:"jordan",assignmentId:assignment,task:"Fictional task",observedOn:today(),minutes:20,outcome:"coaching",context:"Fictional context not suitable for export.",followup:"Observe another practice",attachment:file};
 await jordan(root+"/observations",obs,403);await supervisor(root+"/observations",{...obs,workerId:"avery"},404);await instructor(root+"/observations",{...obs,followup:""},400);
 const o=await supervisor(root+"/observations",obs,201),observation=o.observations[0],attachment=observation.attachment.id;
 assert.equal(observation.assignmentId,assignment);assert.equal((await jordan("assignment/"+assignment)).assignment.evaluationPassed,false);
 assert.deepEqual(await jordan(root+"/attachment/"+attachment,undefined,200,true),Buffer.from(file.base64,"base64"));await avery(root+"/attachment/"+attachment,undefined,404);await other(root+"/attachment/"+attachment,undefined,404);
 await instructor(root+"/observation/"+o.id+"/void",{reason:"Not author"},403);await supervisor(root+"/observation/"+o.id+"/void",{reason:"Fictional duplicate"});assert.ok((await jordan(root)).observations[0].voidedAt);
 const input={title:"Fictional external credential",issuer:"Example training provider",issuedOn:datePlus(today(),-30),expiresOn:datePlus(today(),20),reference:"TEST-123",attachment:file};
 await jordan(root+"/credentials",{...input,workerId:"avery"},403);
 await jordan(root+"/credentials",{...input,attachment:{...file,base64:Buffer.from("not PDF").toString("base64")}},400);
 await jordan(root+"/credentials",{...input,expiresOn:datePlus(today(),-31)},400);
 await jordan(root+"/credentials",{...input,attachment:null,reference:""},400);
 const c=await jordan(root+"/credentials",input,201),id=c.id,p=root+"/credential/"+id+"/",f=c.credentials[0].attachment.id;
 assert.equal(c.credentials[0].status,"submitted");assert.equal(c.credentials[0].authorization,false);
 assert.equal((await supervisor(root)).credentials[0].attachment,null);await supervisor(root+"/attachment/"+f,undefined,404);
 await other(root+"/attachment/"+f,undefined,404);await avery(root+"/attachment/"+f,undefined,404);
 await instructor(p+"review",{expectedRevision:1,decision:"accepted",note:"Fictional review",confirm:true},403);
 await admin(p+"review",{expectedRevision:1,decision:"accepted",note:"Issuer evidence checked",confirm:false},400);
 await admin(p+"review",{expectedRevision:1,decision:"accepted",note:"Issuer evidence checked",confirm:true});
 assert.equal((await jordan(root)).credentials[0].validity,"Due soon");assert.equal((await supervisor(root)).credentials[0].attachment.id,f);
 await supervisor(root+"/attachment/"+f,undefined,200,true);
 await admin(p+"review",{expectedRevision:1,decision:"rejected",note:"Stale",confirm:true},409);
 assert.equal((await jordan(root)).readiness.rows[0].status,"Assigned");
 const portfolio=await jordan(root+"/portfolio");assert.equal(portfolio.externalCredentials.length,1);assert.equal(portfolio.externalCredentials[0].authorization,false);assert.ok(!JSON.stringify(portfolio).includes("Issuer evidence checked"));assert.ok(!JSON.stringify(portfolio).includes("fictional-example.pdf"));assert.ok(!JSON.stringify(portfolio).includes("Fictional context not suitable"));await admin(root+"/portfolio",undefined,403);
 await admin(p+"revoke",{expectedRevision:2,note:"Fictional revocation"});assert.equal((await jordan(root)).credentials[0].status,"revoked");assert.equal((await jordan(root)).credentials[0].history.length,3);
 await app.close();app=createApp({dbPath});url=await app.listen();jordan=await client(url,"jordan");assert.equal((await jordan(root)).credentials[0].status,"revoked");assert.ok((await jordan(root)).observations[0].voidedAt);assert.deepEqual(await jordan(root+"/attachment/"+f,undefined,200,true),Buffer.from(file.base64,"base64"));
 }finally{await app.close();rmSync(dir,{recursive:true,force:true});}
});
test("readiness only counts required courses; early renewal preserves old approved record",async()=>{
 const app=createApp();try{
 const url=await app.listen(),admin=await client(url,"admin"),jordan=await client(url,"jordan"),instructor=await client(url,"instructor"),supervisor=await client(url,"supervisor");
 let w=await admin(root);assert.equal(w.readiness.rows.length,1);assert.equal(w.readiness.rows[0].status,"Not assigned");
 const assignment=(await admin("assign",{workerId:"jordan",requirementId:"req-haulage"})).id,path="assignment/"+assignment+"/";
 for(const [objectiveId,choice] of [["visibility",1],["communication",0],["conditions",2]])await jordan(path+"practice",{objectiveId,choice});
 await jordan(path+"assessment",{answers:{q1:1,q2:0,q3:1,q4:0,q5:2}});
 assert.equal((await admin(root)).readiness.rows[0].status,"Practical evaluation");
 await instructor(path+"evaluation",{criteria:{recognition:true,separation:true,communication:true,reassess:true},note:"Synthetic practical"});
 const record=await admin(path+"approve",{confirm:true},201);assert.equal((await supervisor(root)).readiness.rows[0].status,"Current");
 // Simulate a future date within the renewal horizon without changing system time.
 app.db.prepare("UPDATE training_records SET valid_until=? WHERE id=?").run(datePlus(today(),15),record.id);
 assert.equal((await admin(root)).readiness.rows[0].status,"Due soon");
 const renewal=await supervisor("assign",{workerId:"jordan",requirementId:"req-haulage",renewEarly:true});assert.equal(renewal.created,true);
 assert.equal((await supervisor("assign",{workerId:"jordan",requirementId:"req-haulage",renewEarly:true})).created,false);
 const readiness=(await jordan(root)).readiness.rows[0];assert.equal(readiness.status,"Renewal in progress");assert.equal(readiness.expires,datePlus(today(),15));assert.equal(readiness.authorization,false);
 assert.equal((await jordan("assignment/"+assignment)).assignment.record.status,"Current");assert.equal((await jordan("assignment/"+renewal.id)).assignment.cycle,2);
 }finally{await app.close();}
});
test("schema 2 to schema 3 migration is additive",()=>{
 const dir=mkdtempSync(join(tmpdir(),"sf-v2-upgrade-")),path=join(dir,"db.sqlite");
 try{let db=openDatabase(path);db.exec("DROP TABLE evidence_attachments; DROP TABLE external_credentials; DROP TABLE field_observations; DROP TABLE session_roster; DROP TABLE learning_sessions; UPDATE meta SET value='2' WHERE key='schema';");db.close();db=openDatabase(path);assert.equal(db.prepare("SELECT value FROM meta WHERE key='schema'").get().value,"3");assert.equal(db.prepare("SELECT COUNT(*) n FROM learning_sessions").get().n,0);assert.equal(db.prepare("SELECT COUNT(*) n FROM catalog_versions").get().n,0);db.close();}finally{rmSync(dir,{recursive:true,force:true});}
});
