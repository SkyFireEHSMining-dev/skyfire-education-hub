// For a dedicated mounted test volume only. Never point at an existing database.
import {chownSync,chmodSync,lstatSync} from "node:fs";
import {spawn} from "node:child_process";
import {stagingConfig} from "./staging.mjs";
const config=stagingConfig();
if(config.dbPath!=="/data/education-acceptance.sqlite") throw Error("The container requires its dedicated /data/education-acceptance.sqlite path.");
if(process.getuid?.()===0){
  if(!lstatSync("/data").isDirectory()||lstatSync("/data").isSymbolicLink())throw Error("Invalid staging mount.");
  chownSync("/data",1000,1000);chmodSync("/data",0o700);
  process.setgroups([]);process.setgid(1000);process.setuid(1000);
}
const child=spawn(process.execPath,["foundation/staging.mjs"],{stdio:"inherit"});
for(const signal of ["SIGTERM","SIGINT"])process.on(signal,()=>child.kill(signal));
child.on("error",()=>process.exit(1));child.on("exit",(code,signal)=>process.exit(code??(signal?1:0)));
