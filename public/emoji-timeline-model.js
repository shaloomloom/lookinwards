import{ribbonLayout}from'./ribbon-layout.js';
export const HOUR=3600000;
// Every hour keeps its existing space, whether empty or occupied.
// Legacy multiple entries share that space without stretching the timeline.
export function emojiTimeline(events,start,end,height,previous=null,anchor=null,ZOOM=.8){
 const BASE=76*ZOOM;
 const hours=[];
 const removed=new Set(events.filter(e=>e.action==='remove').map(e=>e.target));
 const adds=events.filter(e=>e.action==='add'&&!removed.has(e.id)&&e.at>=start&&e.at<end).sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
 const buckets=new Map();for(const e of adds){const key=Math.floor(e.at/HOUR)*HOUR;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(e)}
 for(let at=start;at<end;at+=HOUR){const entries=buckets.get(at)||[];hours.push({key:String(at),at,icons:[],entries,length:BASE/ZOOM})}
 const layout=ribbonLayout(hours,height,previous,ZOOM,anchor);
 layout.events=layout.slots.flatMap(s=>s.entries.map((event,i)=>({event,...layout.point(s.start+(i+1)/(s.entries.length+1)*BASE)})));
 layout.pointAt=at=>{const s=layout.slots.find(s=>at>=s.at&&at<s.at+HOUR);return s?layout.point(s.start+(at-s.at)/HOUR*BASE):null};
 return layout;
}
