import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createApp} from "../server.mjs";
async function client(url,user){
 let cookie,csrf;
 const raw=(path,body,extra={})=>fetch(url+"/api/"+path,{headers:{...(cookie?{Cookie:cookie}:{}),...(body!==undefined?{"Content-Type":"application/json",Origin:url,"X-CSRF-Token":csrf??""}:{}),...extra},method:body===undefined?"GET":"POST",body:body===undefined?undefined:JSON.stringify(body)});
 const req=async(path,body,want=200)=>{const r=await raw(path,body),data=await r.json();assert.equal(r.status,want,path+": "+JSON.stringify(data).slice(0,500));if(r.headers.get("set-cookie"))cookie=r.headers.get("set-cookie").split(";")[0];if(data.csrf)csrf=data.csrf;return data;};
 await req("login",{username:user,password:"SkyFireDemo-Only!"});return {req,raw};
}
const base={kind:"announcement",title:"Fictional learning notice",summary:"An optional crew resource.",content:"Fictional learning material.",topic:"Safety",sourceLabel:"Original fictional example",audienceJob:"All jobs",audienceDepartment:"",audienceKind:"all",ackRequired:true};
test("private drafts, audience-scoped publication, acknowledgement and archived evidence without training credit",async()=>{
 const app=createApp();try{
 const url=await app.listen(),{req:admin}=await client(url,"admin"),{req:ins}=await client(url,"instructor"),{req:jordan}=await client(url,"jordan"),{req:avery}=await client(url,"avery"),{req:supervisor}=await client(url,"supervisor"),{req:other}=await client(url,"other"),{req:granite}=await client(url,"granite");
 const initial=await jordan("state");
 await admin("people/avery/profile",{job:"Maintenance technician",department:"Maintenance",kind:"contractor",confirm:true});
 await supervisor("learning",base,403);await jordan("learning",base,403);
 const d=await ins("learning",{...base,audienceDepartment:"Maintenance",audienceKind:"contractor"},201),p="learning/"+d.id;
 await jordan(p,undefined,404);await avery(p,undefined,404);await other(p,undefined,404);await granite(p,undefined,404);
 await ins(p+"/publish",{expectedRevision:d.revision,confirm:true},403);
 await admin(p+"/publish",{expectedRevision:999,confirm:true},409);await admin(p+"/publish",{expectedRevision:d.revision,confirm:false},400);
 const pub=await admin(p+"/publish",{expectedRevision:d.revision,confirm:true});
 await jordan(p,undefined,404);assert.equal((await avery(p)).title,d.title);
 await avery(p+"/ack",{confirm:false},400);const ack=await avery(p+"/ack",{confirm:true});assert.ok(ack.acknowledgedAt);
 assert.equal((await avery(p+"/ack",{confirm:true})).acknowledgedAt,ack.acknowledgedAt);
 assert.equal((await admin(p)).acknowledgements.length,1);assert.equal((await admin(p)).acknowledgements[0].at,ack.acknowledgedAt);
 await admin(p+"/draft",{...base,expectedRevision:pub.revision},409);
 await admin(p+"/archive",{expectedRevision:pub.revision,reason:"Notice no longer current"});
 await avery(p,undefined,404);assert.equal((await admin(p)).status,"archived");
 assert.equal((await jordan("state")).assignments.length,initial.assignments.length);
 assert.equal(app.db.prepare("SELECT count(*) n FROM training_records").get().n,0);
 assert.equal(app.db.prepare("SELECT count(*) n FROM audit WHERE entity_id=? AND event='announcement_acknowledged'").get(d.id).n,1);
 }finally{await app.close();}
});
test("private practice, optional saves, safe reusable links and authenticated media ranges",async()=>{
 const app=createApp();try{
 const url=await app.listen(),{req:admin}=await client(url,"admin"),{req:ins}=await client(url,"instructor"),{req:jordan,raw}=await client(url,"jordan"),{req:other,raw:otherRaw}=await client(url,"other");
 const create=async body=>{const d=await admin("learning",{...base,ackRequired:false,...body},201);return admin("learning/"+d.id+"/publish",{expectedRevision:d.revision,confirm:true});};
 const quiz=await create({kind:"practice",question:{prompt:"Which example is consistent with the fictional policy?",options:["Option one","Option two"],correct:1,explanation:"The second option follows the fictional example."}}),p="learning/"+quiz.id;
 assert.equal((await jordan(p)).question.correct,undefined);
 const wrong=await jordan(p+"/practice",{choice:0});assert.equal(wrong.correct,false);assert.ok(wrong.nextReview);
 const right=await jordan(p+"/practice",{choice:1});assert.equal(right.correct,true);assert.ok(right.nextReview>wrong.nextReview);
 await jordan(p+"/save",{saved:true});assert.equal((await jordan(p)).engagement.saved,true);
 await jordan(p+"/review",{});assert.ok((await jordan(p)).engagement.reviewedAt);
 assert.equal((await admin(p)).engagement,null);assert.equal((await ins(p)).engagement,null);
 await create({kind:"reference",sourceUrl:"https://www.msha.gov/"});
 await create({kind:"reference",sourceUrl:"https://www.cdc.gov/",audienceDepartment:"Maintenance"});
 assert.equal((await admin("learning/references")).length,1);await jordan("learning/references",undefined,403);
 await admin("learning",{...base,kind:"reference",ackRequired:false,sourceUrl:"javascript:alert(1)"},400);
 const d=await admin("learning",{...base,kind:"video",ackRequired:false},201),v="learning/"+d.id;
 await admin(v+"/publish",{expectedRevision:d.revision,confirm:true},400);
 const bytes=readFileSync(new URL("../../learning-lab/assets/visibility-demo.mp4",import.meta.url));
 const media={expectedRevision:d.revision,filename:"visibility-demo.mp4",base64:bytes.toString("base64"),captions:"WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nIllustrative fictional mine visibility example."};
 await admin(v+"/media",{...media,captions:""},400);await admin(v+"/media",{...media,base64:Buffer.alloc(12).toString("base64")},400);
 const m=await admin(v+"/media",media);assert.equal(m.media.size,bytes.length);
 assert.equal((await raw(v+"/media")).status,404);
 const pub=await admin(v+"/publish",{expectedRevision:m.revision,confirm:true});
 assert.equal((await fetch(url+"/api/"+v+"/media")).status,401);assert.equal((await otherRaw(v+"/media")).status,404);
 const range=await raw(v+"/media",undefined,{Range:"bytes=0-15"});assert.equal(range.status,206);assert.equal(range.headers.get("cache-control"),"no-store");assert.deepEqual(Buffer.from(await range.arrayBuffer()),bytes.subarray(0,16));
 assert.equal((await raw(v+"/media",undefined,{Range:"bytes=99999999-"})).status,416);
 assert.match(await (await raw(v+"/captions")).text(),/^WEBVTT/);
 await admin(v+"/archive",{expectedRevision:pub.revision,reason:"Replaced"});assert.equal((await raw(v+"/media")).status,404);
 assert.equal(app.db.prepare("SELECT count(*) n FROM training_records").get().n,0);
 }finally{await app.close();}
});
