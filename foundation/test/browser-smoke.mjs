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
async function setValue(selector,value){assert.equal(await js("const e=document.querySelector(arguments[0]);if(!e)return false;e.value=arguments[1];e.dispatchEvent(new Event('change',{bubbles:true}));return true;",selector,value),true);}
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
 await command("/window/rect",{width:420,height:850});
 await click('button[data-action="nav"][data-id="settings"]');await hasText("Advanced configuration is intended for a larger screen.");
 await screenshot("05-mobile-settings");
 const metrics=await js("return {viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,overflow:Array.from(document.querySelectorAll('#app *')).filter(e=>e.getBoundingClientRect().right>innerWidth+2&&!e.closest('.nav,.table-wrap')).slice(0,8).map(e=>({tag:e.tagName,cls:e.className,right:e.getBoundingClientRect().right}))}");
 assert.ok(metrics.scrollWidth<=metrics.viewport+2,"Horizontal page overflow: "+JSON.stringify(metrics));
 await logout();await login("supervisor","Crew overview");await click('button[data-action="nav"][data-id="records"]');await hasText("Training register");await screenshot("06-mobile-supervisor");await logout();await login("jordan","Welcome, Jordan");await click('button[data-action="nav"][data-id="courses"]');await heading("Course Library");await screenshot("11-mobile-course-library");const mobile=await js("return {viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth}");assert.ok(mobile.scrollWidth<=mobile.viewport+2,"Mobile catalog overflow");
 console.log("Browser smoke passed: admin, learner, instructor, approval, record return, simulated integration and mobile supervisor/settings.");
}finally{if(session)try{await command("",undefined,"DELETE");}catch{}driver.kill();await app.close();}
