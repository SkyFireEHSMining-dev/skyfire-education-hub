// Run while the local demo server is stopped. Not a regulatory retention solution.
import {DatabaseSync} from "node:sqlite";
import {existsSync,mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
const root=fileURLToPath(new URL(".",import.meta.url));
const source=resolve(process.env.SKYFIRE_EDU_DB||resolve(root,"data/education.sqlite"));
const output=resolve(process.argv[2]||resolve(root,"data/backups/"+new Date().toISOString().replace(/[:.]/g,"-")+".sqlite"));
if(!existsSync(source))throw Error("Database not found. Start the local demonstration first.");
if(existsSync(output)||source===output)throw Error("Refusing to overwrite existing database or backup.");
mkdirSync(dirname(output),{recursive:true});
const db=new DatabaseSync(source,{readOnly:true});
try{db.prepare("VACUUM INTO ?").run(output);}finally{db.close();}
const copy=new DatabaseSync(output,{readOnly:true});
try{
 const check=copy.prepare("PRAGMA integrity_check").get().integrity_check;
 if(check!=="ok")throw Error("Backup integrity failed: "+check);
 const count=copy.prepare("SELECT COUNT(*) n FROM training_records").get().n;
 const sha256=createHash("sha256").update(readFileSync(output)).digest("hex");
 writeFileSync(output+".json",JSON.stringify({schema:"skyfire-education-local-backup.v1",createdAt:new Date().toISOString(),integrity:check,sha256,records:count,warning:"Fictional local backup; contains demo account hashes and private training details."},null,2),{flag:"wx"});
 console.log("Verified backup copy:",output,"SHA-256:",sha256,"records:",count);
}finally{copy.close();}
