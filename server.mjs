import http from 'node:http';
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {run,seed,addDemoRooms} from './core.mjs';
const path=new URL('./hotel-data.json',import.meta.url);
const db=fs.existsSync(path)?addDemoRooms(JSON.parse(fs.readFileSync(path,'utf8'))):seed();
const sessions=new Map(), clients=new Map();
const uid=req=>sessions.get(/(?:^|; )hotel=([^;]+)/.exec(req.headers.cookie||'')?.[1]);
const files={'/':['index.html','text/html'],'/app.mjs':['app.mjs','text/javascript'],'/core.mjs':['core.mjs','text/javascript'],'/style.css':['style.css','text/css']};
http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  if(req.method==='GET'&&files[url.pathname]){
   const [file,mime]=files[url.pathname];
   res.writeHead(200,{'Content-Type':mime+'; charset=utf-8'}).end(fs.readFileSync(new URL(file,import.meta.url)));
   return;
  }
  if(url.pathname==='/api/events'&&req.method==='GET'){
   res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache'}).write(': connected\n\n');
   clients.set(res,uid(req));
   const ping=setInterval(()=>res.write(': heartbeat\n\n'),15000);
   res.on('close',()=>{clearInterval(ping);clients.delete(res)});
   return;
  }
  if(url.pathname!=='/api/action'||req.method!=='POST'){res.writeHead(404).end();return}
  if(!/^application\/json\b/.test(req.headers['content-type']||''))throw Error('请求格式错误');
  let body='';
  for await(const part of req){body+=part;if(body.length>1500000)throw Error('文件过大')}
  const {action,p}=JSON.parse(body);
  const current=uid(req);
  let result={};
  if(action==='logout'){
   const key=/(?:^|; )hotel=([^;]+)/.exec(req.headers.cookie||'')?.[1];
   sessions.delete(key);
   res.setHeader('Set-Cookie','hotel=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict');
   for(const [client,user] of clients)if(user===current)client.end();
  }else{
   const next=structuredClone(db);
   result=run(next,action,p,current);
   if(!['state','login','recommend'].includes(action)){
    const tmp=new URL('./hotel-data.tmp',import.meta.url);
    fs.writeFileSync(tmp,JSON.stringify(next,null,2));
    fs.renameSync(tmp,path);
    Object.assign(db,next);
    for(const [client,user] of clients)client.write('data: '+JSON.stringify({notice:user==='admin'?result.notice:undefined})+'\n\n');
   }
   if(result.uid){
    const key=randomUUID();sessions.set(key,result.uid);
    res.setHeader('Set-Cookie','hotel='+key+'; Path=/; HttpOnly; SameSite=Strict');
   }
  }
  res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(result));
 }catch(e){res.writeHead(400,{'Content-Type':'application/json'}).end(JSON.stringify({error:e.message}))}
}).listen(Number(process.env.HOTEL_PORT||8080),'127.0.0.1',()=>console.log('http://127.0.0.1:'+ (process.env.HOTEL_PORT||8080)));
