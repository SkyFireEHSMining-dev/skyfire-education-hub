import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {request} from "node:http";
import {createStaging,stagingConfig} from "../staging.mjs";

test("staging gateway rejects unauthenticated routes, bad origins and insecure requests; persists real dev.6 assignments on restart",async()=>{
  const dir=mkdtempSync(join(tmpdir(),"skyfire-staging-")),dbPath=join(dir,"test.sqlite");
  const origin="https://skyfire-acceptance.example",password="fictional_test_gate_SECRET_NOT_FOR_USE_0123456789";
  const config={origin,password,dbPath};
  const auth="Basic "+Buffer.from("skyfire:"+password).toString("base64");
  let instance;
  try{
    assert.throws(()=>stagingConfig({}),/Fictional-only/);
    assert.throws(()=>stagingConfig({SKYFIRE_TEST_MODE:"fictional-only",SKYFIRE_TEST_ORIGIN:origin,SKYFIRE_TEST_GATE_PASSWORD:"short"}),/strong/);
    instance=await createStaging(config);
    const call=(path,options={},headers={})=>new Promise((done,fail)=>{
      const req=request({hostname:"127.0.0.1",port:instance.port,path,method:options.method||"GET",headers:{host:new URL(origin).host,"x-forwarded-proto":"https",...headers}},res=>{
        const chunks=[];res.on("data",c=>chunks.push(c));res.on("end",()=>done(new Response(Buffer.concat(chunks),{status:res.statusCode,headers:res.headers})));res.on("error",fail);
      });req.on("error",fail);req.end(options.body);
    });
    const unauth=await call("/");assert.equal(unauth.status,401);assert.match(unauth.headers.get("www-authenticate"),/Basic/);
    assert.equal((await call("/api/state")).status,401);
    assert.equal((await call("/",{}, {authorization:auth,"x-forwarded-proto":"http"})).status,403);
    assert.equal((await call("/",{}, {authorization:auth,host:"evil.example"})).status,403);
    const root=await call("/",{}, {authorization:auth});assert.equal(root.status,200);assert.match(await root.text(),/SkyFire Education/);
    const login=async(role)=>call("/api/login",{method:"POST",body:JSON.stringify({username:role,password:"SkyFireDemo-Only!"})},{authorization:auth,origin,"content-type":"application/json"});
    assert.equal((await call("/api/login",{method:"POST",body:"{}"},{authorization:auth,origin:"https://evil.example","content-type":"application/json"})).status,403);
    const response=await login("admin");assert.equal(response.status,200);
    const cookie=response.headers.get("set-cookie");assert.match(cookie,/; Secure/);
    const state=await response.json(), h={authorization:auth,origin,cookie:cookie.split(";")[0],"x-csrf-token":state.csrf,"content-type":"application/json"};
    const assigned=await call("/api/assign",{method:"POST",body:JSON.stringify({workerId:"jordan",requirementId:"req-haulage"})},h);assert.equal(assigned.status,200);const assignment=await assigned.json();assert.ok(assignment.id);
    await instance.close();instance=await createStaging(config);
    const learner=await login("jordan");assert.equal(learner.status,200);
    const learnerState=await learner.json();assert.ok(learnerState.assignments.some(a=>a.id===assignment.id));
    const out=await call("/api/logout",{method:"POST",body:"{}"},{authorization:auth,origin,cookie:learner.headers.get("set-cookie").split(";")[0],"x-csrf-token":learnerState.csrf,"content-type":"application/json"});assert.equal(out.status,200);assert.match(out.headers.get("set-cookie"),/; Secure/);
  }finally{if(instance)await instance.close();rmSync(dir,{recursive:true,force:true});}
});
