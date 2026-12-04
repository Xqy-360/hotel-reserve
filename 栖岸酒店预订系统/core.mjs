export const labels={unpaid:'待支付',paid:'待确认',confirmed:'已确认',cancelled:'已取消'};
export const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
function baseInventory(){
 const types=['雅致大床','全景双床','家庭套房'].map((name,i)=>({id:String(i+1),name,image:''}));
 const photos=['1611892440504-42a792e24d32','1590490360182-c33d57733427','1566665797739-1674de7a421a'];
 return {types,rooms:types.map((t,i)=>({id:t.id,name:t.name,number:['301','502','608'][i],type:t.id,price:[329,459,629][i],capacity:[2,2,4][i],image:'https://images.unsplash.com/photo-'+photos[i]+'?auto=format&fit=crop&w=1200&q=85',description:['暖色灯光与柔软大床，适合双人短住。','双床布局与开阔窗景，适合朋友同行。','独立休息区和宽敞起居空间，适合家庭出游。'][i]})),orders:[],users:[{id:'admin',name:'值班经理',role:'admin',password:'Admin123!'},{id:'guest',name:'体验旅客',role:'guest',password:'Guest123!'}]};
}
const additionalRooms=[
 ['1','302','街景',309],['1','305','园景',349],['1','306','高楼层',369],
 ['2','503','城景',429],['2','505','园景',469],['2','506','转角',499],
 ['3','609','城景',599],['3','610','园景',659],['3','612','高楼层',699]
];
export function addDemoRooms(db){
 if(db.demoRoomsAdded)return db;
 const templates=baseInventory().rooms;
 for(const [type,number,view,price] of additionalRooms){
  const category=db.types.find(t=>t.id===type);
  const roomId='demo-'+number;
  if(!category||db.rooms.some(r=>r.number===number||r.id===roomId))continue;
  const room=templates.find(r=>r.type===type);
  db.rooms.push({...room,id:roomId,name:category.name+' · '+view,number,price});
 }
 db.demoRoomsAdded=true;
 return db;
}
export function seed(){return addDemoRooms(baseInventory())}
const fail=m=>{throw Error(m)};
const id=()=>globalThis.crypto.randomUUID();
const str=(v,max=100)=>String(v??'').trim().slice(0,max);
const image=v=>/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v)||/^https:\/\//.test(v)?str(v,1400000):'';
const safe=({password,...u})=>u;
export function run(db,action,p={},uid){
 const u=db.users.find(x=>x.id===uid&&!x.disabled);
 const admin=u?.role==='admin';
 if(action==='state')return {types:db.types,rooms:db.rooms,user:u?safe(u):null,orders:u?db.orders.filter(o=>admin||o.user===u.id):[],users:admin?db.users.map(safe):[]};
 if(action==='login'){
  const user=db.users.find(x=>x.id===str(p.id).toLowerCase()&&x.password===p.password&&!x.disabled);
  if(!user|| (p.admin&&user.role!=='admin'))fail('账号、密码或登录入口有误');
  return {uid:user.id};
 }
 if(action==='register'){
  const username=str(p.id).toLowerCase();
  if(!/^[a-z0-9_]{3,24}$/.test(username)||str(p.password).length<8||str(p.password).length>72||!str(p.name))fail('账号须为 3–24 位字母、数字或下划线，密码须为 8–72 位');
  if(db.users.some(x=>x.id===username))fail('账号已存在');
  db.users.push({id:username,name:str(p.name),password:str(p.password),role:'guest'});
  return {uid:username};
 }
 if(!u)fail('请先登录');
 if(action==='profile'){
  if(!str(p.name))fail('请输入昵称');
  if(p.password&&(p.current!==u.password||str(p.password).length<8||str(p.password).length>72))fail('请核对原密码，新密码须为 8–72 位');
  Object.assign(u,{name:str(p.name),phone:str(p.phone),email:str(p.email),avatar:image(p.avatar)});
  if(p.password)u.password=str(p.password);
  return {};
 }
 if(action==='book'){
  const room=db.rooms.find(x=>x.id===p.room);
  const date=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
  if(!room||admin||!date(p.from)||!date(p.to)||p.from<today()||p.from>=p.to)fail('请核对入住和离店日期');
  const nights=(Date.parse(p.to)-Date.parse(p.from))/86400000;
  if(nights>30)fail('单笔最多预订 30 晚');
  if(db.orders.some(o=>o.room===room.id&&o.status!=='cancelled'&&p.from<o.to&&p.to>o.from))fail('所选日期已有预订');
  const order={id:id(),user:u.id,room:room.id,roomName:room.name,number:room.number,from:p.from,to:p.to,total:room.price*nights,status:'unpaid',created:today()};
  db.orders.unshift(order);
  return {notice:'新预订，'+room.number+' 房，'+nights+' 晚'};
 }
 if(action==='order'){
  const o=db.orders.find(x=>x.id===p.id&&(admin||x.user===u.id));
  const allowed=admin?{paid:['confirmed','cancelled'],unpaid:['cancelled'],confirmed:['cancelled']}:{unpaid:['paid','cancelled'],paid:['cancelled']};
  if(!o||!allowed[o.status]?.includes(p.status))fail('该订单无法执行此操作');
  o.status=p.status;
  return {notice:o.number+' 房订单'+labels[o.status]};
 }
 if(!admin)fail('需要管理员权限');
 if(action==='toggle'){
  const target=db.users.find(x=>x.id===p.id&&x.role==='guest');
  if(!target)fail('用户不存在');
  target.disabled=!target.disabled;
  return {};
 }
 if(action==='room'||action==='type'){
  const list=action==='room'?db.rooms:db.types;
  const index=list.findIndex(x=>x.id===p.id);
  if(p.remove){
   if(index<0)fail('记录不存在');
   if(action==='type'&&db.rooms.some(x=>x.type===p.id))fail('该房型仍有关联客房');
   if(action==='room'&&db.orders.some(o=>o.room===p.id&&o.status!=='cancelled'&&o.to>today()))fail('有未结束的预订');
   list.splice(index,1);
   return {};
  }
  const record={id:index<0?id():p.id,name:str(p.name),image:image(p.image)};
  if(!record.name)fail('请输入名称');
  if(action==='room'){
   Object.assign(record,{number:str(p.number),type:p.type,price:Number(p.price),capacity:Number(p.capacity),description:str(p.description,500)});
   if(!record.number||list.some(x=>x.id!==record.id&&x.number===record.number)||!db.types.some(x=>x.id===record.type)||!Number.isInteger(record.price)||record.price<1||record.price>99999||!Number.isInteger(record.capacity)||record.capacity<1||record.capacity>20)fail('请核对房号、房型、价格及人数');
  }
  if(index<0)list.push(record);else list[index]=record;
  return {};
 }
 fail('未知操作');
}
