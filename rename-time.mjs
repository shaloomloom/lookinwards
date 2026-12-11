// Renames the Look Inwards section label "Memor" to "Time" in the shell files. Safe to run twice.
import fs from 'node:fs';
const files=['public/input-navigation.js','public/inwards-shell.js','public/standalone-diary.html'];
let total=0;
for(const f of files){
 if(!fs.existsSync(f)){console.log('skip (not found):',f);continue}
 const s=fs.readFileSync(f,'utf8'),n=(s.match(/\bMemor\b/g)||[]).length;
 if(n){fs.writeFileSync(f,s.replace(/\bMemor\b/g,'Time'));total+=n}
 console.log(f+':',n,'renamed');
}
console.log(total?'Done.':'Nothing to rename (already Time).');
