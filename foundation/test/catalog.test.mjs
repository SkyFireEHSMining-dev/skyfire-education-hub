import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {createApp} from "../server.mjs";
import {openDatabase} from "../db.mjs";
import {seedTemplate,allPages,validateCourse,gradeActivity,fingerprint} from "../catalog.mjs";
async function client(url,username){
 let cookie,csrf;
 async function req(path,body,want=200){const headers=body===undefined?{}:{"Content-Type":"application/json",Origin:url,"X-CSRF-Token":csrf??""};if(cookie)headers.Cookie=cookie;const r=await fetch(url+"/api/"+path,{headers,method:body===undefined?"GET":"POST",body:body===undefined?undefined:JSON.stringify(body)}),data=await r.json();assert.equal(r.status,want,path+": "+JSON.stringify(data).slice(0,500));if(r.headers.get("set-cookie"))cookie=r.headers.get("set-cookie").split(";")[0];if(data.csrf)csrf=data.csrf;return data;}
 await req("login",{username,password:"SkyFireDemo-Only!"});return req;
}
test("native template retains nine lessons, diverse activities, sources, video, forms and rubric",()=>{
 const c=seedTemplate(),pages=allPages(c),blocks=pages.flatMap(p=>p.blocks);
 assert.equal(c.lessons.length,9);assert.equal(pages.length,74);assert.equal(c.examForms.length,3);assert.equal(c.criteria.length,7);
 assert.ok(c.sources.length>=14);assert.ok(blocks.some(b=>b.type==="video"));assert.ok(blocks.some(b=>b.type==="reflection"));
 for(const t of ["single","multi","sequence","match","classify","hotspot","branch","truefalse"])assert.ok(blocks.some(b=>b.questionType===t),t);
 assert.equal(c.examForms.reduce((n,f)=>n+f.items.length,0),30);
 assert.doesNotThrow(()=>validateCourse(c,true));
 for(const b of blocks.filter(b=>b.type==="activity"))assert.equal(gradeActivity(b,b.correct).correct,true);
 assert.throws(()=>validateCourse({...c,sources:[{...c.sources[0],url:"javascript:alert(1)"}]},true));
});
test("publish version, scope, conflict, complete full course and preserve historical evidence",async()=>{
 const dir=mkdtempSync(join(tmpdir(),"skyfire-rich-")),dbPath=join(dir,"db.sqlite");let app=createApp({dbPath});
 try{
  let url=await app.listen(),admin=await client(url,"admin"),instructor=await client(url,"instructor"),learner=await client(url,"jordan"),supervisor=await client(url,"supervisor"),other=await client(url,"other"),avery=await client(url,"avery");
  const path="course/powered-haulage",original=await admin(path),c=original.published;
  assert.equal(c.version,1);assert.equal(original.versions[0].digest,fingerprint(c));
  await learner(path,undefined,403);await supervisor(path,undefined,403);
  const elective=(await learner("electives")).find(r=>r.course_id===c.id);
  const {id}=await learner("electives/enroll",{requirementId:elective.id});const a="assignment/"+id,p=a+"/";
  assert.equal((await learner("electives/enroll",{requirementId:elective.id})).created,false);
  await learner("electives/enroll",{requirementId:"req-haulage"},403);await avery(a,undefined,404);await other(a,undefined,404);
  const initial=await learner(a);assert.equal(initial.course.version,1);assert.equal(initial.course.exam[0].correct,undefined);assert.equal(initial.course.examForms,undefined);
  for(const page of allPages(initial.course))for(const b of page.blocks)assert.equal(b.correct,undefined);
  const altered=structuredClone(c);altered.title="Powered Haulage Safety — updated draft";altered.lessons[0].pages[0].title="Updated objectives";
  let saved=await instructor(path+"/draft",{expectedVersion:1,expectedRevision:0,content:altered});assert.equal(saved.draft.revision,1);
  await instructor(path+"/publish",{expectedVersion:1,expectedRevision:1,confirm:true},403);
  await admin(path+"/draft",{expectedVersion:1,expectedRevision:0,content:c},409);
  const v2=await admin(path+"/publish",{expectedVersion:1,expectedRevision:1,confirm:true});assert.equal(v2.published.version,2);assert.equal(v2.versions.length,2);assert.equal(v2.versions[1].digest,fingerprint(c));
  await admin(path+"/draft",{expectedVersion:1,expectedRevision:0,content:c},409);
  assert.equal((await other(path)).published.version,1);
  const newCycle=await avery("electives/enroll",{requirementId:elective.id});assert.equal((await avery("assignment/"+newCycle.id)).course.version,2);
  assert.equal((await learner(a)).course.title,c.title);
  const duplicate=await instructor("courses",{title:"Editable clone",copyFrom:c.id},201);assert.equal(duplicate.draft.content.lessons.length,9);assert.equal(duplicate.published,null);
  await other("course/"+duplicate.id,undefined,404);
  assert.equal((await learner("courses")).some(x=>x.id===duplicate.id),false);
  const empty=await admin("courses",{title:"Blank course"},201);await admin("course/"+empty.id+"/publish",{expectedVersion:0,expectedRevision:1,confirm:true},400);
  const firstActivityPage=allPages(c).find(x=>x.blocks.some(b=>b.type==="activity")),first=firstActivityPage.blocks.find(b=>b.type==="activity");
  await learner(p+"complete-page",{pageId:firstActivityPage.id},409);
  await learner(p+"assessment",{formId:c.examForms[0].id,answers:{}},409);
  const wrong=(first.correct[0]+1)%first.options.length;
  assert.equal((await learner(p+"activity",{pageId:firstActivityPage.id,blockId:first.id,response:[wrong]})).correct,false);
  for(const page of allPages(c)){
   for(const b of page.blocks){if(b.type==="activity")assert.equal((await learner(p+"activity",{pageId:page.id,blockId:b.id,response:b.correct})).correct,true);if(b.type==="reflection")await learner(p+"reflection",{pageId:page.id,blockId:b.id,response:"Fictional site verification reflection."});}
   await learner(p+"complete-page",{pageId:page.id});
  }
  const done=await learner(a);assert.equal(done.assignment.completedPages.length,74);assert.equal(done.assignment.completedObjectives.length,9);
  await learner(p+"activity",{pageId:firstActivityPage.id,blockId:first.id,response:[wrong]},409);
  const evidence=await instructor(a);assert.ok(evidence.activityAttempts.some(x=>!x.correct&&x.expected.length));assert.equal(evidence.reflections.length,9);assert.equal((await supervisor(a)).activityAttempts,undefined);
  const f=c.examForms[0],correct=Object.fromEntries(f.items.map(q=>[q.id,q.correct]));const critical=f.items.find(q=>q.critical);
  const failed=await learner(p+"assessment",{formId:f.id,answers:{...correct,[critical.id]:(critical.correct+1)%critical.options.length}});assert.equal(failed.passed,false);assert.equal(failed.criticalPassed,false);
  const f2=c.examForms[1];await learner(p+"assessment",{formId:f.id,answers:correct},400);
  assert.equal((await learner(p+"assessment",{formId:f2.id,answers:Object.fromEntries(f2.items.map(q=>[q.id,q.correct]))})).passed,true);
  await admin(p+"approve",{confirm:true},409);
  await instructor(p+"evaluation",{criteria:Object.fromEntries(c.criteria.map(k=>[k.id,true])),note:"Fictional observation."});
  const record=await admin(p+"approve",{confirm:true},201);assert.equal(record.courseVersion,1);assert.equal(record.authorization,false);
  await app.close();app=createApp({dbPath});url=await app.listen();admin=await client(url,"admin");learner=await client(url,"jordan");
  assert.equal((await learner(a)).assignment.record.id,record.id);assert.equal((await admin(path)).published.version,2);
 }finally{await app.close();rmSync(dir,{recursive:true,force:true});}
});
test("schema 1 database opens as schema 6 without losing existing accounts or seed",async()=>{
 const dir=mkdtempSync(join(tmpdir(),"skyfire-migrate-")),dbPath=join(dir,"db.sqlite");let app=createApp({dbPath});await app.close();
 try{const db=openDatabase(dbPath);db.prepare("UPDATE meta SET value='1' WHERE key='schema'").run();db.exec("DROP TABLE reflections;DROP TABLE activity_attempts;DROP TABLE page_completions;DROP TABLE catalog_drafts;DROP TABLE catalog_versions;DROP TABLE catalog_courses;DELETE FROM meta WHERE key='catalog_seeded';DELETE FROM requirements WHERE id LIKE 'optional-haulage-%';");db.close();app=createApp({dbPath});const url=await app.listen(),admin=await client(url,"admin");assert.equal((await admin("state")).people.length,2);assert.equal((await admin("courses")).length,2);assert.equal(app.db.prepare("SELECT value FROM meta WHERE key='schema'").get().value,"6");}finally{await app.close();rmSync(dir,{recursive:true,force:true});}
});
