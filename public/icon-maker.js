import {iconRecipe} from './icon-recipe.js';
export function makeIcon(){return new Promise(resolve=>{
 const el=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e};const d=el('dialog','icon-maker');d.setAttribute('aria-label','Make an icon');
 const prompt=el('input');prompt.placeholder='Skinny person, cat, 50…';prompt.maxLength=80;prompt.setAttribute('aria-label','Describe an icon');
 const canvas=el('canvas');canvas.width=canvas.height=128;canvas.setAttribute('aria-label','Icon preview');const ctx=canvas.getContext('2d');
 const note=el('p','icon-maker-note'),choices=el('div','icon-maker-matches'),controls=el('div','icon-maker-controls'),actions=el('div','world-actions');
 const button=(label,fn)=>{const b=el('button');b.type='button';b.textContent=label;b.onclick=fn;return b};
 const width=el('input');width.type='range';width.min=0;width.max=100;width.value=45;width.setAttribute('aria-label','Body shape');
 const skin=el('input');skin.type='color';skin.value='#d7a076';skin.setAttribute('aria-label','Skin tone');
 const color=el('input');color.type='color';color.value='#537d75';color.setAttribute('aria-label','Clothing or number color');
 const hair=el('select');hair.setAttribute('aria-label','Hair');for(const [value,text]of [['short','Short hair'],['long','Long hair'],['none','No hair']]){const o=el('option');o.value=value;o.textContent=text;hair.append(o)}
 const label=(text,input)=>{const l=el('label');l.append(document.createTextNode(text),input);return l};const shapeLabel=label('Body',width),skinLabel=label('Skin',skin),colorLabel=label('Color',color),hairLabel=label('Hair',hair);controls.append(shapeLabel,skinLabel,colorLabel,hairLabel);
 let recipe={kind:'empty'},token='';
 function finish(value){d.close();d.remove();resolve(value)}const add=button('Add icon',()=>finish({id:'image_'+crypto.randomUUID(),name:prompt.value.trim(),image:canvas.toDataURL('image/png')}));actions.append(button('Cancel',()=>finish(null)),add);d.oncancel=e=>{e.preventDefault();finish(null)};
 function round(x,y,w,h,r,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
 function ellipse(x,y,rx,ry,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()}
 function line(x,y,x2,y2,w,color){ctx.strokeStyle=color;ctx.lineWidth=w;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke()}
 function draw(){ctx.clearRect(0,0,128,128);add.disabled=!['person','number','emoji'].includes(recipe.kind);canvas.hidden=add.disabled;controls.hidden=!['person','number'].includes(recipe.kind);for(const l of [shapeLabel,skinLabel,hairLabel])l.hidden=recipe.kind!=='person';
  if(recipe.kind==='number'){let size=74;ctx.font='800 '+size+'px system-ui';while(ctx.measureText(recipe.text).width>116){size--;ctx.font='800 '+size+'px system-ui'}ctx.textAlign='center';ctx.textBaseline='middle';ctx.shadowColor='#00000018';ctx.shadowBlur=3;ctx.shadowOffsetY=2;ctx.fillStyle=color.value;ctx.fillText(recipe.text,64,66);ctx.shadowColor='transparent';ctx.shadowBlur=ctx.shadowOffsetY=0}
  if(recipe.kind==='emoji'){ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='94px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';ctx.fillText(token,64,68)}
  if(recipe.kind==='person'){
   const t=Number(width.value)/100,body=12+t*24,limb=6+t*5,spread=8+t*6;ellipse(64,121,body+7,3,'#263b2912');
   if(hair.value==='long')round(47,10,34,46,15,'#49352e');
   line(64-spread,83,62-spread,116,limb+2,'#3e5265');line(64+spread,83,66+spread,116,limb+2,'#3e5265');round(54-spread,113,limb+9,8,4,'#303d46');round(62+spread,113,limb+9,8,4,'#303d46');
   line(64-body/2-4,53,64-body/2-10,83,limb,skin.value);line(64+body/2+4,53,64+body/2+10,83,limb,skin.value);
   const g=ctx.createLinearGradient(42,45,86,90);g.addColorStop(0,color.value);g.addColorStop(1,color.value+'bb');round(64-body/2-5,45,body+10,44,9,g);round(60,35,8,13,4,skin.value);
   ellipse(64,26,14,17,skin.value);ellipse(50,27,3,5,skin.value);ellipse(78,27,3,5,skin.value);
   if(hair.value!=='none'){ctx.fillStyle='#49352e';ctx.beginPath();ctx.moveTo(50,24);ctx.bezierCurveTo(43,0,85,0,78,24);ctx.lineTo(74,16);ctx.quadraticCurveTo(61,22,54,17);ctx.closePath();ctx.fill()}
   ellipse(59,27,1.3,1.7,'#423832');ellipse(69,27,1.3,1.7,'#423832');ctx.strokeStyle='#925d4c';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(64,31,4,0.2,Math.PI-.2);ctx.stroke();
  }
 }
 function update(){recipe=iconRecipe(prompt.value);choices.replaceChildren();if(recipe.kind==='person')width.value=recipe.width;if(recipe.kind==='emoji'){token=recipe.matches[0].emoji;for(const match of recipe.matches){const b=button(match.emoji,()=>{token=match.emoji;draw()});b.setAttribute('aria-label',match.name);choices.append(b)}}note.textContent=recipe.kind==='missing'?'No match yet. Try an emoji name, a number, or a person.':recipe.kind==='empty'?'People, numbers, or emoji names.':'';draw()}
 prompt.oninput=update;for(const input of [width,skin,color,hair])input.oninput=draw;d.append(prompt,canvas,note,choices,controls,actions);document.body.append(d);update();d.showModal();prompt.focus();
})}
