import {scope,visiblePeople,person,scopedAssignment,uid,now,tx,audit,fail,text,latest} from "./db.mjs";
import {today,datePlus} from "./training.mjs";
import {rich,gradeActivity} from "./catalog.mjs";
const educator=a=>["admin","instructor"].includes(a.role);
const staff=a=>a.role!=="learner";
const note=(v,label="Note")=>text(v,label,3000);
const scDate=(v)=>{if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)fail(400,"Enter a valid follow-up date.");return v;};
const days=(at,n)=>datePlus(at.slice(0,10),n);
const itemList=(c,l)=>rich(c)?l.pages.flatMap(p=>p.blocks.filter(b=>b.type==="activity").map(b=>({id:b.id,pageId:p.id,block:b}))):[{id:l.id,pageId:l.id,block:{type:"activity",questionType:"single",prompt:l.practice.prompt,options:l.practice.options,correct:[l.practice.correct],explanation:l.practice.explanation,rows:[]}}];
export function objectiveEvidence(db,a,c){
 const practice=rich(c)?db.prepare("SELECT block_id item_id,correct,at FROM activity_attempts WHERE assignment_id=? ORDER BY rowid").all(a.id):db.prepare("SELECT objective_id item_id,correct,at FROM practice_attempts WHERE assignment_id=? ORDER BY rowid").all(a.id);
 const pages=new Set(db.prepare("SELECT page_id FROM page_completions WHERE assignment_id=?").all(a.id).map(x=>x.page_id));
 const reviews=db.prepare("SELECT * FROM objective_reviews WHERE assignment_id=? ORDER BY rowid").all(a.id);
 const exam=latest(db,"assessments",a.id),answers=exam?JSON.parse(exam.answers):[];
 const mapped=q=>q.objectiveId??q.objective??null;
 const objectives=c.lessons.map(l=>{
  const items=itemList(c,l),ids=new Set(items.map(i=>i.id)),attempts=practice.filter(p=>ids.has(p.item_id)),latestItems=items.map(i=>attempts.filter(p=>p.item_id===i.id).at(-1)),correctlyPracticed=latestItems.filter(p=>p?.correct).length,attempted=latestItems.filter(Boolean).length;
  const complete=rich(c)?l.pages.filter(p=>pages.has(p.id)).length:Number(attempts.some(p=>p.correct));
  const assessment=answers.filter(q=>mapped(q)===l.id),correct=assessment.filter(q=>q.correct).length,missedCritical=assessment.some(q=>q.critical&&!q.correct);
  const practiced=attempted>0,last=reviews.filter(q=>q.objective_id===l.id).at(-1),lastPractice=attempts.at(-1);
  // First attempt against each item is transparent, not a statistical mastery model.
  const firstCorrect=items.filter(i=>attempts.find(p=>p.item_id===i.id)?.correct).length;
  const eligible=items.length>0&&(practiced||complete>0||assessment.length>0);
  const reviewDue=eligible?(last?days(last.at,last.correct?30:14):lastPractice?days(lastPractice.at,14):exam?days(exam.at,14):today()):null;
  const priority=assessment.length&&(correct<assessment.length||missedCritical)?"Review assessment gap":last&&!last.correct?"Review again":attempted>correctlyPracticed?"Practice needs review":reviewDue&&reviewDue<=today()?"Retention review due":!practiced?"Start learning":null;
  const status=assessment.length?(correct===assessment.length?"Independent evidence recorded":"Independent evidence needs review"):correctlyPracticed===items.length&&items.length?"Practice demonstrated":attempted?"Practicing":complete?"Content viewed":"Not started";
  return {id:l.id,title:l.title,objective:l.objective,pages:complete,totalPages:rich(c)?l.pages.length:1,practice:{attempted,total:items.length,correct:correctlyPracticed,firstCorrect,attempts:attempts.length},independent:{attempted:assessment.length,correct,missedCritical},review:{eligible,dueOn:reviewDue,lastAt:last?.at??null,lastCorrect:last?!!last.correct:null,attempts:reviews.filter(q=>q.objective_id===l.id).length},status,priority,openPage:rich(c)?l.pages.find(p=>!pages.has(p.id))?.id??l.pages[0]?.id:l.id};
 });
 return {objectives,assessment:{attempted:answers.length,mapped:answers.filter(q=>c.lessons.some(l=>l.id===mapped(q))).length},note:"Practice, independent assessment and field verification are separate evidence; none of these indicators establishes work authorization."};
}
function reviewItem(db,a,c,id){
 const lesson=c.lessons.find(l=>l.id===id);if(!lesson)fail(404,"Objective not found.");
 const evidence=objectiveEvidence(db,a,c).objectives.find(o=>o.id===id);
 if(!evidence.review.eligible)fail(409,"Start learning this objective before reviewing it.");
 const items=itemList(c,lesson),n=db.prepare("SELECT count(*) n FROM objective_reviews WHERE assignment_id=? AND objective_id=?").get(a.id,id).n;
 const item=items[n%items.length],{correct,explanation,hints,...block}=item.block;
 return {id,itemId:item.id,block:{...block,id:item.id},dueOn:evidence.review.dueOn,notice:"Rehearsal of an existing practice item, not independent reassessment."};
}
export function reviewRoute(db,actor,a,c,method,input,id){
 if(actor.role!=="learner")fail(403,"Only the learner may complete personal review.");
 const item=reviewItem(db,a,c,id);
 if(method==="GET")return item;
 if(input.itemId!==item.itemId)fail(409,"Review item changed. Reopen the review.");
 const b=itemList(c,c.lessons.find(l=>l.id===id)).find(i=>i.id===item.itemId).block,result=gradeActivity(b,input.response);
 tx(db,()=>db.prepare("INSERT INTO objective_reviews VALUES(?,?,?,?,?,?,?)").run(uid(),a.id,id,item.itemId,JSON.stringify(input.response),+result.correct,now()));
 return {correct:result.correct,explanation:result.explanation,nextReview:datePlus(today(),result.correct?30:14),evidence:objectiveEvidence(db,a,c)};
}
export function learningInsights(db,a){
 if(!educator(a))fail(403,"Instructor or administrator access required.");
 const ids=new Set(visiblePeople(db,a).map(p=>p.id)),groups=new Map();
 for(const x of db.prepare("SELECT * FROM assignments WHERE org_id=? AND site_id=? ORDER BY rowid").all(...scope(a)).filter(x=>ids.has(x.worker_id))){
  const c=JSON.parse(x.snapshot),key=c.id+"|"+c.version;
  if(!groups.has(key))groups.set(key,{id:key,title:c.title,version:c.version,cycles:0,learners:new Set(),items:new Map(),objectives:new Map()});
  const g=groups.get(key);g.cycles++;g.learners.add(x.worker_id);
  for(const o of objectiveEvidence(db,x,c).objectives){
   if(!g.objectives.has(o.id))g.objectives.set(o.id,{id:o.id,title:o.title,cycles:0,needsReview:0,independentAttempts:0,independentCorrect:0});
   const y=g.objectives.get(o.id);y.cycles++;if(o.priority&&o.priority!=="Start learning")y.needsReview++;y.independentAttempts+=o.independent.attempted;y.independentCorrect+=o.independent.correct;
  }
  const feed=(itemKey,prompt,selected,correct,critical=false,kind="practice")=>{
   if(!g.items.has(itemKey))g.items.set(itemKey,{id:itemKey,prompt,kind,critical,attempts:0,incorrect:0,firstResponses:0,firstIncorrect:0,seen:new Set(),responses:new Map()});
   const y=g.items.get(itemKey);y.attempts++;if(!correct)y.incorrect++;if(!y.seen.has(x.id)){y.seen.add(x.id);y.firstResponses++;if(!correct)y.firstIncorrect++;const s=String(selected);y.responses.set(s,(y.responses.get(s)??0)+1);}
  };
  if(rich(c)){const blocks=new Map(c.lessons.flatMap(l=>itemList(c,l)).map(i=>[i.id,i.block]));for(const p of db.prepare("SELECT * FROM activity_attempts WHERE assignment_id=? ORDER BY rowid").all(x.id)){const b=blocks.get(p.block_id);if(b)feed("p:"+b.id,b.prompt,JSON.parse(p.response).map(i=>b.options[i]).join(" · "),!!p.correct);}}
  else for(const p of db.prepare("SELECT * FROM practice_attempts WHERE assignment_id=? ORDER BY rowid").all(x.id)){const l=c.lessons.find(l=>l.id===p.objective_id);if(l)feed("p:"+l.id,l.practice.prompt,l.practice.options[p.choice],!!p.correct);}
  for(const e of db.prepare("SELECT answers FROM assessments WHERE assignment_id=? ORDER BY rowid").all(x.id))for(const q of JSON.parse(e.answers))feed("e:"+q.id,q.prompt,q.selectedText,!!q.correct,!!q.critical,"assessment");
 }
 return [...groups.values()].map(g=>({id:g.id,title:g.title,version:g.version,cycles:g.cycles,learners:g.learners.size,objectives:[...g.objectives.values()],items:[...g.items.values()].map(({seen,responses,...y})=>({...y,choices:[...responses].map(([text,count])=>({text,count}))})).sort((a,b)=>b.firstIncorrect-a.firstIncorrect||b.firstResponses-a.firstResponses)}));
}
function managePlan(db,a,p){return staff(a)&&visiblePeople(db,a).some(w=>w.id===p.worker_id);}
function planScope(db,a,p){return managePlan(db,a,p)||p.worker_id===a.id||p.mentor_id===a.id;}
function plan(db,a,id){const p=db.prepare("SELECT * FROM coaching_plans WHERE id=? AND org_id=? AND site_id=?").get(id,...scope(a));if(!p||!planScope(db,a,p))fail(404,"Coaching plan not found.");return p;}
const name=(db,id)=>db.prepare("SELECT name FROM users WHERE id=?").get(id)?.name??"Former account";
function planView(db,a,p){const ass=p.assignment_id?db.prepare("SELECT snapshot FROM assignments WHERE id=?").get(p.assignment_id):null,c=ass?JSON.parse(ass.snapshot):null;
 return {id:p.id,workerId:p.worker_id,worker:name(db,p.worker_id),mentorId:p.mentor_id,mentor:name(db,p.mentor_id),goal:p.goal,dueOn:p.due_on,course:c?.title??null,objective:c?.lessons.find(l=>l.id===p.objective_id)?.title??null,status:p.status,revision:p.revision,createdAt:p.created_at,closedAt:p.closed_at,closingNote:p.closing_note,canClose:managePlan(db,a,p)&&p.status==="open",notes:db.prepare("SELECT actor_id,note,at FROM coaching_notes WHERE plan_id=? ORDER BY rowid").all(p.id).map(n=>({author:name(db,n.actor_id),note:n.note,at:n.at})),authorization:false};
}
function coachingState(db,a){
 const plans=db.prepare("SELECT * FROM coaching_plans WHERE org_id=? AND site_id=? ORDER BY rowid DESC").all(...scope(a)).filter(p=>planScope(db,a,p)).map(p=>planView(db,a,p));
 const mentors=staff(a)?[...visiblePeople(db,a),...db.prepare("SELECT id,name FROM users WHERE org_id=? AND site_id=? AND enabled=1 AND role IN ('instructor','supervisor','admin')").all(...scope(a))].map(p=>({id:p.id,name:p.name})):[];
 return {plans,mentors,canCreate:staff(a),date:today()};
}
function feedbackView(db,a,f){const row=f.assignment_id?db.prepare("SELECT snapshot FROM assignments WHERE id=?").get(f.assignment_id):null,c=row?JSON.parse(row.snapshot):null;const page=c&&f.page_id?(rich(c)?c.lessons.flatMap(l=>l.pages).find(p=>p.id===f.page_id):c.lessons.find(l=>l.id===f.page_id)):null;return {courseTitle:c?.title??null,pageTitle:page?.title??null,id:f.id,worker:staff(a)?name(db,f.worker_id):null,assignmentId:f.assignment_id,pageId:f.page_id,category:f.category,message:f.message,status:f.status,createdAt:f.created_at,reply:f.reply,repliedAt:f.replied_at,revision:f.revision};}
export function developmentRoute(db,a,path,method,input){
 if(path==="/api/insights"&&method==="GET")return {status:200,data:learningInsights(db,a)};
 if(path==="/api/coaching"&&method==="GET")return {status:200,data:coachingState(db,a)};
 if(path==="/api/coaching"&&method==="POST"){
  if(!staff(a))fail(403,"Designated staff must create a coaching plan.");
  const p=person(db,a,input.workerId),m=db.prepare("SELECT * FROM users WHERE id=? AND org_id=? AND site_id=? AND enabled=1").get(input.mentorId,...scope(a));
  if(!m||m.id===p.id||m.role==="learner"&&!visiblePeople(db,a).some(x=>x.id===m.id))fail(400,"Select a different mentor in your scope.");
  let ass=null,objective=null;if(input.assignmentId){ass=scopedAssignment(db,a,input.assignmentId);if(ass.worker_id!==p.id)fail(400,"Assignment belongs to another learner.");if(input.objectiveId){objective=JSON.parse(ass.snapshot).lessons.find(l=>l.id===input.objectiveId);if(!objective)fail(400,"Select a valid objective.");}}
  else if(input.objectiveId)fail(400,"An objective requires a linked assignment.");
  const id=uid(),goal=note(input.goal,"Coaching goal"),due=scDate(input.dueOn);
  if(due<today())fail(400,"Select today or a future follow-up date.");
  tx(db,()=>{db.prepare("INSERT INTO coaching_plans(id,org_id,site_id,worker_id,mentor_id,assignment_id,objective_id,goal,due_on,status,created_by,created_at) VALUES(?,?,?,?,?,?,?,?,?,'open',?,?)").run(id,...scope(a),p.id,m.id,ass?.id??null,objective?.id??null,goal,due,a.id,now());audit(db,a,id,"coaching_created",{workerId:p.id,mentorId:m.id,authorization:false});});
  return {status:201,data:coachingState(db,a)};
 }
 const cp=path.match(/^\/api\/coaching\/([a-zA-Z0-9-]+)\/(note|close|cancel)$/);
 if(cp&&method==="POST"){
  const p=plan(db,a,cp[1]);if(p.status!=="open"||input.expectedRevision!==p.revision)fail(409,"Plan changed or is closed. Reopen the plan.");
  const value=note(input.note);
  if(cp[2]!=="note"&&!managePlan(db,a,p))fail(403,"Staff review is required to close a plan.");
  tx(db,()=>{if(cp[2]==="note"){db.prepare("INSERT INTO coaching_notes VALUES(?,?,?,?,?)").run(uid(),p.id,a.id,value,now());db.prepare("UPDATE coaching_plans SET revision=revision+1 WHERE id=?").run(p.id);}else{db.prepare("UPDATE coaching_plans SET status=?,revision=revision+1,closed_at=?,closing_note=? WHERE id=?").run(cp[2]==="close"?"closed":"cancelled",now(),value,p.id);}audit(db,a,p.id,"coaching_"+cp[2],{authorization:false});});
  return {status:200,data:coachingState(db,a)};
 }
 const feedbackState=()=>db.prepare("SELECT * FROM learner_feedback WHERE org_id=? AND site_id=? ORDER BY rowid DESC").all(...scope(a)).filter(f=>a.role==="learner"?f.worker_id===a.id:educator(a)).map(f=>feedbackView(db,a,f));
 if(path==="/api/feedback"&&method==="GET"){if(!educator(a)&&a.role!=="learner")fail(403,"Learner or educator access required.");return {status:200,data:feedbackState()};}
 if(path==="/api/feedback"&&method==="POST"){
  if(a.role!=="learner")fail(403,"Only learners submit learning feedback.");
  if(!["accuracy","usability","suggestion"].includes(input.category))fail(400,"Select a feedback category.");
  let ass=null,page=null;if(input.assignmentId){ass=scopedAssignment(db,a,input.assignmentId);if(input.pageId){const c=JSON.parse(ass.snapshot);page=rich(c)?c.lessons.flatMap(l=>l.pages).find(p=>p.id===input.pageId):c.lessons.find(l=>l.id===input.pageId);if(!page)fail(400,"Select a valid page.");}}
  else if(input.pageId)fail(400,"Page requires a linked assignment.");
  const id=uid();tx(db,()=>{db.prepare("INSERT INTO learner_feedback(id,org_id,site_id,worker_id,assignment_id,page_id,category,message,status,created_at) VALUES(?,?,?,?,?,?,?,?,'open',?)").run(id,...scope(a),a.id,ass?.id??null,page?.id??null,input.category,note(input.message,"Feedback"),now());audit(db,a,id,"learner_feedback_submitted");});return {status:201,data:feedbackState()};
 }
 const f=path.match(/^\/api\/feedback\/([a-zA-Z0-9-]+)\/reply$/);
 if(f&&method==="POST"){
  if(!educator(a))fail(403,"Educator access required.");const row=db.prepare("SELECT * FROM learner_feedback WHERE id=? AND org_id=? AND site_id=?").get(f[1],...scope(a));if(!row)fail(404,"Feedback not found.");if(row.status!=="open"||row.revision!==input.expectedRevision)fail(409,"Feedback already resolved or changed.");const reply=note(input.reply,"Reply");
  tx(db,()=>{db.prepare("UPDATE learner_feedback SET status='resolved',reply=?,replied_by=?,replied_at=?,revision=revision+1 WHERE id=?").run(reply,a.id,now(),row.id);audit(db,a,row.id,"learner_feedback_resolved");});return {status:200,data:feedbackState()};
 }
 fail(404,"Development action not found.");
}
