// Temporary fictional-only acceptance gateway; do not use with personnel data.
// Keep the reviewed dev.6 app bound to loopback; the gateway is the only public listener.
import { createServer, request } from "node:http";
import { createHash, timingSafeEqual } from "node:crypto";
import { statSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createApp } from "./server.mjs";

const digest = s => createHash("sha256").update(s).digest();
const security = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
  "Strict-Transport-Security": "max-age=86400"
};
function reply(res, code, body, extra = {}) {
  res.writeHead(code, {...security, "Content-Type": "text/plain; charset=utf-8", ...extra});
  res.end(body);
}
export function stagingConfig(env = process.env) {
  if (env.SKYFIRE_TEST_MODE !== "fictional-only") throw Error("Fictional-only test mode must be explicitly enabled.");
  const origin = new URL(env.SKYFIRE_TEST_ORIGIN || "invalid:");
  if (origin.protocol !== "https:" || origin.href !== origin.origin + "/" || origin.username || origin.password)
    throw Error("Set SKYFIRE_TEST_ORIGIN to the exact hosted HTTPS origin.");
  const password = env.SKYFIRE_TEST_GATE_PASSWORD || "";
  // Use a random 32-byte base64url secret kept by the hosting provider, never committed.
  if (!/^[a-zA-Z0-9_-]{32,128}$/.test(password)) throw Error("A strong staging access secret is required.");
  const dbPath = env.SKYFIRE_TEST_DB || "/data/education-acceptance.sqlite";
  if (!isAbsolute(dbPath) || !statSync(dirname(dbPath), {throwIfNoEntry:false})?.isDirectory()) throw Error("Mount the dedicated persistent data directory before startup.");
  if (env.RAILWAY_ENVIRONMENT_ID && env.RAILWAY_VOLUME_MOUNT_PATH !== dirname(dbPath)) throw Error("Railway volume mount must match the database directory.");
  const port = Number(env.PORT || 8080);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error("Invalid gateway port.");
  return {origin:origin.origin, password, dbPath, port};
}
export async function createStaging({origin,password,dbPath,port=0,bind="127.0.0.1"}) {
  const site = new URL(origin);
  if (site.protocol !== "https:" || site.origin !== origin || !/^[a-zA-Z0-9_-]{32,128}$/.test(password))
    throw Error("Invalid staging gateway configuration.");
  const expected = digest("Basic " + Buffer.from("skyfire:"+password).toString("base64"));
  const app = createApp({dbPath});
  const backend = new URL(await app.listen(0));
  const gateway = createServer({requestTimeout:120000,headersTimeout:15000,maxHeaderSize:16384}, (req,res) => {
    // The hosting service must terminate HTTPS and forward the original Host.
    if (req.headers.host !== site.host || req.headers["x-forwarded-proto"] !== "https")
      return reply(res,403,"Use the configured HTTPS testing address.");
    const supplied = String(req.headers.authorization||"");
    if (!timingSafeEqual(digest(supplied),expected))
      return reply(res,401,"Private fictional-data acceptance test. Enter your separate test access credentials.",{"WWW-Authenticate":'Basic realm="SkyFire Education acceptance", charset="UTF-8"'});
    if (!["GET","POST"].includes(req.method) || !req.url.startsWith("/") || req.url.startsWith("//"))
      return reply(res,405,"Request not allowed.");
    if (req.method === "POST" && req.headers.origin !== origin)
      return reply(res,403,"Same-origin requests only.");
    const outgoing = {host:backend.host};
    // Never forward the outer access secret or caller-supplied forwarding headers.
    for (const h of ["accept","cookie","content-type","content-length","range","x-csrf-token"])
      if (req.headers[h] !== undefined) outgoing[h]=req.headers[h];
    if (req.method === "POST") outgoing.origin=backend.origin;
    const upstream = request({hostname:backend.hostname,port:backend.port,path:req.url,method:req.method,headers:outgoing}, incoming => {
      const headers = {...incoming.headers,...security};
      // Secure every backend session and logout cookie at the HTTPS boundary.
      if (headers["set-cookie"]) headers["set-cookie"]=headers["set-cookie"].map(c=>/;\s*Secure(?:;|$)/i.test(c)?c:c+"; Secure");
      res.writeHead(incoming.statusCode,headers);
      incoming.pipe(res);
    });
    upstream.on("error",()=>{if (!res.headersSent) reply(res,502,"Test server unavailable.");else res.destroy();});
    req.on("aborted",()=>upstream.destroy());
    res.on("close",()=>{if (!res.writableEnded)upstream.destroy();});
    req.pipe(upstream);
  });
  try { await new Promise((done,fail)=>{gateway.once("error",fail);gateway.listen(port,bind,()=>{gateway.off("error",fail);done();});}); }
  catch(e){await app.close();throw e;}
  return {port:gateway.address().port,async close(){await new Promise((done,fail)=>gateway.close(e=>e?fail(e):done()));await app.close();}};
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const config=stagingConfig();
  const service=await createStaging({...config,bind:"0.0.0.0"});
  console.log("Fictional-only SkyFire Education acceptance gateway listening on port",service.port);
  for(const signal of ["SIGTERM","SIGINT"]) process.once(signal,async()=>{await service.close();process.exit(0);});
}
