// Native course schema and immutable publication. Only checked-in, trusted v0.7
// content is read by the one-time seed converter; no user code is evaluated.
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {createHash} from "node:crypto";
const copy=x=>JSON.parse(JSON.stringify(x));
export const rich=c=>c?.format===2;
export const legacyId="powered-haulage-foundation";
export const templateId="powered-haulage";
const media=["truck","road","conveyor","visibility"];
const types=["text","callout","image","video","reveal","activity","reflection"];
const questions=["single","truefalse","multi","sequence","match","classify","hotspot","branch"];
const validId=x=>typeof x==="string"&&/^[a-zA-Z0-9_-]{1,80}$/.test(x);
const str=(x,max=10000)=>typeof x==="string"&&x.trim().length>0&&x.length<=max;
const unique=a=>new Set(a).size===a.length;
const arr=(a,max)=>Array.isArray(a)&&a.length<=max;
const index=(x,n)=>Number.isInteger(x)&&x>=0&&x<n;
const ensure=(ok,msg)=>{if(!ok)throw Object.assign(new Error(msg),{status:400});};
export function seedTemplate(){
 const c=vm.createContext({});
 const root=new URL("../learning-lab/",import.meta.url);
 for(const f of ["course.js","expanded.js","deep.js"])vm.runInContext(readFileSync(new URL(f,root),"utf8"),c,{timeout:1000});
 const src=readFileSync(new URL("v07.js",root),"utf8");
 vm.runInContext("const S={versions:[COURSE,EXPANDED,IMMERSIVE],people:[]};const save=()=>{};const clone=x=>JSON.parse(JSON.stringify(x));"+src.slice(src.indexOf("function v7NewEdition(){"),src.indexOf("function v7VideoQuestion("))+";v7NewEdition();",c,{timeout:1000});
 const {v,sources}=copy(vm.runInContext("({v:S.versions.at(-1),sources:SOURCELIB})",c,{timeout:1000}));
 const lessons=v.lessons.map(l=>{
  let n=0,p=0;const block=(type,fields)=>({id:l.id+"-b"+(++n),type,...fields}),page=(title,blocks)=>({id:l.id+"-p"+(++p),title,blocks});
  const activity=q=>block("activity",{questionType:q.type||"single",prompt:q.type==="hotspot"?q.prompt.replace("Look at the three highlighted areas of this original training photo.","Look at the three listed features of this illustrative training image."):q.prompt,options:q.options,rows:q.rows||[],correct:Array.isArray(q.correct)?q.correct:[q.correct],explanation:q.why,hints:q.hints||[]});
  const activities=q=>[activity(q),...(q.branch?[activity({...q.branch,type:"single"})]:[])];
  const pages=[page("Objectives & before you start",[block("callout",{title:"What you will learn",body:l.objective}),block("text",{body:l.before})])];
  const used=new Set();
  l.instructionPages.forEach((i,j)=>{
   const blocks=[block("text",{body:i.body})];
   if(i.mode?.toLowerCase().includes("image"))blocks.push(block("image",{asset:l.visual,caption:l.visualCaption}));
   if(i.example)blocks.push(block("callout",{title:"Connect it to work",body:i.example}));
   if(i.question&&i.answer)blocks.push(block("reveal",{prompt:i.question,body:i.answer}));
   for(const k of l.objectivePractice[j]||[]){if(!used.has(k)&&l.practices[k]){used.add(k);blocks.push(...activities(l.practices[k]));}}
   pages.push(page(i.title,blocks));
  });
  if(l.video)pages.push(page("Watch & reflect",[block("video",{asset:"visibility",caption:"Existing SkyFire illustrative animation; not an equipment-specific visibility map."}),block("reveal",{prompt:"What can you establish from this illustration?",body:l.verify})]));
  pages.push(page("Worked example",[block("text",{body:l.demo}),block("callout",{title:"Verify your decision",body:l.verify}),...l.practices.flatMap((q,i)=>used.has(i)?[]:activities(q))]));
  pages.push(page("Knowledge check",l.checks.flatMap(activities)));
  pages.push(page("Summary & reflection",[block("text",{body:l.summary.map(x=>"• "+x).join("\n")}),block("reflection",{prompt:l.reflectionPrompt||"What would you verify at your site?"})]));
  return {id:l.id,title:l.title,objective:l.objective,duration:l.duration,refs:l.refs,pages};
 });
 const out={format:2,id:templateId,version:1,title:v.title,duration:v.duration,tags:[v.audience||"Surface mine awareness"],scope:v.description+" Fictional development content; not approved mine training or equipment authorization.",lessons,sources,examForms:v.assessments.map((form,i)=>({id:"form-"+(i+1),items:form.map((q,j)=>({id:"f"+(i+1)+"-q"+(j+1),prompt:q.prompt,options:q.options,correct:q.correct,critical:q.critical,explanation:q.why}))})),criteria:v.fieldCriteria.map((label,i)=>({id:"field-"+(i+1),label})),origin:"SkyFire Learning Lab v0.7, content edition "+v.version};
 validateCourse(out,true);return out;
}
export function blankCourse(id,title){return {format:2,id,version:0,title,duration:"",tags:[],scope:"Fictional development content; not approved training.",lessons:[],sources:[],examForms:[],criteria:[],origin:"Original SkyFire authoring"};}
function checkQ(q,strict){
 ensure(questions.includes(q.questionType),"Invalid activity type.");
 ensure(str(q.prompt,4000)&&arr(q.options,20)&&q.options.length>=2&&q.options.every(x=>str(x,2000)),"An activity needs a prompt and at least two choices.");
 ensure(arr(q.rows,20)&&q.rows.every(x=>str(x,2000))&&arr(q.correct,20)&&q.correct.every(x=>index(x,q.options.length)),"Invalid activity choices or mapping.");
 ensure(str(q.explanation,4000)&&arr(q.hints,10)&&q.hints.every(x=>str(x,2000)),"Every activity needs explanatory feedback.");
 if(["match","classify"].includes(q.questionType))ensure(q.rows.length>0&&q.correct.length===q.rows.length,"Map each row to an answer.");
 else if(q.questionType==="sequence")ensure(q.correct.length===q.options.length&&unique(q.correct),"Sequence must use every choice once.");
 else if(q.questionType==="multi")ensure(q.correct.length>0&&unique(q.correct),"Select at least one correct choice.");
 else ensure(q.correct.length===1,"Select exactly one correct choice.");
}
export function validateCourse(c,strict=false){
 ensure(c&&c.format===2&&validId(c.id)&&str(c.title,160),"A valid course title is required.");
 ensure(typeof c.duration==="string"&&c.duration.length<=120&&str(c.scope,4000)&&arr(c.tags,20)&&c.tags.every(x=>str(x,100)),"Invalid course details.");
 ensure(arr(c.sources,100)&&c.sources.every(s=>validId(s.id)&&str(s.title,400)&&str(s.publisher,200)&&str(s.type,100)&&typeof s.use==="string"&&s.use.length<=4000&&typeof s.url==="string"&&s.url.length<=2000&&/^https:\/\/[^\s]+$/i.test(s.url))&&unique(c.sources.map(s=>s.id)),"Sources must have unique IDs, titles, publishers and HTTPS links.");
 ensure(arr(c.lessons,50)&&unique(c.lessons.map(l=>l.id)),"Invalid or duplicate lessons.");
 let ids=new Set();
 const add=id=>{ensure(validId(id)&&!ids.has(id),"Duplicate or invalid content ID.");ids.add(id);};
 for(const l of c.lessons){add(l.id);ensure(str(l.title,160)&&typeof l.objective==="string"&&l.objective.length<=4000&&typeof l.duration==="string"&&l.duration.length<=120&&arr(l.refs,100)&&l.refs.every(r=>c.sources.some(s=>s.id===r))&&unique(l.refs)&&arr(l.pages,100),"Invalid lesson or reference.");
  if(strict)ensure(str(l.objective)&&l.pages.length,"Every lesson needs an objective and pages.");
  for(const p of l.pages){add(p.id);ensure(str(p.title,160)&&arr(p.blocks,100),"Invalid page.");if(strict)ensure(p.blocks.length,"A published page cannot be empty.");
   for(const b of p.blocks){add(b.id);ensure(types.includes(b.type),"Unknown block type.");
    if(b.type==="activity"){checkQ(b,strict);if(b.videoBlockId){ensure(p.blocks.slice(0,p.blocks.indexOf(b)).some(v=>v.id===b.videoBlockId&&v.type==="video"),"Video checkpoint must follow its linked video on the same page.");ensure(Number.isInteger(b.cueSeconds)&&b.cueSeconds>=1&&b.cueSeconds<=4,"Choose a checkpoint from 1–4 seconds for this 5-second local clip.");}}
    else if(b.type==="image"||b.type==="video")ensure(media.includes(b.asset)&&(b.type==="video"?b.asset==="visibility":b.asset!=="visibility")&&str(b.caption,2000),"Select an approved local demonstration asset and caption.");
    else if(b.type==="reflection")ensure(str(b.prompt,4000),"A reflection needs a prompt.");
    else {ensure(str(b.body,20000),"A content block needs text.");if(b.type==="callout")ensure(str(b.title,160),"Callout title required.");if(b.type==="reveal")ensure(str(b.prompt,4000),"Reveal prompt required.");}
   }
  }
 }
 ensure(arr(c.examForms,10)&&unique(c.examForms.map(f=>f.id)),"Invalid assessment forms.");
 for(const f of c.examForms){add(f.id);ensure(arr(f.items,100)&&(!strict||f.items.length),"Each published assessment form needs questions.");for(const q of f.items){add(q.id);ensure(str(q.prompt,4000)&&arr(q.options,20)&&q.options.length>=2&&q.options.every(x=>str(x,2000))&&index(q.correct,q.options.length)&&typeof q.critical==="boolean"&&str(q.explanation,4000),"Invalid assessment question.");if(q.objectiveId!=null&&q.objectiveId!=="")ensure(c.lessons.some(l=>l.id===q.objectiveId),"Assessment objective must identify a lesson in this course.");}}
 ensure(arr(c.criteria,50)&&c.criteria.every(k=>validId(k.id)&&str(k.label,1000))&&unique(c.criteria.map(k=>k.id)),"Invalid practical criteria.");
 if(strict){ensure(c.lessons.length&&c.examForms.length&&c.criteria.length,"Publish requires lessons, an independent assessment and practical criteria.");ensure(c.lessons.every(l=>l.pages.some(p=>p.blocks.some(b=>b.type==="activity"))),"Every published lesson needs a scored practice activity.");}
 // Explicit allowlist prevents hidden fields in learner-visible data.
 return {format:2,id:c.id,version:Number.isInteger(c.version)?c.version:0,title:c.title,duration:c.duration,tags:c.tags,scope:c.scope,origin:str(c.origin,300)?c.origin:"Original SkyFire authoring",sources:c.sources.map(({id,title,publisher,type,use,url})=>({id,title,publisher,type,use,url})),lessons:c.lessons.map(({id,title,objective,duration,refs,pages})=>({id,title,objective,duration,refs,pages:pages.map(({id,title,blocks})=>({id,title,blocks:blocks.map(b=>{const {id,type,title,body,asset,caption,prompt,questionType,options,rows,correct,explanation,hints,videoBlockId,cueSeconds}=b;return {id,type,title,body,asset,caption,prompt,questionType,options,rows,correct,explanation,hints,...(videoBlockId?{videoBlockId,cueSeconds}:{})};})}))})),examForms:c.examForms.map(({id,items})=>({id,items:items.map(({id,prompt,options,correct,critical,explanation,objectiveId})=>({id,prompt,options,correct,critical,explanation,...(objectiveId?{objectiveId}:{})}))})),criteria:c.criteria.map(({id,label})=>({id,label}))};
}
export const allPages=c=>c.lessons.flatMap(l=>l.pages);
export function redactCourse(c,attempt=0){
 const {examForms,lessons,...rest}=c;const form=examForms[attempt%examForms.length];
 return {...rest,lessons:lessons.map(l=>({...l,pages:l.pages.map(p=>({...p,blocks:p.blocks.map(b=>{const {correct,explanation,hints,...publicB}=b;return {...publicB,hints:hints||[]};})}))})),exam:form.items.map(({correct,explanation,...q})=>q),examFormId:form.id};
}
export function gradeActivity(b,response){
 ensure(Array.isArray(response)&&response.every(x=>index(x,b.options.length)),"Choose valid responses.");
 const expected=b.correct;
 ensure(response.length>0&&(["match","classify","sequence"].includes(b.questionType)?response.length===expected.length&&(b.questionType!=="sequence"||unique(response)):b.questionType==="multi"?unique(response):response.length===1),"Complete the activity.");
 const correct=b.questionType==="multi"?response.length===expected.length&&response.every(x=>expected.includes(x)):response.length===expected.length&&response.every((x,i)=>x===expected[i]);
 return {correct,explanation:b.explanation,selected:response.map(x=>b.options[x]),expected:expected.map(x=>b.options[x])};
}
export function gradeRichExam(c,formId,answers,attempt,threshold){
 const f=c.examForms[attempt%c.examForms.length];ensure(formId===f.id,"Assessment form changed. Reload before submitting.");
 ensure(answers&&typeof answers==="object"&&!Array.isArray(answers)&&Object.keys(answers).length===f.items.length&&f.items.every(q=>index(answers[q.id],q.options.length)),"Answer every assessment item.");
 const items=f.items.map(q=>({id:q.id,...(q.objectiveId?{objectiveId:q.objectiveId}:{}),prompt:q.prompt,selected:answers[q.id],selectedText:q.options[answers[q.id]],expected:q.options[q.correct],correct:answers[q.id]===q.correct,critical:q.critical,explanation:q.explanation}));
 const percent=100*items.filter(q=>q.correct).length/items.length,criticalPassed=items.every(q=>!q.critical||q.correct);return {percent,criticalPassed,passed:percent>=threshold&&criticalPassed,items};
}
export const fingerprint=c=>createHash("sha256").update(JSON.stringify(c)).digest("hex");
