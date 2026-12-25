import {matches} from "./rule-policy.mjs";
// Outside-digital learning: participation, coaching and external credential
// intake are distinct from approved assignment records and work authorization.
import {createHash} from "node:crypto";
import {uid,now,scope,visiblePeople,siteRequirements,person,scopedAssignment,fail,text,integer,tx,audit,summarizeAssignment} from "./db.mjs";
import {today,datePlus} from "./training.mjs";
const staff=a=>a.role!=="learner", reviewer=a=>staff(a)&&a.can_approve;
const choices=(value,allowed,label)=>{if(!allowed.includes(value))fail(400,"Choose a valid "+label+".");return value;};
function date(v,label,allowFuture=false){
 if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v||(!allowFuture&&v>today()))fail(400,label+" must be a valid "+(allowFuture?"":"non-future ")+"date.");
 return v;
}
const optional=(v,label,max=1000)=>v==null||v===""?"":text(v,label,max);
const actorScope=(db,a)=>new Set(visiblePeople(db,a).map(p=>p.id));
function mustStaff(a){if(!staff(a))fail(403,"Staff access required.");}
function expectRevision(value,row){if(value!==row.revision)fail(409,"This record changed. Reload and try again.");}
const getScoped=(db,a,table,id)=>{
 // table names are internal constants, never request parameters.
 const r=db.prepare("SELECT * FROM "+table+" WHERE id=? AND org_id=? AND site_id=?").get(id,...scope(a));
 if(!r)fail(404,"Record not found in your site.");return r;
};
function parseAttachment(value){
 if(value==null)return null;
 if(typeof value!=="object"||!["application/pdf","image/png","image/jpeg"].includes(value.mediaType))fail(400,"Use a fictional PDF, PNG or JPEG file.");
 const filename=text(value.filename,"Attachment filename",120).replace(/[^a-zA-Z0-9._-]/g,"_"),mediaType=value.mediaType,b=value.base64;
 if(typeof b!=="string"||b.length>1398104||b.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(b))fail(400,"Invalid attachment or file exceeds 1 MiB.");
 const bytes=Buffer.from(b,"base64");
 if(!bytes.length||bytes.length>1048576)fail(400,"File must be between 1 byte and 1 MiB.");
 const isPDF=bytes.subarray(0,5).toString()==="%PDF-",isPNG=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),isJPG=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 if(!(mediaType==="application/pdf"?isPDF&&/\.pdf$/i.test(filename):mediaType==="image/png"?isPNG&&/\.png$/i.test(filename):isJPG&&/\.jpe?g$/i.test(filename)))fail(400,"File content and extension do not match the selected type.");
 return {filename,mediaType,bytes,sha256:createHash("sha256").update(bytes).digest("hex")};
}
function addAttachment(db,a,kind,entity,worker,file){
 if(!file)return null;const id=uid();
 db.prepare("INSERT INTO evidence_attachments VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").run(id,...scope(a),worker,kind,entity,file.filename,file.mediaType,file.sha256,file.bytes,a.id,now());
 audit(db,a,entity,"fictional_attachment_added",{attachmentId:id,sha256:file.sha256});return id;
}
function attachmentMeta(db,a,kind,id,allowed=true){
 if(!allowed)return null;return db.prepare("SELECT id,filename,media_type mediaType,sha256,length(bytes) size FROM evidence_attachments WHERE org_id=? AND site_id=? AND kind=? AND entity_id=?").get(...scope(a),kind,id)??null;
}
export function evidenceDownload(db,a,id){
 const file=getScoped(db,a,"evidence_attachments",id);
 person(db,a,file.worker_id);
 if(file.kind==="credential"){
  const c=getScoped(db,a,"external_credentials",file.entity_id);
  if(a.role==="supervisor"&&!reviewer(a)&&c.status!=="accepted")fail(404,"Attachment not available.");
 }else if(file.kind==="observation"){getScoped(db,a,"field_observations",file.entity_id);}
 else fail(404,"Attachment not available.");
 return file;
}
function roster(db,id){return db.prepare("SELECT r.*,u.name FROM session_roster r JOIN users u ON u.id=r.worker_id WHERE r.session_id=? ORDER BY u.name").all(id);}
function sessionAccess(db,a,id,manage=false){
 const s=getScoped(db,a,"learning_sessions",id),rows=roster(db,s.id),ids=actorScope(db,a),visible=rows.filter(r=>ids.has(r.worker_id));
 const canManage=staff(a)&&(a.role==="admin"||s.created_by===a.id)&&rows.every(r=>ids.has(r.worker_id));
 if(manage&&!canManage)fail(403,"Only the session facilitator or site administrator can change its full roster.");
 if(!visible.length&&!canManage)fail(404,"Session not found in your scope.");
 return {s,visible,rows,canManage};
}
function sessionView(db,a,id){
 const {s,visible,canManage}=sessionAccess(db,a,id);
 // No roster demographics/check-ins of coworkers are returned to a learner.
 return {id:s.id,kind:s.kind,title:s.title,scheduledOn:s.scheduled_on,plannedMinutes:s.planned_minutes,location:s.location,facilitator:s.facilitator,topic:s.topic,status:s.status,revision:s.revision,heldOn:s.held_on,actualMinutes:s.actual_minutes,closingNote:staff(a)?s.closing_note:null,cancelReason:s.cancel_reason,canManage,corrections:staff(a)?db.prepare("SELECT payload,at FROM audit WHERE org_id=? AND site_id=? AND entity_id=? AND event='attendance_corrected' ORDER BY rowid").all(...scope(a),s.id).map(x=>({...JSON.parse(x.payload),at:x.at})).filter(x=>visible.some(r=>r.worker_id===x.workerId)):[],roster:visible.map(r=>({workerId:r.worker_id,name:r.name,checkinAt:r.checkin_at,attendance:r.attendance,minutes:r.attended_minutes,markedAt:r.marked_at}))};
}
function obsView(db,a,o){
 return {id:o.id,workerId:o.worker_id,assignmentId:o.assignment_id,task:o.task,observedOn:o.observed_on,minutes:o.minutes,outcome:o.outcome,context:o.context,followup:o.followup,recordedBy:db.prepare("SELECT name FROM users WHERE id=?").get(o.recorded_by).name,recordedAt:o.recorded_at,voidedAt:o.voided_at,voidReason:o.void_reason,canVoid:staff(a)&&!o.voided_at&&(a.role==="admin"||o.recorded_by===a.id),attachment:attachmentMeta(db,a,"observation",o.id)};
}
function credentialValidity(c){
 if(c.status==="revoked")return "Revoked";if(c.status==="rejected")return "Rejected";if(c.status==="submitted")return "Pending review";
 if(!c.expires_on)return "Accepted · no expiry supplied";if(c.expires_on<today())return "Expired";if(c.expires_on<=datePlus(today(),30))return "Due soon";return "Accepted";
}
function credentialView(db,a,c){
 const seeFull=a.role!=="supervisor"||reviewer(a);
 return {id:c.id,workerId:c.worker_id,title:c.title,issuer:c.issuer,issuedOn:c.issued_on,expiresOn:c.expires_on,reference:seeFull?c.reference:null,status:c.status,validity:credentialValidity(c),revision:c.revision,submittedAt:c.submitted_at,reviewedAt:c.reviewed_at,reviewedBy:c.reviewed_by?db.prepare("SELECT name FROM users WHERE id=?").get(c.reviewed_by).name:null,reviewNote:seeFull?c.review_note:null,history:seeFull?db.prepare("SELECT event,payload,at FROM audit WHERE org_id=? AND site_id=? AND entity_id=? AND event IN ('external_credential_submitted','external_credential_accepted','external_credential_rejected','external_credential_revoked') ORDER BY rowid").all(...scope(a),c.id).map(x=>({event:x.event.replace("external_credential_",""),at:x.at,note:JSON.parse(x.payload).reviewNote??null})):[],canReview:reviewer(a)&&c.status==="submitted",canRevoke:reviewer(a)&&c.status==="accepted",attachment:attachmentMeta(db,a,"credential",c.id,seeFull||c.status==="accepted"),portableOrigin:seeFull?JSON.parse(db.prepare("SELECT source_payload FROM portable_claims WHERE credential_id=?").get(c.id)?.source_payload??"null"):null,requirementCredit:false,authorization:false};
}
function readiness(db,a){
 const people=visiblePeople(db,a),requirements=siteRequirements(db,a).filter(r=>r.required&&r.active);
 const rows=[];
 for(const p of people)for(const r of requirements.filter(r=>matches(r,p))){
  const assignment=db.prepare("SELECT * FROM assignments WHERE org_id=? AND site_id=? AND worker_id=? AND requirement_id=? ORDER BY cycle DESC LIMIT 1").get(...scope(a),p.id,r.id);
  const s=assignment?summarizeAssignment(db,assignment):null;
  let status="Not assigned",action="Assign training",priority="attention",dueDate=null,expires=null,canRenewEarly=false;
  if(s){dueDate=s.dueDate;expires=s.record?.validUntil??null;
   if(s.record?.status==="Current"){if(r.renewal_window>0&&expires<=datePlus(today(),r.renewal_window)){status="Due soon";priority="soon";action="Start refresher cycle";canRenewEarly=true;}else{status="Current";priority="current";action="No action";}}
   else if(s.record){status=s.record.status;action="Assign eligible renewal";}
   else if(s.cycle>1&&db.prepare("SELECT tr.valid_until FROM training_records tr JOIN assignments prev ON prev.id=tr.assignment_id WHERE prev.worker_id=? AND prev.requirement_id=? AND prev.cycle=? AND tr.revoked_at IS NULL AND tr.valid_until>=?").get(p.id,r.id,s.cycle-1,today())){
    const previous=db.prepare("SELECT tr.valid_until FROM training_records tr JOIN assignments prev ON prev.id=tr.assignment_id WHERE prev.worker_id=? AND prev.requirement_id=? AND prev.cycle=?").get(p.id,r.id,s.cycle-1);
    expires=previous.valid_until;status=s.overdue?"Renewal overdue":"Renewal in progress";priority=s.overdue?"attention":"soon";action="Review refresher cycle";
   }
   else if(s.overdue){status="Overdue";action=s.status==="Approval pending"?"Review evidence":s.status==="Practical evaluation"?"Schedule practical evaluation":"Follow up on training";}
   else{status=s.status;priority="open";action=s.status==="Approval pending"?"Review evidence":s.status==="Practical evaluation"?"Schedule practical evaluation":"Continue training";}
  }
  rows.push({workerId:p.id,name:p.name,job:p.job,kind:p.kind,department:p.department,renewalWindow:r.renewal_window,requirementId:r.id,requirement:r.name,assignmentId:assignment?.id??null,cycle:s?.cycle??null,status,action,priority,dueDate,expires,canRenewEarly,authorization:false});
 }
 return {rows,requiredRules:requirements.length,asOf:today(),renewalHorizonDays:null};
}
export function workforceState(db,a){
 const ids=actorScope(db,a);
 const allSessions=db.prepare("SELECT id,created_by FROM learning_sessions WHERE org_id=? AND site_id=? ORDER BY scheduled_on DESC,created_at DESC").all(...scope(a));
 const sessions=allSessions.filter(s=>roster(db,s.id).some(r=>ids.has(r.worker_id))||(staff(a)&&(a.role==="admin"||s.created_by===a.id))).map(s=>{try{return sessionView(db,a,s.id);}catch(e){if(e.status===404)return null;throw e;}}).filter(Boolean);
 const observations=db.prepare("SELECT * FROM field_observations WHERE org_id=? AND site_id=? ORDER BY observed_on DESC,recorded_at DESC").all(...scope(a)).filter(o=>ids.has(o.worker_id)).map(o=>obsView(db,a,o));
 const credentials=db.prepare("SELECT * FROM external_credentials WHERE org_id=? AND site_id=? ORDER BY submitted_at DESC").all(...scope(a)).filter(c=>ids.has(c.worker_id)).map(c=>credentialView(db,a,c));
 return {date:today(),sessions,observations,credentials,readiness:readiness(db,a),canReviewCredentials:!!reviewer(a)};
}
export function personalPortfolio(db,a){
 if(a.role!=="learner")fail(403,"Personal portfolio is available from the learner account.");
 const records=db.prepare("SELECT r.*,a.snapshot FROM training_records r JOIN assignments a ON a.id=r.assignment_id WHERE r.org_id=? AND r.site_id=? AND r.worker_id=? ORDER BY r.issued_at").all(...scope(a),a.id);
 const external=db.prepare("SELECT * FROM external_credentials WHERE org_id=? AND site_id=? AND worker_id=? AND status IN ('accepted','revoked') ORDER BY issued_on").all(...scope(a),a.id);
 return {schema:"skyfire.education.personal-portfolio.demo.v1",exportedAt:now(),fictional:true,issuer:{name:db.prepare("SELECT name FROM organizations WHERE id=?").get(a.org_id).name},person:{name:a.name,id:a.id},records:records.map(r=>({recordId:r.id,courseId:r.course_id,courseTitle:JSON.parse(r.snapshot).title,courseVersion:r.course_version,issuedAt:r.issued_at,validUntil:r.valid_until,revision:r.revision,revokedAt:r.revoked_at,status:r.revoked_at?"Revoked":r.valid_until<today()?"Expired":"Current",authorization:false})),externalCredentials:external.map(c=>({credentialId:c.id,title:c.title,issuer:c.issuer,issuedOn:c.issued_on,expiresOn:c.expires_on,status:c.status,validity:credentialValidity(c),revision:c.revision,portableOrigin:JSON.parse(db.prepare("SELECT source_payload FROM portable_claims WHERE credential_id=?").get(c.id)?.source_payload??"null"),requirementCredit:false,authorization:false})),notice:"Fictional summary only. May be re-imported as unverified external claims; not official certificates, signed verification, or a database restore package. Company session details, observation notes and files are intentionally excluded."};
}
export function workforceRoute(db,a,path,method,input){
 if(path==="/api/workforce"&&method==="GET")return {status:200,data:workforceState(db,a)};
 if(method!=="POST")fail(405,"Method not allowed.");
 const data=()=>({status:200,data:workforceState(db,a)});
 if(path==="/api/workforce/sessions"){
  mustStaff(a);const kind=choices(input.kind,["classroom","toolbox"],"session type"),title=text(input.title,"Session title"),scheduled=date(input.scheduledOn,"Scheduled date",true),planned=integer(input.plannedMinutes,"Planned minutes",1,720),location=text(input.location,"Training location"),facilitator=text(input.facilitator,"Facilitator"),topic=text(input.topic,"Learning topics / objective",2000);
  if(!Array.isArray(input.workerIds)||!input.workerIds.length||input.workerIds.length>300||new Set(input.workerIds).size!==input.workerIds.length)fail(400,"Select at least one unique learner (maximum 300).");
  const workers=input.workerIds.map(id=>person(db,a,id));const id=uid();
  tx(db,()=>{db.prepare("INSERT INTO learning_sessions(id,org_id,site_id,kind,title,scheduled_on,planned_minutes,location,facilitator,topic,status,created_by,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,'scheduled',?,?)").run(id,...scope(a),kind,title,scheduled,planned,location,facilitator,topic,a.id,now());for(const p of workers)db.prepare("INSERT INTO session_roster(session_id,worker_id) VALUES(?,?)").run(id,p.id);audit(db,a,id,"learning_session_scheduled",{kind,workers:workers.length,scheduled});});
  return {status:201,data:{id,...workforceState(db,a)}};
 }
 const session=path.match(/^\/api\/workforce\/session\/([a-zA-Z0-9-]+)\/(open|checkin|attendance|close|cancel|correct)$/);
 if(session){
  const action=session[2],id=session[1],{s,rows}=sessionAccess(db,a,id,action!=="checkin");
  if(action==="checkin"){
   if(a.role!=="learner")fail(403,"Sign in as the attending learner.");
   if(s.status!=="open")fail(409,"The instructor has not opened this session or it is closed.");
   const r=rows.find(r=>r.worker_id===a.id);if(!r)fail(404,"You are not on this roster.");
   if(!r.checkin_at)tx(db,()=>{db.prepare("UPDATE session_roster SET checkin_at=? WHERE session_id=? AND worker_id=?").run(now(),id,a.id);audit(db,a,id,"learner_checkin",{workerId:a.id});});
   return data();
  }
  expectRevision(input.expectedRevision,s);
  if(action==="open"){
   if(s.status!=="scheduled"||s.scheduled_on>today())fail(409,"Only a scheduled session on or before today can be opened.");
   tx(db,()=>{db.prepare("UPDATE learning_sessions SET status='open',opened_at=?,revision=revision+1 WHERE id=?").run(now(),id);audit(db,a,id,"session_opened");});return data();
  }
  if(action==="cancel"){
   if(!["scheduled","open"].includes(s.status))fail(409,"A finalized session cannot be cancelled.");
   const reason=text(input.reason,"Cancellation reason",1000);
   tx(db,()=>{db.prepare("UPDATE learning_sessions SET status='cancelled',cancel_reason=?,closed_at=?,revision=revision+1 WHERE id=?").run(reason,now(),id);audit(db,a,id,"session_cancelled",{reason});});return data();
  }
  if(action==="correct"){
   if(a.role!=="admin")fail(403,"Administrator approval is required to correct finalized attendance.");
   if(s.status!=="closed")fail(409,"Only finalized attendance can be corrected.");
   const before=rows.find(r=>r.worker_id===input.workerId);if(!before)fail(400,"Learner is not on this roster.");
   const status=choices(input.status,["present","partial","absent"],"attendance status"),minutes=integer(input.minutes,"Actual attended minutes",0,s.actual_minutes),reason=text(input.reason,"Correction reason",1000);
   if((status==="present"&&minutes!==s.actual_minutes)||(status==="partial"&&(minutes<=0||minutes>=s.actual_minutes))||(status==="absent"&&minutes!==0))fail(400,"Corrected attendance must match the recorded actual session duration.");
   tx(db,()=>{db.prepare("UPDATE session_roster SET attendance=?,attended_minutes=?,marked_by=?,marked_at=? WHERE session_id=? AND worker_id=?").run(status,minutes,a.id,now(),s.id,before.worker_id);db.prepare("UPDATE learning_sessions SET revision=revision+1 WHERE id=?").run(s.id);audit(db,a,s.id,"attendance_corrected",{workerId:before.worker_id,previous:{status:before.attendance,minutes:before.attended_minutes,markedBy:before.marked_by,markedAt:before.marked_at},current:{status,minutes},reason});});return data();
  }
  if(s.status!=="open")fail(409,"Open the session before recording attendance.");
  if(action==="attendance"){
   if(!Array.isArray(input.marks)||!input.marks.length||input.marks.length>300||new Set(input.marks.map(m=>m.workerId)).size!==input.marks.length)fail(400,"Provide unique roster entries.");
   const marks=input.marks.map(m=>{if(!rows.some(r=>r.worker_id===m.workerId))fail(400,"Learner is not on this roster.");const status=choices(m.status,["present","partial","absent","unmarked"],"attendance status"),minutes=status==="unmarked"?null:integer(m.minutes,"Minutes attended",0,720);if((status==="absent"&&minutes!==0)||(["present","partial"].includes(status)&&minutes===0))fail(400,"Absent means zero minutes; attended statuses need positive actual minutes.");return {workerId:m.workerId,status,minutes};});
   tx(db,()=>{for(const m of marks){const before=rows.find(r=>r.worker_id===m.workerId);db.prepare("UPDATE session_roster SET attendance=?,attended_minutes=?,marked_by=?,marked_at=? WHERE session_id=? AND worker_id=?").run(m.status,m.minutes,a.id,now(),id,m.workerId);audit(db,a,id,"attendance_marked",{workerId:m.workerId,previous:{status:before.attendance,minutes:before.attended_minutes},current:m});}db.prepare("UPDATE learning_sessions SET revision=revision+1 WHERE id=?").run(id);});return data();
  }
  const actual=integer(input.actualMinutes,"Actual session minutes",1,720),held=date(input.heldOn,"Actual training date"),note=optional(input.note,"Closing note",2000);
  if(input.confirm!==true)fail(400,"Confirm the actual attendance and minutes.");
  if(rows.some(r=>r.attendance==="unmarked"||r.attended_minutes==null))fail(409,"Mark all roster entries before closing.");
  if(rows.some(r=>r.attended_minutes>actual||(r.attendance==="present"&&r.attended_minutes!==actual)||(r.attendance==="partial"&&r.attended_minutes>=actual)))fail(400,"Full attendance must equal actual session minutes; partial attendance must be shorter.");
  tx(db,()=>{db.prepare("UPDATE learning_sessions SET status='closed',held_on=?,actual_minutes=?,closing_note=?,closed_at=?,revision=revision+1 WHERE id=?").run(held,actual,note,now(),id);audit(db,a,id,"session_closed",{heldOn:held,actualMinutes:actual,attendanceOnly:true});});return data();
 }
 if(path==="/api/workforce/observations"){
  mustStaff(a);const p=person(db,a,input.workerId),task=text(input.task,"Task or coaching topic"),observed=date(input.observedOn,"Observation date"),minutes=integer(input.minutes,"Observed minutes",1,720),outcome=choices(input.outcome,["observed","coaching","not_demonstrated"],"observation outcome"),context=text(input.context,"What was observed",3000),followup=optional(input.followup,"Follow-up",2000),file=parseAttachment(input.attachment);
  if(outcome!=="observed"&&!followup)fail(400,"Record a follow-up when coaching or further practice is needed.");
  let assignment=null;if(input.assignmentId){const x=scopedAssignment(db,a,input.assignmentId);if(x.worker_id!==p.id)fail(400,"The linked assignment belongs to another learner.");assignment=x.id;}
  const id=uid();tx(db,()=>{db.prepare("INSERT INTO field_observations(id,org_id,site_id,worker_id,assignment_id,task,observed_on,minutes,outcome,context,followup,recorded_by,recorded_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)").run(id,...scope(a),p.id,assignment,task,observed,minutes,outcome,context,followup,a.id,now());addAttachment(db,a,"observation",id,p.id,file);audit(db,a,id,"field_observation_recorded",{workerId:p.id,assignmentId:assignment,outcome,competency:false});});return {status:201,data:{id,...workforceState(db,a)}};
 }
 const obs=path.match(/^\/api\/workforce\/observation\/([a-zA-Z0-9-]+)\/void$/);
 if(obs){mustStaff(a);const o=getScoped(db,a,"field_observations",obs[1]);person(db,a,o.worker_id);if(a.role!=="admin"&&a.id!==o.recorded_by)fail(403,"Only the recorder or administrator can void this observation.");if(o.voided_at)fail(409,"Observation already voided.");const reason=text(input.reason,"Reason",1000);tx(db,()=>{db.prepare("UPDATE field_observations SET voided_at=?,voided_by=?,void_reason=? WHERE id=?").run(now(),a.id,reason,o.id);audit(db,a,o.id,"observation_voided",{reason});});return data();}
 if(path==="/api/workforce/credentials"){
  const p=person(db,a,a.role==="learner"?a.id:input.workerId),title=text(input.title,"Credential title"),issuer=text(input.issuer,"Issuing organization"),issued=date(input.issuedOn,"Issue date"),expires=input.expiresOn?date(input.expiresOn,"Expiration date",true):null,reference=optional(input.reference,"Credential reference",1000),file=parseAttachment(input.attachment);
  if(a.role==="learner"&&input.workerId&&input.workerId!==a.id)fail(403,"Submit only your own credential.");
  if(expires&&expires<issued)fail(400,"Expiration cannot precede the issue date.");
  if(!reference&&!file)fail(400,"Provide a fictional document or issuer reference for review.");
  const id=uid();tx(db,()=>{db.prepare("INSERT INTO external_credentials(id,org_id,site_id,worker_id,title,issuer,issued_on,expires_on,reference,submitted_by,submitted_at,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,'submitted')").run(id,...scope(a),p.id,title,issuer,issued,expires,reference,a.id,now());addAttachment(db,a,"credential",id,p.id,file);audit(db,a,id,"external_credential_submitted",{workerId:p.id});});return {status:201,data:{id,...workforceState(db,a)}};
 }
 const credential=path.match(/^\/api\/workforce\/credential\/([a-zA-Z0-9-]+)\/(review|revoke)$/);
 if(credential){
  if(!reviewer(a))fail(403,"Record approval permission required.");
  const c=getScoped(db,a,"external_credentials",credential[1]);person(db,a,c.worker_id);expectRevision(input.expectedRevision,c);
  const action=credential[2],note=text(input.note,"Verification or revocation note",2000);
  let status;if(action==="review"){if(c.status!=="submitted")fail(409,"Only a pending submission can be reviewed.");status=choices(input.decision,["accepted","rejected"],"review decision");if(status==="accepted"&&input.confirm!==true)fail(400,"Confirm that you reviewed the issuer evidence, not work authorization.");}
  else{if(c.status!=="accepted")fail(409,"Only an accepted credential can be revoked.");status="revoked";}
  tx(db,()=>{db.prepare("UPDATE external_credentials SET status=?,revision=revision+1,reviewed_by=?,reviewed_at=?,review_note=? WHERE id=?").run(status,a.id,now(),note,c.id);audit(db,a,c.id,"external_credential_"+status,{previous:c.status,reviewNote:note,previousReviewNote:c.review_note,requirementCredit:false,authorization:false});});return data();
 }
 fail(404,"Workforce action not found.");
}
