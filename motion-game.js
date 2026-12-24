'use strict';
/* 體感模式：開鏡頭、跑辨識、把動作轉成遊戲操作。動作判定在 motion.js，遊戲介面是 window.__GAME。 */
(function(){
const $=i=>document.getElementById(i),GM=window.__GAME;if(!GM||!window.Motion)return;
const LIB='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0',
 MODEL='https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
 SLIDE_HOLD=.12; // 壓低超過這個時間（秒）才算甩尾，避免起跳前的預蹲誤觸
const mo=new Motion(),v=document.createElement('video'),cv=$('mcam'),cx=cv.getContext('2d');
v.playsInline=true;v.muted=true;
let on=false,pose=null,wk=null,busy=false,stream=null,crouchT=0,again=false,count=0,wl=null,lastVT=-1,lastT=0;

/* ---------- 辨識：優先用背景執行緒 ---------- */
function loadWorker(){return new Promise((ok,no)=>{
 if(!window.Worker||!window.OffscreenCanvas||!window.createImageBitmap)return no(Error('no worker'));
 const w=new Worker('motion-worker.js?v=3',{type:'module'}),to=setTimeout(()=>bad('timeout'),60000);
 const bad=m=>{clearTimeout(to);w.terminate();no(Error(m))};
 w.onerror=e=>bad(e.message||'worker');
 w.onmessage=e=>{const m=e.data;if(m.type==='ready'){clearTimeout(to);wk=w;ok({worker:true})}else if(m.type==='fail')bad(m.msg);else if(m.type==='pose'){busy=false;if(on)handle(m.lm,m.t)}};
 w.postMessage({type:'init',lib:LIB,model:MODEL});
})}
async function loadMain(){
 const m=await import(LIB+'/vision_bundle.mjs'),fs=await m.FilesetResolver.forVisionTasks(LIB+'/wasm');let err;
 for(const d of['GPU','CPU'])try{return await m.PoseLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:MODEL,delegate:d},runningMode:'VIDEO',numPoses:1})}catch(e){err=e}
 throw err;
}
async function load(){try{return await loadWorker()}catch(e){console.warn('背景辨識不可用，改用主執行緒',e);return loadMain()}}
function next(){if(!on)return;if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(onFrame);else requestAnimationFrame(t=>onFrame(t,null))}
function onFrame(now,meta){
 if(!on)return;
 if(meta||v.currentTime!==lastVT){lastVT=v.currentTime;const ts=performance.now(),t=(meta&&meta.captureTime||ts)/1000;
  if(pose.worker){if(!busy){busy=true;createImageBitmap(v,{resizeWidth:384,resizeHeight:Math.round(384*v.videoHeight/v.videoWidth)}).then(bmp=>wk.postMessage({type:'frame',bmp,ts,t,cap:0},[bmp])).catch(()=>{busy=false})}}
  else{let r=null;try{r=pose.detectForVideo(v,ts)}catch(e){}handle(r&&r.landmarks&&r.landmarks[0]||null,t)}}
 next();
}

/* ---------- 開關 ---------- */
const camErr=e=>({NotAllowedError:'沒有鏡頭權限。請按網址列旁的圖示允許鏡頭，再試一次。',NotFoundError:'找不到鏡頭。請確認鏡頭沒有被關閉。',NotReadableError:'鏡頭正被其他程式使用，請先關掉它。'}[e.name]||'鏡頭開不起來（'+(e.message||e.name)+'）。');
function fail(m){$('merr').textContent=m;$('merr').hidden=false;$('mcamgo').disabled=false;$('mcamgo').textContent='再試一次'}
async function awake(){try{if(on&&!wl&&navigator.wakeLock&&!document.hidden){wl=await navigator.wakeLock.request('screen');wl.onrelease=()=>{wl=null}}}catch(e){}}
async function wide(){if(!matchMedia('(pointer:coarse)').matches)return;try{await document.documentElement.requestFullscreen()}catch(e){}try{await screen.orientation.lock('landscape')}catch(e){}}
function closeCam(){if(stream){for(const t of stream.getTracks()){t.onended=null;t.stop()}stream=null}v.srcObject=null}
async function openCam(){
 const b=$('mcamgo');$('merr').hidden=true;b.disabled=true;b.textContent='開啟鏡頭中…';GM.audio();wide();
 if(!navigator.mediaDevices?.getUserMedia)return fail('這個瀏覽器或網址不能開鏡頭。請用 Chrome 或 Edge 開啟 https 開頭的網址。');
 try{stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{width:{ideal:640},height:{ideal:480},frameRate:{ideal:60},facingMode:'user'}});v.srcObject=stream;await v.play()}catch(e){closeCam();return fail(camErr(e))}
 b.textContent='載入辨識模型中…';
 try{pose=pose||await(window.__mockPose?window.__mockPose():load())}catch(e){console.warn(e);closeCam();return fail('辨識模型載入失敗，請確認網路後再試一次。')}
 if($('mset').hidden||GM.mode()!=='home'){closeCam();return} // 載入途中按了返回
 stream.getVideoTracks()[0].onended=()=>{if(on){quit();$('mset').hidden=false;fail('鏡頭中斷了。')}};
 on=true;busy=again=false;mo.reset();
 GM.setMotion(true);GM.light();document.body.classList.add('motion');$('mset').hidden=true;$('home').hidden=true;$('mview').hidden=false;big(true);say('準備中');awake();next();
}
function quit(){on=false;stopCount();closeCam();if(wl){wl.release().catch(()=>{});wl=null}GM.setMotion(false);document.body.classList.remove('motion');$('mview').hidden=true;GM.goHome();if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})}
const big=b=>$('mview').classList.toggle('mini',!b);
let sayK='';
function say(a,b=''){const k=a+'|'+b;if(k===sayK)return;sayK=k;const s=document.createElement('small');s.textContent=b;$('msay').replaceChildren(document.createTextNode(a),s)}

