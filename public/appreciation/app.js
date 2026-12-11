import {watchAccount} from '/shared.js';
const $=s=>document.querySelector(s);
let owner=null,account=null,items=[],busy=false,armed=null;
const key=()=>'lookinwards-appreciation:'+owner;
const keep=()=>{try{localStorage.setItem(key(),JSON.stringify(items));return true}catch{$('#status').textContent='Device storage is full.';return false}};
const day=ms=>new Date(ms).toDateString();
function render(){
 $('#today').textContent=new Date().toLocaleDateString('en-GB',{day:'numeric',month:'long'});
 const list=$('#list');list.replaceChildren();let last=day(Date.now());
 for(const i of items.filter(i=>!i.gone).sort((a,b)=>b.at-a.at)){
  if(day(i.at)!==last){last=day(i.at);const t=document.createElement('time');t.textContent=new Date(i.at).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'long'});list.append(t)}
  const b=document.createElement('button');b.className='e'+(armed===i.id?' armed':'');b.dir='auto';b.textContent=i.text;b.title='Tap twice to delete';
  b.onclick=()=>{if(armed!==i.id){armed=i.id;return render()}armed=null;i.gone=1;i.t=Math.max(Date.now(),i.t+1);i.dirty=true;keep();render();sync()};
  list.append(b);
 }
}
async function sync(){
 if(!account||busy)return;busy=true;const user=account,current=owner;
 try{
  let more=true;
  while(more){
   const sent=items.filter(i=>i.dirty).slice(0,40).map(({dirty,...i})=>i);
   const r=await fetch('/api/appreciation',{method:'POST',headers:{Authorization:'Bearer '+await user.getIdToken(),'Content-Type':'application/json'},body:JSON.stringify({items:sent}),signal:AbortSignal.timeout(20000)});
   if(!r.ok)throw Error();const data=await r.json();if(owner!==current)break;
   const map=new Map(data.items.map(i=>[i.id,i]));
   for(const i of items)if(i.dirty){const s=map.get(i.id);if(!s||s.t<i.t)map.set(i.id,i)}
   items=[...map.values()];keep();render();$('#status').textContent='';
   more=items.some(i=>i.dirty);
  }
 }catch{if(owner===current)$('#status').textContent='Saved on this device. Not synced yet.'}
 busy=false;if(owner!==current)sync();
}
function session(user){
 account=user;owner=user?.uid||'device';armed=null;
 try{items=JSON.parse(localStorage.getItem(key()))||[]}catch{items=[]}
 $('#status').textContent='';render();sync();
}
$('#add').onsubmit=e=>{e.preventDefault();const text=$('#new').value.trim();if(!text||!owner)return;const now=Date.now();items.push({id:crypto.randomUUID(),text,at:now,t:now,gone:0,dirty:true});if(!keep()){items.pop();return}$('#new').value='';armed=null;render();sync()};
render();watchAccount(session);
addEventListener('focus',()=>{render();sync()});addEventListener('online',sync);
