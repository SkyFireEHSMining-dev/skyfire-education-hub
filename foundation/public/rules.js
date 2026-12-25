"use strict";
let rulePreview=null,ruleEditor=null,profileEditor=null;
const relationLabel=k=>({all:"All workers",employee:"Employees",contractor:"Contractors"}[k]??k);
const scopeLabel=r=>[r.job,r.department||"All departments",relationLabel(r.worker_kind)].join(" · ");
const ruleMatches=(r,p)=>r.active&&(r.job.toLowerCase()==="all jobs"||r.job.toLowerCase()===p.job.toLowerCase())&&(!r.department||r.department.toLowerCase()===(p.department??"").toLowerCase())&&(r.worker_kind==="all"||r.worker_kind===p.kind);
function ruleAudience(r={}){
 return '<div class="fieldgrid"><label>Job (or All jobs)<input name="job" value="'+E(r.job??"All jobs")+'" required maxlength="100"></label><label>Department (blank = all)<input name="department" value="'+E(r.department??"")+'" maxlength="100" list="departments"></label><label>Workforce relationship<select name="workerKind">'+options([["all","All workers"],["employee","Employees"],["contractor","Contractors"]],r.worker_kind??"all")+'</select></label><label>Refresher planning window (days)<input name="renewalWindow" type="number" min="0" max="90" required value="'+E(r.renewal_window??30)+'"></label></div><label class="check"><input type="checkbox" name="autoAssign" '+(r.auto_assign?"checked":"")+'> Automatically assign to newly eligible workers (mandatory rules only)</label>';
}
const departmentList=()=>'<datalist id="departments">'+[...new Set(S.people.map(p=>p.department).filter(Boolean))].sort().map(x=>'<option value="'+E(x)+'">').join("")+'</datalist>';
function newRuleForm(){
 return '<details><summary>New training requirement</summary><form data-form="rule-new" class="stack"><div class="fieldgrid"><label>Requirement name<input name="name" required maxlength="160"></label><label>Published course<select name="courseId">'+options(S.catalog.map(c=>[c.id,c.title]))+'</select></label><label>Due days<input name="dueDays" type="number" min="0" max="730" value="14" required></label><label>Renewal days<input name="renewalDays" type="number" min="1" max="3650" value="365" required></label><label>Minimum assessment percent<input name="threshold" type="number" min="50" max="100" value="80" required></label></div>'+ruleAudience()+'<label class="check"><input name="required" type="checkbox"> Mandatory training (unchecked by default)</label><label class="check"><input name="practical" type="checkbox" checked> Practical evaluation required</label><button type="submit">Create requirement</button></form></details>';
}
function policyEditor(r){
 return '<div class="card stack"><div class="row between"><h3>Edit applicability · '+E(r.name)+'</h3>'+btn("Cancel","rule-cancel")+'</div><form data-form="rule-policy" data-id="'+E(r.id)+'" class="stack">'+ruleAudience(r)+'<p class="small">Changes affect future eligibility only. Existing assignments and records retain their original terms. Review and apply existing workers separately. To change the course or assessment terms, create a new rule and retire the old one.</p><label class="check"><input type="checkbox" name="confirm" required> I reviewed which workers this rule should apply to.</label><button type="submit">Save applicability</button></form></div>';
}
function previewPanel(r){
 const p=rulePreview;if(!p||p.requirementId!==r.id)return "";
 return '<div class="card stack"><div class="row between"><h3>Assignment preview · '+E(r.name)+'</h3>'+btn("Close preview","rule-cancel")+'</div><div class="rule-summary"><strong>'+p.created+' new cycle(s)</strong><span>'+p.unchanged+' retained · '+p.eligible+' eligible</span></div><label class="check"><input id="rule-early" type="checkbox" '+(p.renewEarly?"checked":"")+'> Include refresher cycles within this rule’s '+r.renewal_window+'-day window</label><p class="small">Expired or revoked records can start a new cycle; existing open and current records otherwise stay unchanged. Review before applying. Early refresher due dates do not extend current validity.</p>'+(p.rows.length?'<div class="table-wrap"><table><thead><tr><th>Worker</th><th>Action</th><th>Due date</th></tr></thead><tbody>'+p.rows.map(x=>'<tr><td>'+E(x.name)+'<div class="small">'+E(x.job)+' · '+E(x.department||"No department")+'</div></td><td>'+E(x.reason)+(x.create?' '+pill("New cycle"):"")+'</td><td>'+E(x.dueDate)+'</td></tr>').join("")+'</tbody></table></div>':empty("No eligible workers at this site."))+'<button type="button" data-action="rule-apply" data-id="'+E(r.id)+'" '+(!p.created?"disabled":"")+'>Confirm '+p.created+' new cycle(s)</button></div>';
}
function requirementsPanel(){
 const active=S.requirements.filter(r=>r.active),retired=S.requirements.filter(r=>!r.active);
 return '<section class="card stack"><div class="row between"><h2>Training requirements</h2><span class="small">'+active.length+' active</span></div><p class="small">Create a rule for this site, choose who it applies to, then review affected workers. Automatic assignment is off by default; records and existing cycles are never erased.</p>'+departmentList()+newRuleForm()+(active.length?'<div class="table-wrap"><table><thead><tr><th>Requirement</th><th>Applies to</th><th>Timing</th><th>Actions</th></tr></thead><tbody>'+active.map(r=>'<tr><td><strong>'+E(r.name)+'</strong><div class="small">'+(r.required?"Mandatory":"Optional")+' · '+(r.auto_assign?"Auto-assign":"Manual")+'</div></td><td>'+E(scopeLabel(r))+'</td><td>'+r.due_days+'d due · '+r.renewal_days+'d validity<div class="small">'+r.renewal_window+'d refresher window</div></td><td><div class="row">'+(r.required?btn("Preview & apply","rule-preview",r.id):"")+btn("Edit","rule-edit",r.id)+btn("Retire","rule-retire",r.id)+'</div></td></tr>').join("")+'</tbody></table></div>':empty("No active requirements."))+(ruleEditor?policyEditor(S.requirements.find(r=>r.id===ruleEditor)):"")+(rulePreview?previewPanel(S.requirements.find(r=>r.id===rulePreview.requirementId)):"")+(retired.length?'<details><summary>Retired requirements ('+retired.length+')</summary><ul>'+retired.map(r=>'<li>'+E(r.name)+' · '+E(scopeLabel(r))+'</li>').join("")+'</ul></details>':"")+'</section>';
}
function workerProfilePanel(){
 if(!profileEditor)return "";const p=S.people.find(p=>p.id===profileEditor);if(!p)return "";
 return '<div class="card stack"><div class="row between"><h3>Edit profile · '+E(p.name)+'</h3>'+btn("Cancel","profile-close")+'</div><form data-form="worker-profile" data-id="'+E(p.id)+'" class="stack"><div class="fieldgrid"><label>Job<input name="job" value="'+E(p.job)+'" required maxlength="100"></label><label>Department<input name="department" value="'+E(p.department)+'" maxlength="100"></label><label>Relationship<select name="kind">'+options([["employee","Employee"],["contractor","Contractor"]],p.kind)+'</select></label></div><p class="small">Newly applicable automatic rules may create first-time assignments. Existing training remains available for review.</p><label class="check"><input name="confirm" type="checkbox" required> Confirm profile change and automatic assignment of newly applicable rules.</label><button type="submit">Save profile</button></form></div>';
}
function refreshRequirementOptions(preserve=true){
 const f=root.querySelector('form[data-form="assign"]');if(!f)return;
 const p=S.people.find(p=>p.id===f.elements.workerId.value),r=p?S.requirements.filter(r=>ruleMatches(r,p)):[],val=preserve?f.elements.requirementId.value:"";
 f.elements.requirementId.innerHTML=r.length?options(r.map(x=>[x.id,x.name]),val):'<option value="">No applicable requirements</option>';
 f.querySelector('button[type="submit"]').disabled=!r.length;
}
root.addEventListener("change",e=>{
 if(e.target.matches('form[data-form="assign"] select[name="workerId"]'))refreshRequirementOptions(false);
 if(e.target.id==="rule-early"){const v=e.target.checked;run(async()=>{rulePreview=await api("requirements/"+rulePreview.requirementId+"/preview",{renewEarly:v});render();});}
});
const ruleInput=v=>({...v,renewalWindow:+v.renewalWindow,autoAssign:v.autoAssign==="on",confirm:v.confirm==="on"});
async function ruleSubmit(form){
 const t=form.dataset.form;if(!["rule-new","rule-policy","worker-profile"].includes(t))return false;
 const v=formValues(form);
 if(t==="rule-new"){await api("requirements",{...ruleInput(v),required:v.required==="on",practical:v.practical==="on",dueDays:+v.dueDays,renewalDays:+v.renewalDays,threshold:+v.threshold});toast("Requirement created");}
 if(t==="rule-policy"){const r=S.requirements.find(r=>r.id===form.dataset.id);await api("requirements/"+r.id+"/policy",{...ruleInput(v),expectedRevision:r.revision});ruleEditor=null;toast("Applicability saved");}
 if(t==="worker-profile"){const result=await api("people/"+form.dataset.id+"/profile",{...v,confirm:v.confirm==="on"});profileEditor=null;toast("Profile saved · "+result.autoAssigned+" automatically assigned");}
 rulePreview=null;await refresh();render();return true;
}
async function ruleAction(action,id){
 if(action==="rule-cancel"){ruleEditor=null;rulePreview=null;}
 else if(action==="rule-edit"){ruleEditor=id;rulePreview=null;}
 else if(action==="rule-preview"){ruleEditor=null;rulePreview=await api("requirements/"+id+"/preview",{renewEarly:false});}
 else if(action==="rule-apply"){try{const result=await api("requirements/"+id+"/apply",{confirm:true,token:rulePreview.token,renewEarly:rulePreview.renewEarly});toast(result.created+" assigned; "+result.unchanged+" unchanged");rulePreview=null;}catch(e){rulePreview=await api("requirements/"+id+"/preview",{renewEarly:rulePreview.renewEarly});render();throw e;}await refresh();}
 else if(action==="rule-retire"){const reason=window.prompt("Retire this rule? Existing assignments and records remain. Enter the reason:");if(!reason?.trim())return true;const r=S.requirements.find(r=>r.id===id);await api("requirements/"+id+"/retire",{reason,confirm:true,expectedRevision:r.revision});ruleEditor=null;rulePreview=null;await refresh();toast("Rule retired; history retained");}
 else if(action==="profile-edit"){profileEditor=id;}
 else if(action==="profile-close"){profileEditor=null;}
 else return false;render();return true;
}
