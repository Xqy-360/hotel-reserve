import {seed,run,today,labels,addDemoRooms} from './core.mjs';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const photo=v=>v?'<img src="'+esc(v)+'" alt="" loading="lazy">':'';
const button=(text,action,id='')=>'<button type="button" data-action="'+action+'" data-id="'+esc(id)+'">'+text+'</button>';
const field=(label,name,value='',type='text',required=false)=>'<label>'+label+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+(required?'required':'')+'></label>';
const select=(name,choices,value='')=>'<select name="'+name+'" aria-label="'+({type:'房型',status:'订单状态'}[name]||name)+'">'+choices.map(([k,v])=>'<option value="'+esc(k)+'" '+(k===value?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select>';
const live=location.hostname==='127.0.0.1'&&await fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'state'})}).then(r=>r.ok&&r.headers.get('content-type')?.includes('application/json')).catch(()=>false);
const key='qian-hotel-v1';
const hotelImage='https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1600&q=85';
const store=()=>addDemoRooms(JSON.parse(localStorage.getItem(key)||'null')||seed());
let state, page='home', slide=0, speaking=false, filters={}, status='', charts=[], alerts=[], queued=false;
let toastTimer, searchInput={}, recommendation=null, activeSearch={};
function toast(message){if(document.querySelector('#dialog').open){let error=document.querySelector('.dialog-error');if(!error){error=document.createElement('p');error.className='dialog-error';error.setAttribute('role','alert');document.querySelector('#dialog').append(error)}error.textContent=message;return}$('#toast').textContent=message;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),4500)}
function notice(message){
 if(!message||state?.user?.role!=='admin')return;
 alerts.unshift(new Date().toLocaleTimeString()+' '+message);
 alerts=alerts.slice(0,30);
 toast(message);
 if(speaking&&window.speechSynthesis){const utterance=new SpeechSynthesisUtterance(message);utterance.lang='zh-CN';speechSynthesis.speak(utterance)}
}
async function api(action,p={}){
 if(live){
  const res=await fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,p})});
  const data=await res.json();if(!res.ok)throw Error(data.error);return data;
 }
 const execute=()=>{
  const db=store();
  if(action==='logout'){sessionStorage.removeItem(key);return {}}
  const result=run(db,action,p,sessionStorage.getItem(key));
  if(result.uid)sessionStorage.setItem(key,result.uid);
  if(!['state','login','recommend'].includes(action)){localStorage.setItem(key,JSON.stringify(db));if(result.notice) localStorage.setItem(key+'-notice',JSON.stringify({message:result.notice,at:Date.now()}));notice(result.notice)}
  return result;
 };
 return location.protocol!=='file:'&&navigator.locks?await navigator.locks.request(key,execute):execute();
}
async function refresh(){
 const search=$('.stay-search');if(search)searchInput=Object.fromEntries(new FormData(search));
 state=await api('state');
 if(recommendation)recommendation=await api('recommend',{...activeSearch});
 if($('#dialog').open){queued=true;return}
 render();
}
const typeName=id=>state.types.find(t=>t.id===id)?.name||'';
const roomCards=(rooms,reasons={})=>rooms.length?'<div class="cards">'+rooms.map(r=>'<article>'+photo(r.image)+'<div class="card-body"><small>'+esc(typeName(r.type))+'　·　'+esc(r.number)+' 房</small><h3>'+esc(r.name)+'</h3><p>'+r.capacity+' 人入住</p>'+(reasons[r.id]?'<p class="recommend-reason">'+esc(reasons[r.id])+'</p>':'')+'<div class="between"><strong>¥'+r.price+' <small>/ 晚</small></strong>'+button('查看详情','detail',r.id)+'</div></div></article>').join('')+'</div>':'<div class="panel">暂无符合条件的客房。</div>';
const examples=['两人住，预算400元以内，想住大床房','预算500元，喜欢园景双床','4人入住，想住家庭套房'];
function home(){
 const r=state.rooms[slide%Math.max(1,state.rooms.length)];
 const results=recommendation?.results||[];
 const recommended=results.map(x=>state.rooms.find(room=>room.id===x.id)).filter(Boolean);
 const reasons=Object.fromEntries(results.map(x=>[x.id,x.reason]));
 const summary=recommendation?[recommendation.type,recommendation.budget?'每晚不超过 ¥'+recommendation.budget:'不限预算',recommendation.capacity?recommendation.capacity+' 人入住':'',recommendation.from?recommendation.from+' 至 '+recommendation.to:'',recommendation.preference,...recommendation.views].filter(Boolean):[];
 return '<section class="hero">'+photo(slide%2?r?.image:hotelImage)+'<div><h1>找到适合你的客房</h1><p>输入入住日期，或用一句话描述预算、人数和住宿偏好。</p>'+button('浏览全部客房','go','rooms')+button('下一张','slide')+'</div></section>'
 +'<form class="panel stay-search" data-form="recommend"><div class="search-fields"><label>房型'+select('type',[['','不限房型'],...state.types.map(t=>[t.id,t.name])],searchInput.type)+'</label>'
 +field('每晚预算上限（元）','budget',searchInput.budget,'number')+field('入住人数','capacity',searchInput.capacity,'number')+field('入住','from',searchInput.from,'date')+field('退房','to',searchInput.to,'date')+'</div>'
 +'<label>住宿偏好<textarea name="request" maxlength="200" placeholder="例如：两人住，预算400元以内，想住大床房">'+esc(searchInput.request)+'</textarea></label>'
 +'<div class="pills">'+examples.map((v,i)=>button(v,'example',i)).join('')+'</div><div class="pills"><button>查找客房</button>'+button('重置','resetSearch')+'</div>'
 +(recommendation?'<section class="search-analysis"><h2>需求解析</h2><p>规则模拟 · '+summary.map(esc).join('　')+'</p></section>':'')+'</form>'
 +(recommendation?'<h2>推荐客房（'+recommended.length+' 间）</h2>'+roomCards(recommended,reasons):'<h2>按房型浏览</h2><div class="pills">'+state.types.map(t=>button(photo(t.image)+esc(t.name),'typeFilter',t.id)).join('')+'</div><h2>精选客房</h2>'+roomCards(state.rooms.slice(0,3)));
}
function rooms(){
 const listed=state.rooms.filter(r=>(!filters.type||r.type===filters.type)&&(!filters.price||r.price<=+filters.price)&&(!filters.capacity||r.capacity>=+filters.capacity)&&(!filters.keyword||(r.name+' '+r.number+' '+r.description).includes(filters.keyword.trim())));
 return '<h1>客房预订</h1><div class="browse-layout"><form class="panel browse-filter" data-form="filter"><h2>筛选条件</h2><label>房型'+select('type',[['','全部房型'],...state.types.map(t=>[t.id,t.name])],filters.type)+'</label>'+field('最高房价（元/晚）','price',filters.price,'number')+field('入住人数','capacity',filters.capacity,'number')+field('房号或关键词','keyword',filters.keyword)+'<button>筛选客房</button>'+button('重置','clear')+'</form><section><p class="result-count">共找到 '+listed.length+' 间客房</p>'+roomCards(listed)+'</section></div>';
}
const table=(heads,rows)=>'<div class="panel scroll"><table><thead><tr>'+heads.map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+ (rows.length?rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+heads.length+'">暂无记录</td></tr>')+'</tbody></table></div>';
function orders(admin){
 const options=[['','全部'],...Object.entries(labels)];
 const action=(o,s,t)=>button(t,'order',o.id+'|'+s);
 const available=state.orders.filter(o=>!status||o.status===status);
 const badge=o=>'<span class="status status-'+esc(o.status)+'">'+esc(labels[o.status])+'</span>';
 const actions=o=>(!admin&&o.status==='unpaid'?action(o,'paid','模拟支付'):'')+(admin&&o.status==='paid'?action(o,'confirmed','确认订单'):'')+((['unpaid','paid'].includes(o.status)||admin&&o.status==='confirmed')?action(o,'cancelled','取消'):'');
 const filters='<div class="order-tabs">'+options.map(([id,name])=>'<button type="button" data-action="orderTab" data-id="'+id+'" aria-pressed="'+(status===id)+'">'+name+'</button>').join('')+'</div>';
 if(admin)return '<h1>订单管理</h1>'+filters+table(['订单号','旅客','客房','入住／退房','金额','状态','操作'],available.map(o=>[esc(o.id.slice(0,8)),esc(o.user),esc(o.number+' · '+o.roomName),esc(o.from+' 至 '+o.to),'¥'+o.total,badge(o),actions(o)]));
 const cards=available.map(o=>'<article class="order-card"><header>订单 '+esc(o.id.slice(0,8))+badge(o)+'</header><div class="order-content">'+photo(state.rooms.find(r=>r.id===o.room)?.image)+'<div><h3>'+esc(o.roomName)+' · '+esc(o.number)+' 房</h3><p>'+esc(o.from+' 至 '+o.to)+'</p></div><strong>¥'+o.total+'</strong></div>'+(actions(o)?'<div class="order-actions">'+actions(o)+'</div>':'')+'</article>');
 return '<h1>我的订单</h1>'+filters+(cards.join('')||'<div class="panel">暂无订单</div>');
}
function dashboard(){
 return '<h1>经营仪表盘</h1><div class="cards metrics">'+[['客房',state.rooms.length],['订单',state.orders.length],['有效已付金额','¥'+state.orders.filter(o=>['paid','confirmed'].includes(o.status)).reduce((n,o)=>n+o.total,0)]].map(([s,n])=>'<article><small>'+s+'</small><h2>'+n+'</h2></article>').join('')+'</div><div class="cards chart-grid">'+['近七天预订量','订单状态','各房型客房数量'].map((x,i)=>'<article><h3>'+x+'</h3><div class="chart" id="chart'+i+'"></div></article>').join('')+'</div>';
}
function notificationPanel(){
 return '<div class="panel">'+button(speaking?'关闭语音播报':'开启语音播报','speech')+'<p>'+(live?'SSE 实时通知':'同浏览器跨标签页通知')+'</p>'+(alerts.length?alerts.map(m=>'<p>'+esc(m)+'</p>').join(''):'<p>暂无新消息。</p>')+'</div>';
}
function drawCharts(){
 const dates=Array.from({length:7},(_,i)=>new Date(Date.parse(today())+(i-6)*86400000).toISOString().slice(0,10));
 const palette=['#286050','#d9a96c','#778d9e','#b27773'];
 const datasets=[dates.map(d=>state.orders.filter(o=>o.created===d).length),Object.entries(labels).map(([k,name])=>({name,value:state.orders.filter(o=>o.status===k).length})),state.types.map(t=>state.rooms.filter(r=>r.type===t.id).length)];
 const categories=[dates.map(d=>d.slice(5)),[],state.types.map(t=>t.name)];
 datasets.forEach((data,i)=>{
  const el=$('#chart'+i);
  if(!window.echarts){el.textContent=(i===1?data.map(d=>d.name+' '+d.value):data.map((d,j)=>categories[i][j]+' '+d)).join('　');return}
  const chart=echarts.init(el);charts.push(chart);
  const base={color:palette,tooltip:{},series:[{type:['line','pie','bar'][i],data,...(i===1?{radius:['32%','58%']}:{})}]};
  if(i!==1)Object.assign(base,{grid:{left:38,right:18,top:30,bottom:36},xAxis:{type:'category',data:categories[i],axisLabel:{interval:0}},yAxis:{type:'value',minInterval:1}});
  chart.setOption(base);
 });
}
function manage(kind){
 const rooms=kind==='room',items=rooms?state.rooms:state.types;
 return '<h1>'+(rooms?'客房管理':'房型管理')+'</h1>'+button('新增'+(rooms?'客房':'房型'),'edit',kind+'|')+table(rooms?['图片','客房','房型','每晚房价','容量','操作']:['图标','房型','操作'],items.map(r=>[...(rooms?[photo(r.image)||'—',esc(r.number+' · '+r.name),esc(typeName(r.type)),'¥'+r.price,r.capacity]:[photo(r.image)||'—',esc(r.name)]),button('编辑','edit',kind+'|'+r.id)+button('删除','remove',kind+'|'+r.id)]));
}
function profile(){
 const u=state.user;
 return '<h1>个人资料</h1><form class="panel narrow" data-form="profile">'+photo(u.avatar)+field('昵称','name',u.name,'text',true)+field('手机号','phone',u.phone,'tel')+field('邮箱','email',u.email,'email')+field('上传头像','upload','','file')+field('原密码（修改密码时填写）','current','','password')+field('新密码','password','','password')+'<button>保存资料</button></form>';
}
function render(){
 charts.forEach(c=>c.dispose());charts=[];
 const u=state.user,admin=u?.role==='admin';
 document.body.classList.toggle('admin-view',admin===true);
 const links=admin?[['dashboard','仪表盘'],['inventory','客房管理'],['types','房型管理'],['orders','订单管理'],['users','用户管理'],['alerts','消息通知']]:[['home','首页'],['rooms','客房'],...(u?[['orders','我的订单']]:[])];
 if(![...links.map(a=>a[0]),...(u?['profile']:[])].includes(page))page=admin?'dashboard':'home';
 $('#nav').innerHTML='<div class="nav"><a class="brand" href="#" data-action="go" data-id="'+(admin?'dashboard':'home')+'">栖岸 <span>HOTEL</span></a><nav>'+links.map(([k,n])=>'<button type="button" class="'+(page===k?'active':'')+'" data-action="go" data-id="'+k+'">'+n+'</button>').join('')+'</nav><div class="account">'+(u?button(photo(u.avatar)+esc(u.name),'go','profile')+button('退出','logout'):button('登录 / 注册','auth','guest')+button('管理入口','auth','admin'))+'</div></div>';
 const screens={home,rooms,dashboard,alerts:()=>'<h1>消息通知</h1>'+notificationPanel(),orders:()=>orders(admin),types:()=>manage('type'),inventory:()=>manage('room'),profile,users:()=>'<h1>用户管理</h1>'+table(['账号','昵称','状态','操作'],state.users.filter(x=>x.role==='guest').map(x=>[esc(x.id),esc(x.name),x.disabled?'已禁用':'正常',button(x.disabled?'启用':'禁用','toggle',x.id)]))};
 $('#main').innerHTML=screens[page]();
 if(page==='dashboard')drawCharts();
}
function modal(title,body,layout=''){ $('#dialog').className=layout;$('#dialog').innerHTML='<div class="between"><h2>'+title+'</h2>'+button('关闭','close')+'</div>'+body;if(!$('#dialog').open)$('#dialog').showModal()}
function auth(mode){
 const register=mode==='register',admin=mode==='admin';
 modal(register?'注册旅客账号':admin?'管理员登录':'旅客登录','<form data-form="'+(register?'register':'login')+'">'+(admin?'<input type="hidden" name="admin" value="1">':'')+field('账号','id','','text',true)+(register?field('昵称','name','','text',true):'')+field('密码','password','','password',true)+'<button>'+(register?'注册':'登录')+'</button></form>'+(register?button('返回旅客登录','auth','guest'):admin?'<p>演示账号 admin / Admin123!</p>':'<p>演示账号 guest / Guest123!</p>'+button('创建账号','auth','register')),'auth-dialog');
}
function detail(id){
 const r=state.rooms.find(x=>x.id===id);if(!r)return;
 modal(esc(r.name),'<div class="detail-layout"><div class="detail-media">'+photo(r.image)+'<p>'+esc(r.description)+'</p><p>'+esc(r.number)+' 号房 · 最多 '+r.capacity+' 人</p></div><div class="booking-box"><strong>¥'+r.price+' <small>/ 晚</small></strong>'+(state.user?'<form data-form="book"><input type="hidden" name="room" value="'+esc(id)+'">'+field('入住日期','from',page==='home'&&recommendation?.from||today(),'date',true)+field('离店日期','to',page==='home'&&recommendation?.to||'','date',true)+'<button>立即预订</button></form>':button('登录后预订','auth','guest'))+'</div></div>','room-dialog');
}
function edit(kind,id){
 const room=kind==='room',r=(room?state.rooms:state.types).find(x=>x.id===id)||{};
 modal((id?'编辑':'新增')+(room?'客房':'房型'),'<form data-form="'+kind+'"><input type="hidden" name="id" value="'+esc(id)+'">'+field('名称','name',r.name,'text',true)+(room?field('房号','number',r.number,'text',true)+'<label>房型'+select('type',state.types.map(t=>[t.id,t.name]),r.type)+'</label>'+field('每晚房价（元）','price',r.price,'number',true)+field('最多入住人数','capacity',r.capacity,'number',true)+field('客房描述','description',r.description):'')+photo(r.image)+field(room?'上传客房图片':'上传房型图标','upload','','file')+'<button>保存</button></form>');
}
async function upload(file){
 if(!file?.size)return null;
 if(file.size>950000||!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type))throw Error('请选择 950 KB 以内的 PNG、JPEG、WebP 或 GIF 图片');
 return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('图片无法读取'));reader.readAsDataURL(file)});
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-action]');if(!b)return;
 e.preventDefault();const {action,id}=b.dataset;const [a,k]=id.split('|');
 try{
  if(action==='go'){page=id;status='';render()}
  if(action==='auth')auth(id);
  if(action==='detail')detail(id);
  if(action==='edit')edit(a,k);
  if(action==='close')$('#dialog').close();
  if(action==='clear'){filters={};render()}
  if(action==='orderTab'){status=id;render()}
  if(action==='slide'){
   const search=$('.stay-search');if(search)searchInput=Object.fromEntries(new FormData(search));
   slide++;render();
  }
  if(action==='example'){
   const input=$('.stay-search textarea');input.value=examples[Number(id)];input.focus();
  }
  if(action==='resetSearch'){searchInput={};recommendation=null;render()}
  if(action==='typeFilter'){filters={type:id};page='rooms';render()}
  if(action==='logout'){await api('logout');page='home';alerts=[];speaking=false;await refresh();connect()}
  if(action==='speech'){
   if(!window.speechSynthesis)throw Error('当前浏览器不支持语音播报');
   speaking=!speaking;if(speaking)notice('语音播报已开启');else speechSynthesis.cancel();render();
  }
  if(action==='toggle'){await api('toggle',{id});await refresh()}
  if(action==='remove'&&confirm('确认删除这条记录？')){await api(a,{id:k,remove:true});await refresh();toast('已删除')}
  if(action==='order'&&(k!=='cancelled'||confirm('确认取消订单？'))){await api('order',{id:a,status:k});await refresh();toast(labels[k])}
 }catch(err){toast(err.message)}
});
document.addEventListener('submit',async e=>{
 const form=e.target;if(!form.dataset.form)return;
 e.preventDefault();const action=form.dataset.form,p=Object.fromEntries(new FormData(form));const submit=form.querySelector('button:not([type])');
 if(submit)submit.disabled=true;
 try{
  if(action==='recommend'){searchInput=p;recommendation=await api(action,p);activeSearch=p;render();return}
  if(action==='filter'){filters=p;render();return}
  if(action==='status'){status=p.status;render();return}
  if(p.upload){
   const img=await upload(p.upload);delete p.upload;
   if(action==='profile')p.avatar=img??state.user.avatar;
   if(action==='room'||action==='type')p.image=img??(action==='room'?state.rooms:state.types).find(x=>x.id===p.id)?.image;
  }
  await api(action,p);
  if($('#dialog').open)$('#dialog').close();
  if(['login','register'].includes(action)){await refresh();page=state.user?.role==='admin'?'dashboard':'home';connect()}
  if(action==='book'){page='orders';status=''}
  await refresh();toast(action==='book'?'预订已提交，请在订单中支付':'操作成功');
 }catch(err){toast(err.message)}finally{if(submit)submit.disabled=false}
});
let source;
function connect(){
 source?.close();
 if(live&&state.user){
  source=new EventSource('/api/events');
  source.onmessage=e=>{notice(JSON.parse(e.data).notice);refresh().catch(err=>toast(err.message))};
 }
}
$('#dialog').addEventListener('close',()=>{if(queued){queued=false;render()}});
window.addEventListener('storage',e=>{
 if(live)return;
 if(e.key===key)refresh().catch(err=>toast(err.message));
 if(e.key===key+'-notice'&&e.newValue){notice(JSON.parse(e.newValue).message);if(page==='alerts'&&!$('#dialog').open)render()}
});
window.addEventListener('resize',()=>charts.forEach(c=>c.resize()));
await refresh();connect();
setInterval(()=>{if(page==='home'&&!recommendation&&!$('.stay-search')?.contains(document.activeElement)&&!$('#dialog').open&&state.rooms.length>1){const search=$('.stay-search');if(search)searchInput=Object.fromEntries(new FormData(search));slide++;render()}},7000);
