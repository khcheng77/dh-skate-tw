/* 背景執行緒：人體關節辨識，不佔用遊戲畫面的時間 */
let pose=null,busy=false;
self.onmessage=async e=>{
 const m=e.data;
 if(m.type==='init'){
  try{
   const lib=await import(m.lib+'/vision_bundle.mjs'),fs=await lib.FilesetResolver.forVisionTasks(m.lib+'/wasm',true);
   let err=null;
   for(const d of['GPU','CPU'])try{
    self.ModuleFactory=(await import(fs.wasmLoaderPath)).default; // 套件用過一次就會清掉，每次嘗試都要重設
    pose=await lib.PoseLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:m.model,delegate:d},canvas:new OffscreenCanvas(1,1),runningMode:'VIDEO',numPoses:1});
    self.postMessage({type:'ready',deleg:d});return;
   }catch(x){err=x}
   throw err;
  }catch(x){self.postMessage({type:'fail',msg:String(x&&x.message||x)})}
  return;
 }
 if(m.type==='frame'){
  const a=performance.now();let lm=null;
  try{const r=pose.detectForVideo(m.bmp,m.ts);lm=r.landmarks&&r.landmarks[0]||null;if(lm)lm=lm.map(p=>({x:p.x,y:p.y,visibility:p.visibility}))}catch(x){}
  m.bmp.close();self.postMessage({type:'pose',lm,ms:performance.now()-a,t:m.t,cap:m.cap});
 }
};
