let timer;
export function celebrate(){
 const root=document.querySelector('#celebration');clearTimeout(timer);root.replaceChildren();root.hidden=false;
 const message=document.createElement('span');message.className='celebration-message';message.textContent='Nice work!';root.append(message);
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const colors=['#65d6a3','#bf9af3','#ffcd58','#ff9586','#7ebdfa','#f3a8d5'];
  const width=Math.min(innerWidth,620),height=Math.min(innerHeight*.72,560);
  for(let i=0;i<64;i++){
   const p=document.createElement('i');p.setAttribute('aria-hidden','true');p.style.background=colors[i%colors.length];p.style.width=(6+Math.random()*5)+'px';p.style.height=(i%3===0?7:12)+'px';p.style.borderRadius=i%3===0?'50%':'2px';root.append(p);
   const side=i%2===0?-1:1,start=side*width*.22,x=(Math.random()-.5)*width*1.08,lift=height*(.5+Math.random()*.5),rotation=(Math.random()-.5)*900;
   p.animate([{transform:`translate(${start}px,0) rotate(0)`,opacity:0},{transform:`translate(${start+(x-start)*.2}px,${-lift*.6}px) rotate(${rotation*.15}deg)`,opacity:1,offset:.14},{transform:`translate(${start+(x-start)*.62}px,${-lift}px) rotate(${rotation*.5}deg)`,opacity:1,offset:.4},{transform:`translate(${x}px,${-lift+height*.55}px) rotate(${rotation}deg)`,opacity:0}],{duration:1650+Math.random()*600,delay:Math.random()*140,easing:'cubic-bezier(.16,.6,.35,1)',fill:'forwards'});
  }
  message.animate([{opacity:0,transform:'translateY(12px) scale(.88)'},{opacity:1,transform:'translateY(0) scale(1.04)',offset:.12},{opacity:1,transform:'scale(1)',offset:.2},{opacity:1,transform:'scale(1)',offset:.78},{opacity:0,transform:'translateY(-6px) scale(1)'}],{duration:2400,fill:'forwards'});
 }
 timer=setTimeout(()=>{root.hidden=true;root.replaceChildren()},2450);
}
