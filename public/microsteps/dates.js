export const dayKey=value=>{const d=new Date(value);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
export const fromKey=key=>{const [y,m,d]=key.split('-').map(Number);return new Date(y,m-1,d,12)};
export function weekDays(value){const d=new Date(value);d.setHours(12,0,0,0);d.setDate(d.getDate()-d.getDay());return Array.from({length:7},(_,i)=>{const x=new Date(d);x.setDate(d.getDate()+i);return x})}
export function monthDays(value){const d=new Date(value);d.setDate(1);d.setHours(12,0,0,0);const first=d.getDay();const count=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();return Array.from({length:Math.ceil((first+count)/7)*7},(_,i)=>new Date(d.getFullYear(),d.getMonth(),i-first+1,12))}
export function shiftPeriod(value,view,direction){const d=new Date(value);if(view==='week')d.setDate(d.getDate()+direction*7);else{d.setDate(1);d.setMonth(d.getMonth()+direction)}return d}
