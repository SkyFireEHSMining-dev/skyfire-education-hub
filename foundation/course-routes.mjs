import {matches} from "./rule-policy.mjs";
import {blankCourse,validateCourse,fingerprint,legacyId,allPages,rich,gradeActivity} from "./catalog.mjs";
import {uid,now,scope,fail,tx,audit,text,integer,catalogList,assign,requirement,siteRequirements,person,latest} from "./db.mjs";
const staff=a=>["admin","instructor"].includes(a.role);
const author=a=>{if(!staff(a))fail(403,"Course authoring requires instructor or administrator access.");};
const requireLearner=a=>{if(a.role!=="learner")fail(403,"Learner access required.");};
function rows(db,a,id){
 const course=db.prepare("SELECT * FROM catalog_courses WHERE org_id=? AND site_id=? AND id=?").get(...scope(a),id);
 if(!course)fail(404,"Course not found in your site.");
 const versions=db.prepare("SELECT version,digest,published_by,published_at,content FROM catalog_versions WHERE org_id=? AND site_id=? AND course_id=? ORDER BY version DESC").all(...scope(a),id);
 const draft=db.prepare("SELECT * FROM catalog_drafts WHERE org_id=? AND site_id=? AND course_id=?").get(...scope(a),id);
 return {versions,draft};
}
function viewCourse(db,a,id){
 const {versions,draft}=rows(db,a,id);
 return {id,published:versions[0]?JSON.parse(versions[0].content):null,versions:versions.map(({content,...v})=>v),draft:draft?{revision:draft.revision,content:JSON.parse(draft.content),updatedAt:draft.updated_at}:null};
}
export function courseRoute(db,a,path,method,input){
 if(path==="/api/courses"&&method==="GET")return {status:200,data:catalogList(db,a,staff(a))};
 if(path==="/api/electives"&&method==="GET"){
  requireLearner(a);
  return {status:200,data:siteRequirements(db,a).filter(r=>!r.required&&matches(r,person(db,a,a.id))).map(({id,name,job,course_id,practical})=>({id,name,job,course_id,practical}))};
 }
 if(path==="/api/electives/enroll"&&method==="POST"){requireLearner(a);return {status:200,data:tx(db,()=>assign(db,a,a.id,input.requirementId,true))};}
 if(path==="/api/courses"&&method==="POST"){
  author(a);const id=uid(),title=text(input.title,"Course title"),source=input.copyFrom?viewCourse(db,a,input.copyFrom):null;
  const c=source?{...(source.draft?.content??source.published),id,title,version:0}:blankCourse(id,title);
  tx(db,()=>{db.prepare("INSERT INTO catalog_courses VALUES(?,?,?)").run(...scope(a),id);db.prepare("INSERT INTO catalog_drafts VALUES(?,?,?,?,?,?,?)").run(...scope(a),id,1,JSON.stringify(validateCourse(c)),a.id,now());audit(db,a,id,"course_draft_created",{copyFrom:input.copyFrom??null});});
  return {status:201,data:viewCourse(db,a,id)};
 }
 const m=path.match(/^\/api\/course\/([a-zA-Z0-9-]+)(?:\/(draft|publish))?$/);if(!m)return null;
 author(a);const id=m[1];if(id===legacyId)fail(409,"The original foundation exercise is immutable.");
 if(method==="GET"&&!m[2])return {status:200,data:viewCourse(db,a,id)};
 if(method!=="POST"||!m[2])fail(405,"Method not allowed.");
 const {versions,draft}=rows(db,a,id),revision=draft?.revision??0;
 if(input.expectedVersion!==(versions[0]?.version??0)||input.expectedRevision!==revision)fail(409,"Draft changed in another session. Reopen before saving or publishing.");
 if(m[2]==="draft"){
  const c=validateCourse({...input.content,id,version:versions[0]?.version??0});
  tx(db,()=>{db.prepare("INSERT INTO catalog_drafts VALUES(?,?,?,?,?,?,?) ON CONFLICT(org_id,site_id,course_id) DO UPDATE SET revision=excluded.revision,content=excluded.content,updated_by=excluded.updated_by,updated_at=excluded.updated_at").run(...scope(a),id,revision+1,JSON.stringify(c),a.id,now());audit(db,a,id,"course_draft_saved",{revision:revision+1});});
 }else{
  if(a.role!=="admin")fail(403,"Training administrator approval is required to publish.");
  if(input.confirm!==true||!draft)fail(400,"Save and confirm publication of fictional content first.");
  const version=(versions[0]?.version??0)+1,c=validateCourse({...JSON.parse(draft.content),id,version},true),digest=fingerprint(c);
  tx(db,()=>{db.prepare("INSERT INTO catalog_versions VALUES(?,?,?,?,?,?,?,?)").run(...scope(a),id,version,JSON.stringify(c),digest,a.id,now());db.prepare("DELETE FROM catalog_drafts WHERE org_id=? AND site_id=? AND course_id=?").run(...scope(a),id);audit(db,a,id,"course_published",{version,digest});});
 }
 return {status:200,data:viewCourse(db,a,id)};
}
export function pageRoute(db,actor,a,snapshot,action,input){
 if(!rich(snapshot))fail(400,"This assignment uses the original learning format.");
 requireLearner(actor);
 if(db.prepare("SELECT id FROM training_records WHERE assignment_id=?").get(a.id)||latest(db,"assessments",a.id)?.passed)fail(409,"This learning cycle is read-only.");
 const p=allPages(snapshot).find(p=>p.id===input.pageId);if(!p)fail(404,"Page not found.");
 const block=p.blocks.find(b=>b.id===input.blockId);
 const completed=!!db.prepare("SELECT 1 FROM page_completions WHERE assignment_id=? AND page_id=?").get(a.id,p.id);
 if(completed&&action!=="complete-page")fail(409,"This page is complete; evidence is preserved.");
 if(action==="activity"){
  if(block?.type!=="activity")fail(400,"Activity not found.");
  const result=gradeActivity(block,input.response);
  tx(db,()=>{db.prepare("INSERT INTO activity_attempts VALUES(?,?,?,?,?,?,?)").run(uid(),a.id,p.id,block.id,JSON.stringify(input.response),+result.correct,now());audit(db,actor,a.id,"activity_attempt",{pageId:p.id,blockId:block.id,correct:result.correct});});
  return {correct:result.correct,explanation:result.explanation};
 }
 if(action==="reflection"){
  if(block?.type!=="reflection")fail(400,"Reflection not found.");
  const response=text(input.response,"Reflection",4000);
  tx(db,()=>{db.prepare("INSERT INTO reflections VALUES(?,?,?,?) ON CONFLICT(assignment_id,block_id) DO UPDATE SET response=excluded.response,at=excluded.at").run(a.id,block.id,response,now());audit(db,actor,a.id,"reflection_saved",{blockId:block.id});});
  return {ok:true};
 }
 if(action==="complete-page"){
  const good=db.prepare("SELECT DISTINCT block_id FROM activity_attempts WHERE assignment_id=? AND page_id=? AND correct=1").all(a.id,p.id).map(x=>x.block_id);
  const reflections=db.prepare("SELECT block_id FROM reflections WHERE assignment_id=?").all(a.id).map(x=>x.block_id);
  if(!p.blocks.every(b=>b.type==="activity"?good.includes(b.id):b.type==="reflection"?reflections.includes(b.id):true))fail(409,"Complete the page activities and reflection first.");
  tx(db,()=>{const result=db.prepare("INSERT OR IGNORE INTO page_completions VALUES(?,?,?)").run(a.id,p.id,now());if(result.changes)audit(db,actor,a.id,"page_completed",{pageId:p.id});});
  return {ok:true};
 }
}
export function richEvidence(db,a,c,staffView=false){
 const blocks=allPages(c).flatMap(p=>p.blocks),attempts=db.prepare("SELECT * FROM activity_attempts WHERE assignment_id=? ORDER BY rowid").all(a.id).map(x=>{const b=blocks.find(b=>b.id===x.block_id);return {id:x.id,pageId:x.page_id,blockId:x.block_id,prompt:b.prompt,selected:JSON.parse(x.response).map(i=>b.options[i]),expected:staffView||!!x.correct?b.correct.map(i=>b.options[i]):undefined,correct:!!x.correct,explanation:b.explanation,at:x.at};});
 return {activityAttempts:attempts,reflections:db.prepare("SELECT block_id blockId,response,at FROM reflections WHERE assignment_id=?").all(a.id)};
}
