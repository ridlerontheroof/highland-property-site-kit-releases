process.env.NODE_ENV="test"; process.env.PROPERTY_NAME="Integration Property"; process.env.PROPERTY_TIMEZONE="America/Denver"; process.env.GMAIL_SMTP_USER="sender@example.invalid"; process.env.LEASING_INBOX_EMAIL="leasing@example.invalid"; process.env.SEED_ALERT_EMAIL="ops@example.invalid"; process.env.APPFOLIO_DATABASE="fixture"; process.env.APPFOLIO_PROPERTY_NAME="Integration Property"; process.env.APPFOLIO_LEAD_SOURCE_DEFAULT="Website (IntegrationProperty)"; process.env.SITE_URL="https://example.invalid"; process.env.INDEXNOW_KEY="fixture";
import { newDb } from "pg-mem";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"; import { resolve } from "node:path"; import { tmpdir } from "node:os";
const selectedTemp=await mkdtemp(resolve(tmpdir(),"selected-lead-runtime-"));const selectedConfig=JSON.parse(await readFile(resolve("config/example-property-config.json"),"utf8")),selectedContent=JSON.parse(await readFile(resolve("config/release-content-manifest.json"),"utf8")),selectedEnv=JSON.parse(await readFile(resolve("config/release-environment-manifest.json"),"utf8"));selectedConfig.property.name="Integration Property";selectedConfig.property.slug="integration-property";selectedConfig.appfolio.propertyName="Integration Property";selectedConfig.appfolio.leadSourceDefault="Website (IntegrationProperty)";selectedConfig.environmentManifestPath="environment.json";selectedConfig.contentManifestPath="content.json";selectedContent.propertySlug=selectedConfig.property.slug;selectedEnv.propertySlug=selectedConfig.property.slug;const selectedPath=resolve(selectedTemp,"property.json");await Promise.all([writeFile(selectedPath,JSON.stringify(selectedConfig)),writeFile(resolve(selectedTemp,"content.json"),JSON.stringify(selectedContent)),writeFile(resolve(selectedTemp,"environment.json"),JSON.stringify(selectedEnv))]);process.env.PROPERTY_CONFIG_PATH=selectedPath;const selectedModule=await import("../packages/config/src/index.ts");selectedModule.validateKitV2EnvironmentManifest(selectedEnv);const selected=selectedModule.loadSelectedProperty(selectedPath);if(selected.config.property.name!=="Integration Property"||selected.config.appfolio.leadSourceDefault!=="Website (IntegrationProperty)"||selected.content.propertySlug!=="integration-property")throw new Error("selected runtime identity/source assembly failed");
const memory=newDb(); memory.public.none(`CREATE TABLE leads(id serial primary key,type text not null,first_name text not null,last_name text not null,email text not null,phone text not null,message text,preferred_date text,created_at timestamptz not null default now(),notified_at timestamptz); CREATE TABLE email_throttle_counters(key text primary key,count integer not null default 0,expires_at timestamptz not null); CREATE TABLE lead_details(lead_id integer primary key,unit text,source text);`);
const {Pool}=memory.adapters.createPg(), pool=new Pool();
const compatible={async query(query,values){if(query&&typeof query==="object"){const {types,rowMode,...rest}=query;const result=await pool.query(rest,values);if(rowMode==="array")result.rows=result.rows.map(row=>Object.values(row));return result}return pool.query(query,values)}};
const {configureDatabaseForTests}=await import("../packages/db/src/index.ts"); configureDatabaseForTests(compatible);
const sends=[]; const {setMailTransportForTests}=await import("../api-server/src/lib/mailer.ts"); setMailTransportForTests(async(raw,to)=>{sends.push({raw,to})});
let guestCardAttempts=0;const {setGuestCardAttemptForTests}=await import("../api-server/src/routes/leads.ts");setGuestCardAttemptForTests(async()=>{guestCardAttempts++;return true});
const {default:app}=await import("../api-server/src/app.ts"); const server=app.listen(0,"127.0.0.1"); await new Promise(r=>server.once("listening",r));
const lead=(fields={})=>fetch(`http://127.0.0.1:${server.address().port}/api/leads`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({type:"tour",unit:"101",firstName:"Ada",lastName:"Tester",email:"ada@example.invalid",phone:"555-0100",message:"Integration",elapsedMs:5000,...fields})});
const saved=async()=>(await pool.query("select * from leads")).rows.length, settle=()=>new Promise(r=>setTimeout(r,50));
try{
  const response=await lead();
  if(response.status!==201)throw new Error(`accepted lead returned ${response.status}: ${await response.text()}`);
  await settle();
  if(await saved()!==1)throw new Error("accepted lead was not persisted");
  if(sends.length<2||guestCardAttempts!==1)throw new Error("notification/guest-card asynchronous routing was not attempted");

  // An incomplete request must not use up a place in the daily limit.
  if((await lead({phone:""})).status!==400)throw new Error("incomplete lead was accepted");
  // A name that looks like an address must stay one quoted name, with one recipient.
  if((await lead({firstName:"Eve <eve@evil.invalid>,",lastName:"X"})).status!==201)throw new Error("second lead was refused");
  await settle();
  const headers=sends.map(({raw})=>raw.split(/\r?\n\r?\n/)[0]).join("\n");
  if(!headers.includes('"Eve <eve@evil.invalid>, X" <ada@example.invalid>'))throw new Error("a visitor's name was not quoted in the email headers");

  const { count }=(await pool.query("select * from email_throttle_counters")).rows.find(({key})=>key.startsWith("public-intake:prospect:"));
  if(count!==2)throw new Error("the daily intake counter is wrong");
process.stdout.write("accepted-lead integration passed: selected runtime, G5, persistence, notification, guest-card, quoted names, daily count\n");
}finally{await new Promise(r=>server.close(r));await pool.end();await rm(selectedTemp,{recursive:true,force:true})}