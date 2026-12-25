import {createHash} from "node:crypto";
import {scope,visiblePeople,person,uid,now,tx,audit,fail,text,integer,publishedCourse,siteRequirements} from "./db.mjs";
import {today,datePlus} from "./training.mjs";
const kinds=["announcement","podcast","video","handout","reference","practice"],MAX_MEDIA=8*1024*1024,QUOTA=64*1024*1024;
const optional=(v,label,max)=>v==null||v===""?"":text(v,label,max);
const lower=s=>s.toLowerCase();
const author=a=>a.role==="admin"||a.role==="instructor";
const canEdit=(a,p)=>a.role==="admin"||(a.role==="instructor"&&p.created_by===a.id);
const eligible=(p,w)=>(lower(p.audience_job)==="all jobs"||lower(p.audience_job)===lower(w.job))&&(!p.audience_department||lower(p.audience_department)===lower(w.department??""))&&(p.audience_kind==="all"||p.audience_kind===w.kind);
function post(db,a,id){const p=db.prepare("SELECT * FROM learning_posts WHERE id=? AND org_id=? AND site_id=?").get(id,...scope(a));if(!p)fail(404,"Learning item not found.");return p;}
function canRead(db,a,p){if(canEdit(a,p))return true;if(p.status!=="published")return false;if(a.role==="instructor")return true;return visiblePeople(db,a).some(w=>eligible(p,w));}
function resolvePost(db,a,id){const p=post(db,a,id);if(!canRead(db,a,p))fail(404,"Learning item not found.");return p;}
function learnerPost(db,a,id){if(a.role!=="learner")fail(403,"Personal learning is learner-only.");const p=resolvePost(db,a,id);if(p.status!=="published")fail(409,"This learning item is not published.");return p;}
function validateUrl(v){if(!v)return "";try{const u=new URL(v);if(u.protocol!=="https:"||u.username||u.password||u.href.length>2048)throw Error();return u.href;}catch{fail(400,"Use a valid HTTPS reference URL.");}}
function validateQuestion(v){if(!v||!Array.isArray(v.options)||v.options.length<2||v.options.length>5)fail(400,"Provide a practice question and 2–5 answer choices.");
 const options=v.options.map(x=>text(x,"Answer choice",300));if(new Set(options.map(lower)).size!==options.length)fail(400,"Answer choices must differ.");
 return {prompt:text(v.prompt,"Question",1000),options,correct:integer(v.correct,"Correct answer",0,options.length-1),explanation:text(v.explanation,"Feedback",2000)};
}
function validate(db,a,input){
 const kind=input.kind;if(!kinds.includes(kind))fail(400,"Select a learning type.");
 const title=text(input.title,"Title",160),summary=text(input.summary,"Summary",500),content=text(input.content,["podcast","video"].includes(kind)?"Transcript":"Content",32000),topic=text(input.topic,"Topic",80);
 const audienceJob=text(input.audienceJob??"All jobs","Job",100),audienceDepartment=optional(input.audienceDepartment,"Department",100),audienceKind=input.audienceKind??"all";
 if(!["all","employee","contractor"].includes(audienceKind))fail(400,"Select a valid audience.");
 const sourceLabel=text(input.sourceLabel,"Source / attribution",500),sourceUrl=validateUrl(optional(input.sourceUrl,"Source URL",2048)),courseId=input.courseId?publishedCourse(db,a,input.courseId).id:null;
 if(kind==="reference"&&!sourceUrl)fail(400,"A reference requires a source URL.");
 if(input.ackRequired!==undefined&&typeof input.ackRequired!=="boolean")fail(400,"Acknowledgement must be explicit.");
 if(input.ackRequired&&kind!=="announcement")fail(400,"Only announcements may request acknowledgement.");
 return {kind,title,summary,content,topic,audienceJob,audienceDepartment,audienceKind,sourceLabel,sourceUrl,courseId,ackRequired:+!!input.ackRequired,question:kind==="practice"?JSON.stringify(validateQuestion(input.question)):null};
}
function mediaInput(input,kind){
 if(!["podcast","video"].includes(kind))fail(400,"Media can only be attached to a podcast or video.");
 const filename=text(input.filename,"Media filename",120);if(!/^[a-zA-Z0-9][a-zA-Z0-9 ._-]*$/.test(filename))fail(400,"Use a simple media filename.");
 const b=input.base64;if(typeof b!=="string"||b.length>Math.ceil(MAX_MEDIA/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/.test(b))fail(400,"Invalid or oversized media.");
 const bytes=Buffer.from(b,"base64");if(bytes.length<12||bytes.length>MAX_MEDIA||bytes.toString("base64")!==b)fail(400,"Invalid media size or encoding.");
 const ext=filename.split(".").at(-1).toLowerCase();let mime;
 if(kind==="podcast"&&ext==="mp3"&&(bytes.subarray(0,3).toString()==="ID3"||(bytes[0]===255&&(bytes[1]&224)===224)))mime="audio/mpeg";
 else if(kind==="podcast"&&ext==="wav"&&bytes.subarray(0,4).toString()==="RIFF"&&bytes.subarray(8,12).toString()==="WAVE")mime="audio/wav";
 else if(kind==="video"&&ext==="mp4"&&bytes.subarray(4,8).toString()==="ftyp")mime="video/mp4";
 else fail(400,"Choose an MP3 or WAV podcast, or an MP4 video with a matching file header.");
 const captions=optional(input.captions,"WebVTT captions",64000);
 if(kind==="video"&&(!/^WEBVTT(?:\r?\n|$)/.test(captions)||!/\d{2}:\d{2}(?::\d{2})?\.\d{3}\s+-->\s+\d{2}:\d{2}(?::\d{2})?\.\d{3}/.test(captions)))fail(400,"Provide WebVTT captions with timed cues. For silent footage, describe the visual context.");
 return {filename,mime,sha256:createHash("sha256").update(bytes).digest("hex"),bytes,captions};
}
function metadata(db,id){return db.prepare("SELECT filename,mime,sha256,length(bytes) size,length(captions)>0 hasCaptions FROM learning_media WHERE post_id=?").get(id)??null;}
function ownEngagement(db,a,p){
 const e=db.prepare("SELECT saved,reviewed_at,acknowledged_at FROM learning_engagement WHERE post_id=? AND worker_id=?").get(p.id,a.id);
 const attempts=db.prepare("SELECT choice,correct,at,next_review FROM learning_practice_attempts WHERE post_id=? AND worker_id=? ORDER BY rowid DESC LIMIT 20").all(p.id,a.id);
 return {saved:!!e?.saved,reviewedAt:e?.reviewed_at??null,acknowledgedAt:e?.acknowledged_at??null,attempts,nextReview:attempts[0]?.next_review??null};
}
function view(db,a,p,full=false){
 const q=p.question?JSON.parse(p.question):null,engagement=a.role==="learner"?ownEngagement(db,a,p):null;
 const out={id:p.id,kind:p.kind,title:p.title,summary:p.summary,topic:p.topic,status:p.status,revision:p.revision,audienceJob:p.audience_job,audienceDepartment:p.audience_department,audienceKind:p.audience_kind,sourceLabel:p.source_label,sourceUrl:p.source_url,courseId:p.course_id,ackRequired:!!p.ack_required,publishedAt:p.published_at,author:db.prepare("SELECT name FROM users WHERE id=?").get(p.created_by).name,media:metadata(db,p.id),engagement,canEdit:canEdit(a,p)&&p.status==="draft",canPublish:a.role==="admin"&&p.status==="draft",canArchive:a.role==="admin"&&p.status==="published",archiveReason:p.archive_reason};
 if(full){out.content=p.content;out.question=q?{prompt:q.prompt,options:q.options,...(canEdit(a,p)?{correct:q.correct,explanation:q.explanation}:{})}:null;}
 if(a.role!=="learner"&&p.status==="published"&&p.ack_required){
  const people=visiblePeople(db,a).filter(w=>eligible(p,w));
  out.acknowledgements=people.map(w=>({name:w.name,workerId:w.id,at:db.prepare("SELECT acknowledged_at FROM learning_engagement WHERE post_id=? AND worker_id=?").get(p.id,w.id)?.acknowledged_at??null}));
 }
 if(a.role==="learner"){
  const linked=p.course_id?db.prepare("SELECT a.id, t.id record, a.due_date FROM assignments a LEFT JOIN training_records t ON a.id=t.assignment_id WHERE a.worker_id=? AND a.course_id=? ORDER BY a.cycle DESC,a.assigned_at DESC LIMIT 1").get(a.id,p.course_id):null;
  out.linkedAssignment=linked?.id??null;
  out.reason=engagement.nextReview&&engagement.nextReview<=today()?"Practice review due":p.ack_required&&!engagement.acknowledgedAt?"Acknowledgement requested":linked&&!linked.record?"Related to your assigned learning":engagement.saved?"Saved by you":null;
 }
 return out;
}
export function communityList(db,a){
 const rows=db.prepare("SELECT * FROM learning_posts WHERE org_id=? AND site_id=? ORDER BY COALESCE(published_at,updated_at) DESC,rowid DESC").all(...scope(a)).filter(p=>canRead(db,a,p));
 const posts=rows.map(p=>view(db,a,p));return {posts,canAuthor:author(a),canPublish:a.role==="admin",date:today(),maxMediaBytes:MAX_MEDIA};
}
export function sourceLibrary(db,a){
 if(!author(a))fail(403,"Instructor or administrator access required.");
 return db.prepare("SELECT id,title,source_label,source_url,summary FROM learning_posts WHERE org_id=? AND site_id=? AND status='published' AND kind='reference' AND lower(audience_job)='all jobs' AND audience_department='' AND audience_kind='all' ORDER BY title").all(...scope(a)).map(p=>({id:p.id,title:p.title,publisher:p.source_label,url:p.source_url,use:p.summary,type:"Approved reference"}));
}
export function communityMedia(db,a,id,captions=false){
 const p=resolvePost(db,a,id),m=db.prepare("SELECT * FROM learning_media WHERE post_id=?").get(p.id);if(!m)fail(404,"Media not found.");
 if(captions){if(!m.captions)fail(404,"Captions not found.");return {mime:"text/vtt; charset=utf-8",bytes:Buffer.from(m.captions,"utf8")};}
 return {mime:m.mime,bytes:Buffer.from(m.bytes)};
}
const checkRev=(input,p)=>{if(input.expectedRevision!==p.revision)fail(409,"This item changed. Reopen it before saving.");};
export function communityRoute(db,a,path,method,input){
 if(path==="/api/learning"&&method==="GET")return {status:200,data:communityList(db,a)};
 if(path==="/api/learning/references"&&method==="GET")return {status:200,data:sourceLibrary(db,a)};
 if(path==="/api/learning"&&method==="POST"){
  if(!author(a))fail(403,"Instructor or administrator access required.");const v=validate(db,a,input),id=uid(),at=now();
  tx(db,()=>{db.prepare("INSERT INTO learning_posts(id,org_id,site_id,kind,title,summary,content,topic,audience_job,audience_department,audience_kind,course_id,source_label,source_url,ack_required,question,status,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'draft',?,?,?)").run(id,...scope(a),v.kind,v.title,v.summary,v.content,v.topic,v.audienceJob,v.audienceDepartment,v.audienceKind,v.courseId,v.sourceLabel,v.sourceUrl,v.ackRequired,v.question,a.id,at,at);audit(db,a,id,"learning_draft_created",{kind:v.kind});});
  return {status:201,data:view(db,a,post(db,a,id),true)};
 }
 const m=path.match(/^\/api\/learning\/([a-zA-Z0-9-]+)(?:\/(draft|media|publish|archive|save|review|ack|practice))?$/);if(!m)fail(404,"Learning item not found.");
 const [,id,action]=m;
 if(method==="GET"&&!action)return {status:200,data:view(db,a,resolvePost(db,a,id),true)};
 if(method!=="POST"||!action)fail(405,"Method not allowed.");
 if(["save","review","ack","practice"].includes(action)){
  const p=learnerPost(db,a,id);
  if(action==="practice"){
   if(p.kind!=="practice")fail(400,"No practice question for this item.");
   const q=JSON.parse(p.question),choice=integer(input.choice,"Answer",0,q.options.length-1),correct=choice===q.correct,at=now(),nextReview=datePlus(today(),correct?7:2);
   tx(db,()=>{db.prepare("INSERT INTO learning_practice_attempts VALUES(?,?,?,?,?,?,?)").run(uid(),id,a.id,choice,+correct,at,nextReview);});
   return {status:200,data:{correct,explanation:q.explanation,correctAnswer:q.options[q.correct],nextReview,engagement:ownEngagement(db,a,p)}};
  }
  if(action==="save"&&typeof input.saved!=="boolean")fail(400,"Specify saved or unsaved.");
  if(action==="ack"&&!p.ack_required)fail(400,"This announcement does not request acknowledgement.");
  if(action==="ack"&&input.confirm!==true)fail(400,"Confirm acknowledgement.");
  tx(db,()=>{
   db.prepare("INSERT OR IGNORE INTO learning_engagement(post_id,worker_id) VALUES(?,?)").run(id,a.id);
   if(action==="save")db.prepare("UPDATE learning_engagement SET saved=? WHERE post_id=? AND worker_id=?").run(+input.saved,id,a.id);
   else if(action==="review")db.prepare("UPDATE learning_engagement SET reviewed_at=COALESCE(reviewed_at,?) WHERE post_id=? AND worker_id=?").run(now(),id,a.id);
   else {const result=db.prepare("UPDATE learning_engagement SET acknowledged_at=? WHERE post_id=? AND worker_id=? AND acknowledged_at IS NULL").run(now(),id,a.id);if(result.changes)audit(db,a,id,"announcement_acknowledged",{workerId:a.id,trainingCredit:false});}
  });
  return {status:200,data:ownEngagement(db,a,p)};
 }
 const p=post(db,a,id);if(!canEdit(a,p))fail(403,"Content management permission required.");checkRev(input,p);
 if(action==="archive"){
  if(a.role!=="admin"||p.status!=="published")fail(403,"Administrator publication control required.");
  const reason=text(input.reason,"Archive reason",1000);
  tx(db,()=>{db.prepare("UPDATE learning_posts SET status='archived',archived_at=?,archive_reason=?,revision=revision+1 WHERE id=?").run(now(),reason,id);audit(db,a,id,"learning_archived",{reason});});
 }else{
  if(p.status!=="draft")fail(409,"Published and archived items are immutable. Create a new draft for revisions.");
  if(action==="draft"){
   const v=validate(db,a,input);if(v.kind!==p.kind)fail(400,"Create a new item to change its type.");
   tx(db,()=>{db.prepare("UPDATE learning_posts SET title=?,summary=?,content=?,topic=?,audience_job=?,audience_department=?,audience_kind=?,course_id=?,source_label=?,source_url=?,ack_required=?,question=?,updated_at=?,revision=revision+1 WHERE id=?").run(v.title,v.summary,v.content,v.topic,v.audienceJob,v.audienceDepartment,v.audienceKind,v.courseId,v.sourceLabel,v.sourceUrl,v.ackRequired,v.question,now(),id);audit(db,a,id,"learning_draft_updated");});
  }else if(action==="media"){
   const v=mediaInput(input,p.kind);
   tx(db,()=>{const size=db.prepare("SELECT COALESCE(SUM(length(m.bytes)),0) size FROM learning_media m JOIN learning_posts p ON p.id=m.post_id WHERE p.org_id=? AND p.site_id=? AND m.post_id<>?").get(...scope(a),id).size;if(size+v.bytes.length>QUOTA)fail(413,"Demo site media quota reached.");
   db.prepare("INSERT INTO learning_media VALUES(?,?,?,?,?,?) ON CONFLICT(post_id) DO UPDATE SET filename=excluded.filename,mime=excluded.mime,sha256=excluded.sha256,bytes=excluded.bytes,captions=excluded.captions").run(id,v.filename,v.mime,v.sha256,v.bytes,v.captions);db.prepare("UPDATE learning_posts SET revision=revision+1,updated_at=? WHERE id=?").run(now(),id);audit(db,a,id,"learning_media_uploaded",{sha256:v.sha256,size:v.bytes.length});});
  }else if(action==="publish"){
   if(a.role!=="admin")fail(403,"Training administrator approval required.");if(input.confirm!==true)fail(400,"Confirm review before publishing.");
   if(["podcast","video"].includes(p.kind)&&!metadata(db,id))fail(400,"Attach the media before publishing.");
   tx(db,()=>{db.prepare("UPDATE learning_posts SET status='published',published_by=?,published_at=?,revision=revision+1 WHERE id=?").run(a.id,now(),id);audit(db,a,id,"learning_published",{kind:p.kind,trainingCredit:false});});
  }else fail(404,"Not found.");
 }
 return {status:200,data:view(db,a,post(db,a,id),true)};
}
