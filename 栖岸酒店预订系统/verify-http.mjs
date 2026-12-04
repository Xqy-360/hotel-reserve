import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,copyFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {today} from './core.mjs';
const temp=await mkdtemp(join(tmpdir(),'hotel-test-'));
let child;
try {
 for(const file of ['server.mjs','core.mjs','index.html','style.css','app.mjs'])await copyFile(new URL(file,import.meta.url),join(temp,file));
 child=spawn(process.execPath,[join(temp,'server.mjs')],{env:{...process.env,HOTEL_PORT:'18087'},stdio:['ignore','pipe','inherit']});
 await once(child.stdout,'data',{signal:AbortSignal.timeout(5000)});
 const base='http://127.0.0.1:18087';
 async function post(action,p,cookie){
  return fetch(base+'/api/action',{method:'POST',headers:{'Content-Type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify({action,p}),signal:AbortSignal.timeout(5000)});
 }
 const login=async(id,password)=>{
  const response=await post('login',{id,password});
  assert.equal(response.status,200);
  return response.headers.get('set-cookie').split(';')[0];
 };
 assert.match(await (await fetch(base)).text(),/app.mjs/);
 const admin=await login('admin','Admin123!'), guest=await login('guest','Guest123!');
 const events=await fetch(base+'/api/events',{headers:{cookie:admin},signal:AbortSignal.timeout(6000)});
 const reader=events.body.getReader();
 await reader.read();
 const date=today(), to=new Date(Date.parse(date)+86400000).toISOString().slice(0,10);
 assert.equal((await post('book',{room:'1',from:date,to},guest)).status,200);
 assert.match(new TextDecoder().decode((await reader.read()).value),/新预订/);
 await reader.cancel();
 const model=JSON.parse(await readFile(join(temp,'hotel-data.json'),'utf8'));
 assert.equal(model.orders.length,1);
 assert.equal((await fetch(base+'/hotel-data.json')).status,404);
 console.log('PASS: local HTTP, session cookies, authenticated SSE and persistence');
} finally {
 if(child&&child.exitCode===null){child.kill();await once(child,'exit')}
 await rm(temp,{recursive:true,force:true});
}
