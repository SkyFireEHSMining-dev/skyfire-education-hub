import {createHash} from "node:crypto";
import {uid,now,scope,fail,text,tx,audit} from "./db.mjs";
import {today} from "./training.mjs";
const schema="skyfire.education.personal-portfolio.demo.v1";
const frame=(x,label,max=200)=>text(x,label,max);
const date=(x,label,nullable=false)=>{if(nullable&&(x===null||x===undefined||x===""))return null;if(typeof x!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(x)||!Number.isFinite(Date.parse(x))||new Date(x).toISOString().slice(0,10)!==x)fail(400,"Invalid "+label+".");return x;};
const originalId=x=>frame(x,"Original evidence ID",160);
const hash=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const norm=x=>x.normalize("NFKC").trim().toLowerCase().replace(/\s+/g," ");
function parse(a,p){
 if(a.role!=="learner")fail(403,"Import from your own learner account.");
 if(!p||p.schema!==schema||p.fictional!==true||typeof p.person?.name!=="string"||!Array.isArray(p.records)||!Array.isArray(p.externalCredentials)||p.records.length+p.externalCredentials.length>100)fail(400,"Choose a fictional SkyFire personal portfolio (up to 100 entries).");
 if(norm(p.person.name)!==norm(a.name))fail(400,"The portfolio name differs from this account. Use individual credential intake for staff identity review.");
 const issuer=typeof p.issuer?.name==="string"?frame(p.issuer.name,"Source organization",200):"Previous SkyFire organization (unverified)";
 const sourcePersonId=frame(p.person.id,"Source learner ID",160);
 const claims=[];
 for(const r of p.records){
  if(!r||typeof r!=="object")fail(400,"Invalid record entry.");
  const title=frame(r.courseTitle,"Course title",160),id=originalId(r.recordId),issued=date(String(r.issuedAt??"").slice(0,10),"issue date"),expires=date(r.validUntil,"expiry date");
  if(issued>today()||expires<issued)fail(400,"Invalid record dates.");
  if(!["Current","Expired","Revoked"].includes(r.status)||!Number.isInteger(r.courseVersion)||r.courseVersion<1||!Number.isInteger(r.revision)||r.revision<1)fail(400,"Invalid original record status or version.");
  const revoked=r.status==="Revoked"||!!r.revokedAt;
  claims.push({type:"record",id,title,issuer,issued,expires,status:revoked?"Revoked":expires<today()?"Expired":"Current",sourcePersonId,courseId:frame(r.courseId,"Original course ID",160),courseVersion:r.courseVersion,revision:r.revision,revokedAt:revoked?String(r.revokedAt??"").slice(0,40):null});
 }
 for(const r of p.externalCredentials){
  if(!r||typeof r!=="object")fail(400,"Invalid credential entry.");
  const title=frame(r.title,"Credential title",160),id=originalId(r.credentialId),issued=date(r.issuedOn,"issue date"),expires=date(r.expiresOn,"expiry date",true),issuer=frame(r.issuer,"Credential issuer",200);
  if(issued>today()||expires&&expires<issued||!["accepted","revoked"].includes(r.status)||!Number.isInteger(r.revision)||r.revision<1)fail(400,"Invalid external credential details.");
  // Preserve original claim IDs on re-export, rather than treating the reviewed copy as a new achievement.
  if(r.portableOrigin){
   const o=r.portableOrigin;if(!o||!["record","external"].includes(o.type)||typeof o.id!=="string"||typeof o.sourcePersonId!=="string")fail(400,"Invalid portable origin.");
   // Local review status can be more restrictive than the original; never import revoked copies.
   const originalIssuer=frame(o.issuer,"Original issuer",200),originalTitle=frame(o.title,"Original title",160);
   if(o.type==="record"&&(!Number.isInteger(o.courseVersion)||o.courseVersion<1||!Number.isInteger(o.revision)||o.revision<1))fail(400,"Invalid original course version or revision.");
   if(norm(originalTitle)!==norm(title)||norm(originalIssuer)!==norm(issuer))fail(400,"Origin metadata conflicts with exported credential.");
   claims.push({type:o.type,id:originalId(o.id),title,issuer,issued,expires,status:r.status==="revoked"||o.status==="Revoked"?"Revoked":expires&&expires<today()?"Expired":"Current",sourcePersonId:frame(o.sourcePersonId,"Original learner ID",160),...(o.type==="record"?{courseId:frame(o.courseId,"Original course ID",160),courseVersion:o.courseVersion,revision:o.revision}:{revision:r.revision})});
  }else claims.push({type:"external",id,title,issuer,issued,expires,status:r.status==="revoked"?"Revoked":expires&&expires<today()?"Expired":"Current",sourcePersonId,revision:r.revision});
 }
 if(!claims.length)fail(400,"The portfolio does not contain exportable records.");
 const seen=new Set();return claims.map(c=>{const key=hash([c.type,c.id,c.sourcePersonId]);if(seen.has(key))fail(400,"Duplicate original evidence in the file.");seen.add(key);return {...c,key};});
}
export function portableImport(db,a,input,commit=false){
 const rows=parse(a,input.portfolio).map(c=>({...c,disposition:c.status==="Revoked"?"Revoked — not imported":db.prepare("SELECT credential_id FROM portable_claims WHERE worker_id=? AND origin_key=?").get(a.id,c.key)?"Already imported":"Submit for review"}));
 const token=hash(rows);
 if(!commit)return {token,rows,notice:"Identity and issuer claims are unverified. Nothing will satisfy a training requirement or become a local record automatically."};
 if(input.confirm!==true||input.token!==token)fail(409,"Confirm the current import preview.");
 const eligible=rows.filter(c=>c.disposition==="Submit for review");
 tx(db,()=>{for(const c of eligible){const id=uid(),{key,disposition,...payload}=c;
  db.prepare("INSERT INTO external_credentials(id,org_id,site_id,worker_id,title,issuer,issued_on,expires_on,reference,submitted_by,submitted_at,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,'submitted')").run(id,...scope(a),a.id,c.title,c.issuer,c.issued,c.expires,"Unverified portable claim: "+c.id,a.id,now());
  db.prepare("INSERT INTO portable_claims VALUES(?,?,?,?,?)").run(id,a.id,key,JSON.stringify(payload),now());audit(db,a,id,"external_credential_submitted",{workerId:a.id,source:"portable_claim",verified:false,requirementCredit:false});
 }});
 return {created:eligible.length,skipped:rows.length-eligible.length};
}
