// Optional development-only browser smoke via locally installed Chrome/ChromeDriver.
// No npm runtime dependency; this runs against real loopback UI and SQLite.
import {spawn} from "node:child_process";
import {mkdirSync,writeFileSync} from "node:fs";
import {setTimeout as delay} from "node:timers/promises";
import assert from "node:assert/strict";
import {createApp} from "../server.mjs";
const app=createApp(),url=await app.listen(0),port=Number(process.env.CHROMEDRIVER_PORT||9515),driverUrl="http://127.0.0.1:"+port;
const driver=spawn(process.env.CHROMEDRIVER||"chromedriver",["--port="+port,"--allowed-ips=127.0.0.1"],{stdio:"ignore"});
let driverError,session;
driver.on("error",e=>driverError=e);
async function wd(path,data,method=data===undefined?"GET":"POST"){
 const r=await fetch(driverUrl+path,{method,headers:{"Content-Type":"application/json"},body:data===undefined?undefined:JSON.stringify(data)});
 const j=await r.json();if(!r.ok||j.value?.error)throw Error(j.value?.message??"WebDriver request failed");return j.value;
}
async function waitFor(fn,label,ms=12000){
 const deadline=Date.now()+ms;let last;
 while(Date.now()<deadline){try{const value=await fn();if(value)return value;}catch(e){last=e;}await delay(120);}
 throw Error("Timed out: "+label+(last?" ("+last.message+")":""));
}
const command=(p,d,m)=>wd("/session/"+session+p,d,m);
const js=(script,...args)=>command("/execute/sync",{script,args});
async function click(selector){
 await waitFor(async()=>{const value=await command("/element",{using:"css selector",value:selector});const id=value["element-6066-11e4-a52e-4f735466cecf"];await command("/element/"+id+"/click",{});return true;},selector);
}
const hasText=t=>waitFor(()=>js("return document.body.innerText.includes(arguments[0])",t),t);
const heading=t=>waitFor(()=>js("return document.querySelector('h1')?.textContent === arguments[0]",t),"heading "+t);
const present=selector=>waitFor(()=>js("return Boolean(document.querySelector(arguments[0]))",selector),selector);
async function login(user,title){
 await click('button[data-action="fill-login"][data-id="'+user+'"]');
 await click('form[data-form="login"] button[type="submit"]');await hasText(title);
}
async function logout(){await click('button[data-action="logout"]');await hasText("Sign in");}
async function setValue(selector,value){await present(selector);assert.equal(await js("const e=document.querySelector(arguments[0]);if(!e)return false;e.value=arguments[1];e.dispatchEvent(new Event('change',{bubbles:true}));return true;",selector,value),true);}
async function screenshot(name){mkdirSync("test/screenshots",{recursive:true});writeFileSync("test/screenshots/"+name+".png",Buffer.from(await command("/screenshot"),"base64"));}
try{
 await waitFor(async()=>{if(driverError)throw driverError;return (await wd("/status"))?.ready;},"ChromeDriver startup");
 const capabilities={browserName:"chrome","goog:chromeOptions":{args:["--headless=new","--no-sandbox","--disable-dev-shm-usage","--window-size=1440,950"],...(process.env.CHROME_BIN?{binary:process.env.CHROME_BIN}:{})}};
 const result=await wd("/session",{capabilities:{alwaysMatch:capabilities}});session=result.sessionId;
 await command("/url",{url});
 await login("admin","Training overview");
 await click('button[data-action="nav"][data-id="people"]');await hasText("Assign training");
 await setValue('form[data-form="assign"] select[name="workerId"]',"jordan");
 await click('form[data-form="assign"] button[type="submit"]');await hasText("Training assigned");
 await screenshot("01-admin-assignment");await logout();
 await login("jordan","Welcome, Jordan");
 await click('button[data-action="open"]');await hasText("Lesson outline");
 for(const [id,answer] of [["visibility",1],["communication",0],["conditions",2]]){
   await click('button[data-action="objective"][data-id="'+id+'"]');
   await click('form[data-form="practice"] input[value="'+answer+'"]');
   await click('form[data-form="practice"] button[type="submit"]');
   await hasText("Correct");
 }
 await click('button[data-action="objective"][data-id="assessment"]');
 for(const [id,answer] of Object.entries({q1:1,q2:0,q3:1,q4:0,q5:2}))await click('input[name="'+id+'"][value="'+answer+'"]');
 await click('form[data-form="assessment"] button[type="submit"]');
 await hasText("Latest result: 100%");await screenshot("02-learner-assessment");await logout();
 await login("instructor","Training overview");
 await click('button[data-action="nav"][data-id="people"]');await heading("People & Training");await click('button[data-action="open"]');await present('form[data-form="evaluate"]');
 for(const id of ["recognition","separation","communication","reassess"])await click('form[data-form="evaluate"] input[name="'+id+'"][value="yes"]');
 await setValue('form[data-form="evaluate"] textarea',"Synthetic browser smoke observation.");
 await click('form[data-form="evaluate"] button[type="submit"]');await hasText("Practical criteria met");await logout();
 await login("admin","Training overview");
 await click('button[data-action="nav"][data-id="people"]');await heading("People & Training");await click('button[data-action="open"]');await present('form[data-form="approve"]');
 await click('form[data-form="approve"] input[name="confirm"]');await click('form[data-form="approve"] button[type="submit"]');await hasText("Fictional record issued");
 await click('button[data-action="record"]');await hasText("NOT an official training certificate");await screenshot("03-training-record");
 await click('button[data-action="record-back"]');await hasText("Record approval");
 await click('button[data-action="nav"][data-id="integration"]');await heading("Integration Lab");
 await click('button[data-action="sync"][data-id="true"]');await hasText("Current (demo record only)");await screenshot("04-integration");
 // Exercise native full-course authoring and evidence without changing identity.
 await click('button[data-action="nav"][data-id="courses"]');await heading("Courses");
 await click('button[data-action="course-open"][data-id="powered-haulage"]');await heading("Powered Haulage Safety");
 await screenshot("07-course-builder");
 await click('button[data-action="studio-preview"]');await hasText("Learner preview");await screenshot("08-course-preview");
 await click('button[data-action="studio-preview"]');
 await click('button[data-action="block-add"][data-id="text"]');
 await setValue('textarea[data-edit$=".body"]',"Fictional authored test note.");
 await click('button[data-action="studio-save"]');await hasText("Draft saved");
 await click('button[data-action="studio-preview"]');await hasText("Fictional authored test note.");
 await click('button[data-action="studio-preview"]');
 // Publish through the same browser UI (the native confirmation is deliberate).
 await js("setTimeout(()=>document.querySelector('[data-action=studio-publish]').click(),0);");
 await waitFor(async()=>{try{await command("/alert/accept",{});return true;}catch{return false;}},"publish confirmation");
 await hasText("Published v2");await logout();
 await login("jordan","Welcome, Jordan");await click('button[data-action="nav"][data-id="courses"]');
 await click('button[data-action="elective"]');await heading("Powered Haulage Safety");
 await click('button[data-action="rich-complete"]');await hasText("What equipment interaction means");
 await click('form[data-form="rich-activity"] input[value="1"]');await click('form[data-form="rich-activity"] button');await hasText("Review and retry");
 await click('form[data-form="rich-activity"] input[value="0"]');await click('form[data-form="rich-activity"] button');await hasText("Correct");
 await click('button[data-action="rich-complete"]');await hasText("Recognizing blind areas");await screenshot("09-full-course-learning");
 await js("const b=Array.from(document.querySelectorAll('[data-action=rich-page]')).find(x=>x.textContent.includes('Watch & reflect'));b.closest('details').open=true;b.click();");
 await present("video");await waitFor(()=>js("return document.querySelector('video')?.readyState>=1"),"local video metadata");
 await screenshot("10-local-video");await logout();await login("admin","Training overview");
 // Learning beyond the course: one workspace plus a private check-in station.
 await click('button[data-action="nav"][data-id="workforce"]');await heading("Learning activity");
 await click('button[data-action="w-new"]');
 await setValue('form[data-form="w-session-create"] select[name="kind"]',"toolbox");
 await setValue('form[data-form="w-session-create"] input[name="title"]',"Fictional browser toolbox talk");
 await setValue('form[data-form="w-session-create"] input[name="plannedMinutes"]',"20");
 await setValue('form[data-form="w-session-create"] input[name="location"]',"Fictional crew room");
 await setValue('form[data-form="w-session-create"] textarea[name="topic"]',"Discuss recorded learning goals.");
 await click('form[data-form="w-session-create"] input[value="jordan"]');
 await click('form[data-form="w-session-create"] input[value="avery"]');
 await click('form[data-form="w-session-create"] button[type="submit"]');await hasText("Session scheduled");
 await click('button[data-action="w-session-open"]');await hasText("Attendance roster");
 await screenshot("12-attendance-roster");await logout();
 await command("/url",{url:url+"/?checkin=1"});await heading("Session check-in");
 await setValue('form[data-form="login"] input[name="username"]',"jordan");
 await setValue('form[data-form="login"] input[name="password"]',"SkyFireDemo-Only!");
 await click('form[data-form="login"] button');await hasText("Fictional browser toolbox talk");
 assert.equal(await js("return document.body.innerText.includes('Avery Chen')"),false);
 await screenshot("13-shared-checkin");
 await click('button[data-action="w-station-checkin"]');await hasText("Next learner may sign in");
 await present('form[data-form="login"]');
 await command("/url",{url});await login("admin","Training overview");
 await click('button[data-action="nav"][data-id="workforce"]');await heading("Learning activity");
 await click('button[data-action="w-session"]');await hasText("Self check-in received");
 await setValue('select[name="mark-jordan"]',"present");
 await setValue('input[name="minutes-jordan"]',"20");
 await setValue('select[name="mark-avery"]',"partial");
 await setValue('input[name="minutes-avery"]',"10");
 await click('form[data-form="w-attendance"] button[type="submit"]');await hasText("Attendance saved");
 await click('form[data-form="w-session-close"] input[name="confirm"]');
 await click('form[data-form="w-session-close"] button[type="submit"]');await hasText("Attendance finalized");
 await screenshot("14-finalized-attendance");
 await click('button[data-action="w-tab"][data-id="field"]');await click('button[data-action="w-new"]');
 await setValue('form[data-form="w-observation"] select[name="workerId"]',"jordan");
 await setValue('form[data-form="w-observation"] input[name="task"]',"Fictional field coaching");
 await setValue('form[data-form="w-observation"] textarea[name="context"]',"Fictional observed learning experience.");
 await click('form[data-form="w-observation"] button[type="submit"]');await hasText("Field learning recorded");
 await screenshot("15-field-learning");await logout();
 await login("jordan","Welcome, Jordan");await click('button[data-action="nav"][data-id="workforce"]');
 await heading("My Learning Evidence");await click('button[data-action="w-tab"][data-id="credentials"]');await click('button[data-action="w-new"]');
 await setValue('form[data-form="w-credential"] input[name="title"]',"Fictional external first aid");
 await setValue('form[data-form="w-credential"] input[name="issuer"]',"Fictional issuer");
 await setValue('form[data-form="w-credential"] input[name="reference"]',"DEMO-001");
 await click('form[data-form="w-credential"] button[type="submit"]');await hasText("Pending review");await logout();
 await login("admin","Training overview");await click('button[data-action="nav"][data-id="workforce"]');
 await click('button[data-action="w-tab"][data-id="credentials"]');await click('button[data-action="w-credential-open"]');
 await setValue('form[data-form="w-credential-review"] textarea[name="note"]',"Fictional issuer evidence checked.");
 await click('form[data-form="w-credential-review"] input[name="confirm"]');
 await click('form[data-form="w-credential-review"] button[type="submit"]');await hasText("Credential review saved");
 await hasText("Accepted · no expiry supplied");await screenshot("16-reviewed-credential");
 await click('button[data-action="w-tab"][data-id="readiness"]');await click('button[data-action="w-filter"][data-id="all"]');
 await hasText("Mobile equipment awareness");await screenshot("17-workforce-readiness");
 // Requirement readiness with scoped preview and onboarding automation.
 await click('button[data-action="nav"][data-id="settings"]');await heading("Settings");
 await click('details:has(form[data-form="rule-new"]) > summary');
 await setValue('form[data-form="rule-new"] input[name="name"]',"Fictional contractor orientation");
 await setValue('form[data-form="rule-new"] input[name="department"]',"Maintenance");
 await setValue('form[data-form="rule-new"] select[name="workerKind"]',"contractor");
 await click('form[data-form="rule-new"] input[name="required"]');
 await click('form[data-form="rule-new"] input[name="autoAssign"]');
 await click('form[data-form="rule-new"] button[type="submit"]');await hasText("Requirement created");
 await js("const row=[...document.querySelectorAll('tr')].find(x=>x.textContent.includes('Fictional contractor orientation'));row.querySelector('[data-action=rule-preview]').click();");
 await hasText("No eligible workers at this site");await screenshot("19-rule-preview");
 await click('button[data-action="nav"][data-id="people"]');
 await click('button[data-action="profile-edit"][data-id="avery"]');
 await setValue('form[data-form="worker-profile"] input[name="department"]',"Maintenance");
 await click('form[data-form="worker-profile"] input[name="confirm"]');await click('form[data-form="worker-profile"] button[type="submit"]');
 await hasText("1 automatically assigned");
 await click('button[data-action="nav"][data-id="settings"]');await heading("Settings");await hasText("Fictional contractor orientation");
 await js("const row=[...document.querySelectorAll('tr')].find(x=>x.textContent.includes('Fictional contractor orientation'));row.querySelector('[data-action=rule-preview]').click();");
 await hasText("Existing open cycle");await screenshot("20-rule-scoped-preview");
 await click('button[data-action="rule-cancel"]');
 await js("const row=[...document.querySelectorAll('tr')].find(x=>x.textContent.includes('Mobile equipment awareness'));row.querySelector('[data-action=rule-preview]').click();");
 await hasText("Current record");
 // Continuous learning: publish optional practice, try it as the learner, keep it private.
 await click('button[data-action="nav"][data-id="learning"]');await heading("Learning Hub");
 await setValue('form[data-form="c-new"] select[name="kind"]',"practice");
 await click('form[data-form="c-new"] button[type="submit"]');await hasText("Create practice");
 await setValue('form[data-form="c-draft"] input[name="title"]',"Fictional learning practice");
 await setValue('form[data-form="c-draft"] input[name="topic"]',"General awareness");
 await setValue('form[data-form="c-draft"] textarea[name="summary"]',"Optional practice.");
 await setValue('form[data-form="c-draft"] textarea[name="content"]',"Read the fictional example.");
 await setValue('form[data-form="c-draft"] input[name="sourceLabel"]',"Original demo example");
 await setValue('form[data-form="c-draft"] textarea[name="prompt"]',"Choose the second example.");
 await setValue('form[data-form="c-draft"] textarea[name="choices"]',"First example\nSecond example");
 await setValue('form[data-form="c-draft"] input[name="correct"]',"2");
 await setValue('form[data-form="c-draft"] textarea[name="explanation"]',"The second example is correct.");
 await click('form[data-form="c-draft"] button[type="submit"]');await heading("Fictional learning practice");
 await click('form[data-form="c-publish"] input[name="confirm"]');
 await click('form[data-form="c-publish"] button[type="submit"]');await hasText("Published");
 await screenshot("21-learning-hub-author");await logout();await login("jordan","Welcome, Jordan");
 await click('button[data-action="nav"][data-id="learning"]');await heading("Learning Hub");
 await click('button[data-action="c-open"]');await heading("Fictional learning practice");
 await click('form[data-form="c-practice"] input[value="0"]');
 await click('form[data-form="c-practice"] button[type="submit"]');await hasText("Review this explanation");
 await click('button[data-action="c-save"]');await hasText("Remove from saved");
 await screenshot("22-learning-hub-practice");
 await click('button[data-action="c-back"]');await click('button[data-action="c-filter"][data-id="saved"]');await hasText("Fictional learning practice");
 // Objective evidence, optional rehearsal, print and contextual feedback.
 await click('button[data-action="nav"][data-id="pathway"]');await heading("Learning pathway");
 await js("const c=[...document.querySelectorAll('.card')].find(x=>x.querySelector('h2')?.textContent.includes('foundation exercise'));if(!c)throw Error('Foundation exercise missing');c.querySelector('[data-action=open]').click();");
 await present('.objective-panel');await click('.objective-panel > summary');
 await click('button[data-action="d-review"][data-id="visibility"]');await hasText("Practice review");
 await click('form[data-form="d-review"] input[value="1"]');await click('form[data-form="d-review"] button[type="submit"]');await hasText("Next suggested review:");
 await screenshot("23-objective-review");await click('button[data-action="d-review-close"]');
 await click('button[data-action="d-print"]');await hasText("Fictional instructional handout");await screenshot("24-printable-lesson");
 await click('button[data-action="d-print-back"]');await click('button[data-action="d-feedback-lesson"]');
 await setValue('form[data-form="d-feedback"] textarea[name="message"]',"Fictional feedback about this learning exercise.");
 await click('form[data-form="d-feedback"] button[type="submit"]');await hasText("Feedback submitted");
 await click('button[data-action="d-feedback-return"]');await present('.objective-panel');
 await logout();await login("admin","Training overview");
 await click('button[data-action="nav"][data-id="people"]');await click('button[data-action="d-insights"]');await heading("Instruction insights");await hasText("Question analysis");await screenshot("25-instruction-insights");
 await click('button[data-action="nav"][data-id="workforce"]');await click('button[data-action="w-tab"][data-id="coaching"]');
 await click('details:has(form[data-form="d-coach-new"]) > summary');
 await setValue('form[data-form="d-coach-new"] select[name="workerId"]',"jordan");
 await setValue('form[data-form="d-coach-new"] select[name="mentorId"]',"avery");
 await setValue('form[data-form="d-coach-new"] textarea[name="goal"]',"Fictional mentor follow-up.");
 await click('form[data-form="d-coach-new"] button[type="submit"]');await hasText("Coaching plan created");await screenshot("26-coaching-plan");
 await click('button[data-action="w-tab"][data-id="feedback"]');await hasText("Fictional feedback about this learning exercise.");
 await setValue('form[data-form="d-feedback-reply"] textarea[name="reply"]',"Fictional instructor response.");
 await click('form[data-form="d-feedback-reply"] button[type="submit"]');await hasText("Feedback resolved");await screenshot("27-feedback-resolved");
 await command("/window/rect",{width:420,height:850});
 await click('button[data-action="nav"][data-id="settings"]');await hasText("Advanced configuration is intended for a larger screen.");
 await screenshot("05-mobile-settings");
 const metrics=await js("return {viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,overflow:Array.from(document.querySelectorAll('#app *')).filter(e=>e.getBoundingClientRect().right>innerWidth+2&&!e.closest('.nav,.table-wrap')).slice(0,8).map(e=>({tag:e.tagName,cls:e.className,right:e.getBoundingClientRect().right}))}");
 assert.ok(metrics.scrollWidth<=metrics.viewport+2,"Horizontal page overflow: "+JSON.stringify(metrics));
 await logout();await login("supervisor","Crew overview");await click('button[data-action="nav"][data-id="records"]');await hasText("Training register");await screenshot("06-mobile-supervisor");await click('button[data-action="nav"][data-id="workforce"]');await click('button[data-action="w-tab"][data-id="readiness"]');await click('button[data-action="w-filter"][data-id="all"]');await screenshot("18-mobile-readiness");const readyMobile=await js("return {viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth}");assert.ok(readyMobile.scrollWidth<=readyMobile.viewport+2,"Mobile readiness overflow: "+JSON.stringify(readyMobile));await logout();await login("jordan","Welcome, Jordan");await click('button[data-action="nav"][data-id="courses"]');await heading("Course Library");await screenshot("11-mobile-course-library");const mobile=await js("return {viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth}");assert.ok(mobile.scrollWidth<=mobile.viewport+2,"Mobile catalog overflow");
 console.log("Browser smoke passed: original workflows, native course authoring, shared-device check-in, attendance, field coaching, external credential review, and mobile readiness/settings, scoped requirement preview and automatic profile-based assignment, continuous-learning draft/publish/practice/save, objective review, print, feedback and coaching.");
}catch(e){if(session){try{console.error("Browser failure page:",String(await js("return document.body.innerText")).slice(0,2000));await screenshot("failure");}catch{}}throw e;}finally{if(session)try{await command("",undefined,"DELETE");}catch{}driver.kill();await app.close();}
