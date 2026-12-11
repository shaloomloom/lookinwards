import {catalog,MAX_CUSTOM} from './icon-library.js';
import {matchesEmoji,searchScore} from './emoji-search.js';
import {encodeBubble} from './photo-encoding.js';
import {faceScanner,faceCrop} from './face-scan.js';
import {symbol} from './symbols.js';

const button=(label,icon,fn)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);b.innerHTML=symbol(icon);b.onclick=fn;return b};
function crop(image,box){const canvas=document.createElement('canvas');canvas.width=canvas.height=192;const ctx=canvas.getContext('2d');ctx.drawImage(image,box.x,box.y,box.size,box.size,0,0,192,192);ctx.globalCompositeOperation='destination-in';ctx.beginPath();ctx.arc(96,96,94,0,Math.PI*2);ctx.fill();return canvas}
export function mountCreator(root,{assets,onCreate,notice}){
 let image=null,scanner=null,sequence=0,kind='text',draft='',picked='',zoom=1,x=50,y=50,faces=[],scanning=false;
 const tools=document.createElement('div'),content=document.createElement('div');tools.className='creator-tabs';content.className='creator-content';root.replaceChildren(tools,content);
 const stop=()=>{sequence++;scanner?.close();scanner=null;scanning=false};
 const remaining=()=>MAX_CUSTOM-assets().filter(a=>!a.hidden).length;
 const create=(name,data)=>{if(remaining()<=0){notice('archive','Your personal library is full. Remove an icon from Mine first.');return false}return onCreate({id:'custom_'+crypto.randomUUID(),at:Date.now(),kind:'asset',name:name.slice(0,60),hidden:false,...data})};
 const textTab=button('Create from text or emoji','pen',()=>{kind='text';stop();render()});
 const photoTab=button('Create from a photo','camera',()=>{kind='photo';render()});tools.append(textTab,photoTab);
 function render(){textTab.setAttribute('aria-pressed',String(kind==='text'));photoTab.setAttribute('aria-pressed',String(kind==='photo'));content.replaceChildren();if(kind==='text')textEditor();else photoEditor()}
 function textEditor(){
  const input=document.createElement('input');input.className='maker-input';input.type='text';input.maxLength=30;input.setAttribute('aria-label','Type an emoji, number, word, or subject');input.value=draft;
  const choices=document.createElement('div'),preview=document.createElement('div'),done=button('Create and select this icon','check',()=>{if(chosen)create(chosen.name,{text:chosen.text})});
  choices.className='maker-choices';preview.className='maker-preview';done.className='primary';let chosen;
  function update(){
   draft=input.value;const q=draft.trim();const matches=q?catalog.filter(i=>matchesEmoji(i,q)).sort((a,b)=>searchScore(b,q)-searchScore(a,q)).slice(0,7).map(i=>({name:i.name,text:i.emoji})):[];
   const options=q?[...matches,{name:q,text:q}].filter((i,n,a)=>a.findIndex(j=>j.text===i.text)===n):[];
   chosen=options.find(i=>i.text===picked)||options[0];choices.replaceChildren();
   for(const c of options){const b=document.createElement('button');b.type='button';b.textContent=c.text;b.setAttribute('aria-label',c.name);b.setAttribute('aria-pressed',String(c.text===chosen?.text));b.onclick=()=>{picked=c.text;update()};choices.append(b)}
   preview.textContent=chosen?.text||'';preview.style.fontSize=Math.max(14,Math.min(64,160/[...(chosen?.text||'')].length))+'px';done.disabled=!chosen;
  }
  input.oninput=()=>{picked='';update()};input.onkeydown=e=>{if(e.key==='Enter')input.blur()};content.append(input,choices,preview,done);update();
 }
 const box=()=>{const size=Math.min(image.width,image.height)/zoom;return {x:(image.width-size)*x/100,y:(image.height-size)*y/100,size}};
 async function load(file){
  if(!file)return;stop();const id=sequence;faces=[];image?.close?.();image=null;scanning=true;photoEditor();
  try{
   if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>30*1024*1024)throw Error('Choose a JPG, PNG or WebP under 30 MB.');
   const decoded=await createImageBitmap(file);if(id!==sequence){decoded.close();return}
   const ratio=Math.min(1,1600/Math.max(decoded.width,decoded.height)),canvas=document.createElement('canvas');canvas.width=Math.round(decoded.width*ratio);canvas.height=Math.round(decoded.height*ratio);canvas.getContext('2d').drawImage(decoded,0,0,canvas.width,canvas.height);decoded.close();
   const scaled=await createImageBitmap(canvas);if(id!==sequence){scaled.close();return}image=scaled;zoom=1;x=y=50;photoEditor();
   scanner=faceScanner();
   try{const found=await scanner.detect(await createImageBitmap(canvas));if(id!==sequence)return;faces=found.filter(f=>f.score>=.7).slice(0,remaining()).map((f,i)=>({name:'Face '+(i+1),image:encodeBubble(crop(image,faceCrop(f,image.width,image.height)))}))}catch{ /* Manual crop stays available on every device. */ }
  }catch(e){if(id===sequence)notice('info',e.message)}
  finally{if(id===sequence){scanning=false;photoEditor()}}
 }
 function photoEditor(){
  if(kind!=='photo')return;content.replaceChildren();
  const input=document.createElement('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';input.hidden=true;input.setAttribute('aria-label','Choose a photo');input.onchange=()=>{load(input.files[0]);input.value=''};
  content.append(button('Choose a photo','upload',()=>input.click()),input);
  if(scanning){const status=document.createElement('span');status.className='scan-progress';status.setAttribute('role','status');status.setAttribute('aria-label','Finding faces on this device');status.innerHTML=symbol('sync');content.append(status)}
  if(faces.length){const suggestions=document.createElement('div');suggestions.className='face-suggestions';for(const f of faces){const b=document.createElement('button');b.setAttribute('aria-label','Create icon from '+f.name);const img=document.createElement('img');img.src=f.image;img.alt='';b.append(img);b.onclick=()=>create(f.name,{image:f.image});suggestions.append(b)}content.append(suggestions)}
  if(!image)return;
  const preview=document.createElement('canvas');preview.width=preview.height=192;preview.className='photo-preview';preview.setAttribute('aria-label','Photo crop preview');
  const redraw=()=>{const ctx=preview.getContext('2d');ctx.clearRect(0,0,192,192);ctx.drawImage(crop(image,box()),0,0)};
  const sliders=document.createElement('div');sliders.className='crop-sliders';
  for(const [label,icon,min,max,step,initial,set] of [
   ['Zoom photo','search',1,5,.05,zoom,v=>zoom=v],['Move crop horizontally','horizontal',0,100,1,x,v=>x=v],['Move crop vertically','vertical',0,100,1,y,v=>y=v]]){
   const row=document.createElement('label');row.innerHTML=symbol(icon);const range=document.createElement('input');range.type='range';range.min=min;range.max=max;range.step=step;range.value=initial;range.setAttribute('aria-label',label);range.oninput=()=>{set(Number(range.value));redraw()};row.append(range);sliders.append(row);
  }
  const save=button('Create icon from this crop','check',()=>{try{create('Photo',{image:encodeBubble(crop(image,box()))})}catch(e){notice('info',e.message)}});save.className='primary';
  content.append(preview,sliders,save);redraw();
 }
 render();return ()=>{stop();image?.close?.();image=null};
}
