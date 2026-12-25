import test from "node:test";
import assert from "node:assert/strict";
import {createApp} from "../server.mjs";
import {today,datePlus} from "../training.mjs";
import {validateCourse,seedTemplate,gradeRichExam} from "../catalog.mjs";
async function client(url,user){
 let cookie,csrf;
 const req=async(path,body,want=200)=>{const headers=body===undefined?{}:{"Content-Type":"application/json",Origin:url,"X-CSRF-Token":csrf??""};if(cookie)headers.Cookie=cookie;const r=await fetch(url+"/api/"+path,{headers,method:body===undefined?"GET":"POST",body:body===undefined?undefined:JSON.stringify(body)}),data=await r.json();assert.equal(r.status,want,path+": "+JSON.stringify(data).slice(0,600));if(r.headers.get("set-cookie"))cookie=r.headers.get("set-cookie").split(";")[0];if(data.csrf)csrf=data.csrf;return data;};
 await req("login",{username:user,password:"SkyFireDemo-Only!"});return req;
}
test("objective evidence separates practice from independent assessment and post-cycle rehearsal; insights are scope- and version-bound",async()=>{
 const app=createApp();try{
 const url=await app.listen(),admin=await client(url,"admin"),jordan=await client(url,"jordan"),ins=await client(url,"instructor"),sup=await client(url,"supervisor"),other=await client(url,"other"),avery=await client(url,"avery");
 const {id}=await admin("assign",{workerId:"jordan",requirementId:"req-haulage"}),p="assignment/"+id;
 await jordan(p+"/review/visibility",undefined,409);
 await jordan(p+"/practice",{objectiveId:"visibility",choice:0});
 await jordan(p+"/practice",{objectiveId:"visibility",choice:1});
 let ev=(await jordan(p)).objectiveEvidence.objectives.find(o=>o.id==="visibility");assert.equal(ev.practice.firstCorrect,0);assert.equal(ev.practice.correct,1);assert.equal(ev.independent.attempted,0);
 assert.equal((await sup(p)).objectiveEvidence,undefined);
 await jordan(p+"/practice",{objectiveId:"communication",choice:0});await jordan(p+"/practice",{objectiveId:"conditions",choice:2});
 await jordan(p+"/assessment",{answers:{q1:0,q2:0,q3:1,q4:0,q5:2}});
 let path=(await jordan("pathway"))[0];assert.equal(path.evidence.assessment.mapped,5);assert.equal(path.evidence.objectives.find(o=>o.id==="visibility").priority,"Review assessment gap");
 const review=await jordan(p+"/review/visibility");assert.equal(review.block.correct,undefined);await avery(p+"/review/visibility",undefined,404);await ins(p+"/review/visibility",undefined,403);
 const r=await jordan(p+"/review/visibility",{itemId:review.itemId,response:[1]});assert.equal(r.correct,true);assert.equal(r.nextReview,datePlus(today(),30));assert.equal((await jordan(p)).assignment.assessmentPassed,false);
 const a=await ins("insights");assert.equal(a.length,1);const row=a[0].items.find(x=>x.id==="p:visibility");assert.equal(row.firstIncorrect,1);assert.equal(row.firstResponses,1);assert.equal(row.attempts,2);assert.equal(row.incorrect,1);await sup("insights",undefined,403);await jordan("insights",undefined,403);assert.equal((await other("insights")).length,0);
 await jordan(p+"/assessment",{answers:{q1:1,q2:0,q3:1,q4:0,q5:2}});
 await ins(p+"/evaluation",{criteria:{recognition:true,separation:true,communication:true,reassess:true},note:"Fictional observation."});
 const approved=await admin(p+"/approve",{confirm:true},201);
 await jordan(p+"/review/visibility",{itemId:"visibility",response:[0]});
 const after=await jordan(p);assert.equal(after.assignment.record.id,approved.id);assert.equal(after.assignment.assessmentPassed,true);assert.equal(after.objectiveEvidence.objectives[0].review.lastCorrect,false);
 }finally{await app.close();}
});
test("explicit assessment objective mapping and interactive video checkpoint validation preserve the old snapshot",()=>{
 const c=seedTemplate(),old=JSON.stringify(c);c.examForms[0].items[0].objectiveId=c.lessons[0].id;
 const page=c.lessons.flatMap(l=>l.pages).find(p=>p.blocks.some(b=>b.type==="video")),video=page.blocks.find(b=>b.type==="video"),activity=structuredClone(c.lessons.flatMap(l=>l.pages).flatMap(p=>p.blocks).find(b=>b.type==="activity"));
 activity.id="checkpoint-test";activity.videoBlockId=video.id;activity.cueSeconds=2;page.blocks.push(activity);
 const mapped=validateCourse(c,true);assert.equal(mapped.examForms[0].items[0].objectiveId,c.lessons[0].id);assert.equal(mapped.lessons.flatMap(l=>l.pages).flatMap(p=>p.blocks).find(b=>b.id===activity.id).cueSeconds,2);
 const f=mapped.examForms[0],grade=gradeRichExam(mapped,f.id,Object.fromEntries(f.items.map(q=>[q.id,q.correct])),0,80);assert.equal(grade.items[0].objectiveId,c.lessons[0].id);
 assert.equal(JSON.parse(old).examForms[0].items[0].objectiveId,undefined);
 activity.cueSeconds=99;assert.throws(()=>validateCourse(c,true),/checkpoint/);activity.cueSeconds=2;c.examForms[0].items[0].objectiveId="unknown";assert.throws(()=>validateCourse(c,true),/objective/);
});
test("scoped mentorship is separate from formal scores; feedback links context, preserves confidentiality and resolves with reply",async()=>{
 const app=createApp();try{
 const url=await app.listen(),admin=await client(url,"admin"),jordan=await client(url,"jordan"),avery=await client(url,"avery"),ins=await client(url,"instructor"),sup=await client(url,"supervisor"),other=await client(url,"other"),granite=await client(url,"granite");
 const {id}=await admin("assign",{workerId:"jordan",requirementId:"req-haulage"}),p="assignment/"+id;
 const input={workerId:"jordan",mentorId:"avery",assignmentId:id,objectiveId:"visibility",goal:"Fictional supervised discussion and follow-up.",dueOn:datePlus(today(),7)};
 await sup("coaching",input,400);await admin("coaching",{...input,mentorId:"granite-worker"},400);await jordan("coaching",input,403);
 const plan=(await admin("coaching",input,201)).plans[0],path="coaching/"+plan.id;
 assert.equal((await avery("coaching")).plans[0].id,plan.id);await avery(p,undefined,404);assert.equal((await other("coaching")).plans.length,0);assert.equal((await granite("coaching")).plans.length,0);
 await avery(path+"/close",{expectedRevision:plan.revision,note:"Cannot close"},403);
 const n=(await avery(path+"/note",{expectedRevision:plan.revision,note:"Fictional discussion completed."})).plans[0];assert.equal(n.notes.length,1);await jordan(path+"/note",{expectedRevision:plan.revision,note:"Stale"},409);
 await ins(path+"/close",{expectedRevision:n.revision,note:"Follow-up recorded; no task authorization."});assert.equal((await jordan("coaching")).plans[0].status,"closed");
 assert.equal((await jordan(p)).assignment.status,"Assigned");
 const f=(await jordan("feedback",{assignmentId:id,pageId:"visibility",category:"accuracy",message:"Please clarify the fictional instruction."},201))[0];
 await avery("feedback",{assignmentId:id,category:"accuracy",message:"Cannot access"},404);assert.equal((await avery("feedback")).length,0);await sup("feedback",undefined,403);assert.equal((await other("feedback")).length,0);
 await other("feedback/"+f.id+"/reply",{expectedRevision:1,reply:"Not in scope"},404);
 await ins("feedback/"+f.id+"/reply",{expectedRevision:f.revision,reply:"We will clarify the example."});
 const reply=(await jordan("feedback"))[0];assert.equal(reply.status,"resolved");assert.equal(reply.reply,"We will clarify the example.");await admin("feedback/"+f.id+"/reply",{expectedRevision:1,reply:"Stale"},409);
 }finally{await app.close();}
});
test("portable portfolio previews, duplicate protection, revoked exclusions, staff review, round-trip provenance and no requirement credit",async()=>{
 const app=createApp();try{
 const url=await app.listen(),admin=await client(url,"admin"),jordan=await client(url,"jordan"),avery=await client(url,"avery"),other=await client(url,"other");
 const portfolio={schema:"skyfire.education.personal-portfolio.demo.v1",fictional:true,person:{name:"Jordan Reyes",id:"old-id"},issuer:{name:"Previous fictional operation"},records:[{recordId:"origin-record-1",courseId:"origin-course",courseTitle:"Fictional safety course",courseVersion:2,issuedAt:datePlus(today(),-10)+"T12:00:00Z",validUntil:datePlus(today(),100),status:"Current",revision:1,revokedAt:null},{recordId:"origin-record-2",courseId:"origin-course",courseTitle:"Revoked old record",courseVersion:1,issuedAt:datePlus(today(),-10)+"T12:00:00Z",validUntil:datePlus(today(),100),status:"Revoked",revision:2,revokedAt:today()}],externalCredentials:[]};
 const prev="workforce/portfolio/preview",imp="workforce/portfolio/import";await avery(prev,{portfolio},400);await admin(prev,{portfolio},403);const p=await jordan(prev,{portfolio});assert.equal(p.rows[1].disposition,"Revoked — not imported");assert.equal((await jordan("workforce")).credentials.length,0);
 await jordan(imp,{portfolio,token:"bad",confirm:true},409);assert.equal((await jordan(imp,{portfolio,token:p.token,confirm:true})).created,1);
 await jordan(imp,{portfolio,token:p.token,confirm:true},409);const q=await jordan(prev,{portfolio});assert.equal(q.rows[0].disposition,"Already imported");
 const c=(await admin("workforce")).credentials[0];assert.equal(c.status,"submitted");assert.equal(c.portableOrigin.id,"origin-record-1");assert.equal(c.requirementCredit,false);assert.equal((await other("workforce")).credentials.length,0);
 await admin("workforce/credential/"+c.id+"/review",{decision:"accepted",note:"Fictional issuer identity checked.",confirm:true,expectedRevision:c.revision});
 let exported=await jordan("workforce/portfolio");assert.equal(exported.records.length,0);assert.equal(exported.externalCredentials[0].portableOrigin.id,"origin-record-1");
 assert.equal((await jordan(prev,{portfolio:exported})).rows[0].disposition,"Already imported");
 assert.equal((await jordan("state")).assignments.length,0);assert.equal(app.db.prepare("SELECT count(*) n FROM training_records").get().n,0);
 }finally{await app.close();}
});
