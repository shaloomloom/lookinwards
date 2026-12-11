// MediaPipe runs off the UI thread. No photo data is sent to a service.
self.exports={};
importScripts('/vendor/mediapipe/vision.js');
let detector;
self.onmessage=async({data})=>{
 const {bitmap}=data;
 try{
  if(!detector){const files=await exports.FilesetResolver.forVisionTasks('/vendor/mediapipe/wasm');detector=await exports.FaceDetector.createFromOptions(files,{baseOptions:{modelAssetPath:'/vendor/mediapipe/face-detector.tflite',delegate:'CPU'},runningMode:'IMAGE',minDetectionConfidence:.55,minSuppressionThreshold:.3})}
  const w=bitmap.width,h=bitmap.height,boxes=[];
  const scan=(source,ox=0,oy=0)=>{for(const d of detector.detect(source).detections){const b=d.boundingBox;if(b&&b.width>0&&b.height>0)boxes.push({x:b.originX+ox,y:b.originY+oy,width:b.width,height:b.height,score:d.categories[0]?.score||0})}};
  scan(bitmap);
  // Overlapping passes find smaller faces in group shots; merge duplicate boxes.
  if(Math.max(w,h)>700){const tw=Math.ceil(w*.65),th=Math.ceil(h*.65);const tile=new OffscreenCanvas(tw,th),ctx=tile.getContext('2d');for(const y of [0,h-th])for(const x of [0,w-tw]){ctx.clearRect(0,0,tw,th);ctx.drawImage(bitmap,x,y,tw,th,0,0,tw,th);scan(tile,x,y)}}
  if(Math.max(w,h)>1000){const tw=Math.ceil(w*.45),th=Math.ceil(h*.45);const tile=new OffscreenCanvas(tw,th),ctx=tile.getContext('2d');for(const y of [0,Math.floor((h-th)/2),h-th])for(const x of [0,Math.floor((w-tw)/2),w-tw]){ctx.clearRect(0,0,tw,th);ctx.drawImage(bitmap,x,y,tw,th,0,0,tw,th);scan(tile,x,y)}}
  boxes.sort((a,b)=>b.score-a.score);const kept=[];
  for(const b of boxes){const duplicate=kept.some(a=>{const overlap=Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));return overlap/(a.width*a.height+b.width*b.height-overlap)>.3});if(!duplicate)kept.push(b)}
  kept.sort((a,b)=>a.y-b.y||a.x-b.x);self.postMessage({boxes:kept});
 }catch(e){self.postMessage({error:'Face detection is unavailable on this device. You can still frame faces manually.'})}finally{bitmap?.close()}
};