/* ---------- 每次辨識結果 ---------- */
const FR={back:['退後一點','頭上和肩膀下方都要留空間'],up:['鏡頭抬高','頭上要留跳躍空間'],down:['鏡頭壓低','肩膀下方要留壓低的空間']};
function handle(lm,t){
 const o=mo.update(lm,(v.videoWidth||640)/(v.videoHeight||480),t),ev=o.events,m=GM.mode(),dt=Math.min(Math.max(t-lastT,0),.2);lastT=t;
 if(ev.includes('lost')){mo.reset();stopCount();if(m==='play'&&!GM.dead()){GM.pause();GM.beep(300)}}
 else if(m==='play'){
  big(false);
  if(!mo.ref){if(!GM.dead())GM.pause()} // 還沒校正就開始（例如按了按鈕）
  else{
   const s=o.steer;GM.inp.t=Math.sign(s)*Math.pow(Math.abs(s),1.15);
   crouchT=o.crouch?crouchT+dt:0;GM.inp.slide=crouchT>=SLIDE_HOLD?1:0;
   if(ev.includes('jump'))GM.jump();
  }
 }else{crouchT=0;if(!count)wait(o,ev,m)}
 draw(lm,o);
}
// 準備、暫停、結束：校正 → 舉手 → 倒數 → 開始或繼續
function wait(o,ev,m){
 if(m==='over'&&!again){ // 換人玩也沒問題：每次重來都重新校正
  big(false);if(ev.includes('hand')){again=true;mo.reset();$('over').hidden=true;GM.beep(520)}return;
 }
 big(true);if(m==='pause')$('hold').hidden=true;
 if(!o.seen)return say('看不到你','站到鏡頭前，拍到頭和肩膀');
 if(!o.ready)return say(...(o.p&&o.p.hands?['手放下','站直，準備校正']:o.frame?FR[o.frame]:['站直別動','校正 '+Math.round(o.calib*100)+'%']));
 if(ev.includes('ready')){GM.beep(660);if(again){countdown(GM.start);return}}
 say(m==='pause'?'舉手繼續':'舉手出發','左右傾身轉向，壓低甩尾，跳起來就跳');
 if(ev.includes('hand'))countdown(m==='pause'?GM.resume:GM.start);
}
function stopCount(){clearTimeout(count);count=0}
function countdown(f){let n=3;const tick=()=>{if(!on)return;if(!n){count=0;again=false;f();big(false);GM.beep(990,.35);return}say(String(n),'手放下，站回中間');GM.beep(440);n--;count=setTimeout(tick,700)};tick()}

const BONE=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24]],FONT='900 40px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
function draw(lm,o){
 const h=cv.height,w=Math.round(h*(v.videoWidth||4)/(v.videoHeight||3));if(cv.width!==w)cv.width=w;
 cx.save();cx.translate(w,0);cx.scale(-1,1);cx.drawImage(v,0,0,w,h);
 if(lm){cx.lineWidth=4;cx.lineCap='round';cx.strokeStyle='#ffd23e';for(const[a,b]of BONE){const p=lm[a],q=lm[b];if((p.visibility??1)<.5||(q.visibility??1)<.5)continue;cx.beginPath();cx.moveTo(p.x*w,p.y*h);cx.lineTo(q.x*w,q.y*h);cx.stroke()}}
 if(mo.ref){cx.strokeStyle='#ffffff90';cx.lineWidth=2;cx.beginPath();cx.moveTo(mo.ref.sx*h,0);cx.lineTo(mo.ref.sx*h,h);cx.stroke()}
 cx.restore();
 cx.fillStyle='#0009';cx.fillRect(0,h-20,w,20);cx.fillStyle='#ffd23e';cx.fillRect(w/2,h-16,o.steer*w/2,12);cx.fillStyle='#fff';cx.fillRect(w/2-1,h-20,2,20);
 const tag=!o.seen?'看不到你':o.air?'跳':o.crouch?'甩尾':'';
 if(tag){cx.font=FONT;cx.textAlign='center';cx.lineWidth=6;cx.strokeStyle='#000b';cx.strokeText(tag,w/2,48);cx.fillStyle='#ffd23e';cx.fillText(tag,w/2,48)}
}

/* ---------- 按鈕 ---------- */
$('mgo').onclick=()=>{$('merr').hidden=true;$('mset').hidden=false;$('mcamgo').disabled=false;$('mcamgo').textContent='開啟鏡頭'};
$('mback').onclick=()=>{$('mset').hidden=true};
$('mcamgo').onclick=openCam;
for(const b of document.querySelectorAll('.mq'))b.onclick=quit;
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&on){awake();v.play().catch(()=>{})}});
// 轉動裝置後鏡頭長寬對調，要重新校正
v.addEventListener('resize',()=>{if(on&&mo.ref){mo.reset();stopCount();if(GM.mode()==='play')GM.pause()}});
})();
