'use strict';
/* 兩種模式在校正時自動決定：拍得到腳用全身（髖與腳），否則用上半身（鼻與肩，約 1 公尺即可）。
   體感判定：輸入 33 個人體關節點（MediaPipe Pose），輸出轉向、蹲低、跳躍、舉手。
   只做計算，不碰畫面與鏡頭，測試頁與遊戲共用。
   座標以影像高度為單位（x 已乘上寬高比），y 向下為正；影像未鏡射，所以人往自己的右邊移動時 x 變小。 */
(function(root){
const TUNE={
  minVis:0.5,          // 關節可見度門檻
  calibSec:1.6,        // 校正時需要站穩的時間（秒）
  calibMove:0.09,      // 校正時允許的晃動（相對於軀幹長）
  steerFull:0.28,      // 肩膀偏離多少（軀幹長的倍數）算轉到底
  steerDead:0.16,      // 轉向死區（輸出比例）
  crouchOn:0.80,       // 腿長剩下多少比例算蹲低
  crouchOff:0.88,      // 腿長回到多少比例算站起
  crouchDrop:0.10,     // 蹲低時髖部至少下降（軀幹長的倍數）
  jumpRise:0.09,       // 髖部上升多少算起跳（軀幹長的倍數）
  jumpVel:1.1,         // 起跳時髖部上升速度（軀幹長／秒）
  jumpFoot:0.03,       // 看得到腳時，腳踝至少上升（軀幹長的倍數）
  jumpCool:0.35,       // 兩次跳躍的最短間隔（秒）
  upCrouchOn:0.36,     // 上半身模式：頭肩下降多少算蹲低（軀幹長的倍數）
  upCrouchOff:0.20,    // 上半身模式：回到多少以內算站起
  handSec:0.6,         // 舉手需維持的時間（秒）
  lostSec:0.6          // 看不到人多久算離開（秒）
};
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const med=a=>{const b=[...a].sort((x,y)=>x-y);return b[b.length>>1]};
class Motion{
 constructor(opt){this.tune=Object.assign({},TUNE,opt||{});this.reset()}
 reset(){this.ref=null;this.buf=[];this.calib=0;this.steer=0;this.crouch=false;this.leg=1;this.rise=0;this.vel=0;this.air=false;this.lastJump=-9;this.hist=[];this.hand=0;this.handUp=false;this.seen=-9;this.t=null}
 // 取出需要的點；上半身或髖部看不清楚就回傳 null
 read(lm,aspect){
  if(!lm||lm.length<33)return null;
  const T=this.tune,vis=i=>(lm[i].visibility??1)>=T.minVis,m=(a,b)=>({x:(lm[a].x+lm[b].x)/2*aspect,y:(lm[a].y+lm[b].y)/2});
  if(![0,11,12].every(vis))return null;
  const sh=m(11,12),nose={x:lm[0].x*aspect,y:lm[0].y},hips=vis(23)&&vis(24)&&lm[23].y<1&&lm[24].y<1,hip=hips?m(23,24):null;
  const feet=hips&&vis(27)&&vis(28)&&lm[27].y<1.02&&lm[28].y<1.02,ank=feet?m(27,28):null;
  const w=Math.hypot((lm[11].x-lm[12].x)*aspect,lm[11].y-lm[12].y); // 肩寬
  // 靠近鏡頭時手腕常舉出畫面，手肘高過肩膀也算舉手
  const hands=[[15,13],[16,14]].filter(([a,b])=>(vis(a)&&lm[a].y<lm[0].y-.02)||((lm[b].visibility??1)>=T.minVis&&lm[b].y<sh.y-w*.25)).length;
  return{sh,nose,hip,ank,w,footY:feet?Math.max(lm[27].y,lm[28].y):null,torso:feet?Math.hypot(sh.x-hip.x,sh.y-hip.y):w*1.4,hands};
 }
 // 上半身模式的構圖：上方要留跳躍空間，下方要留蹲低空間
 frame(p){
  if(p.ank)return'';
  const hi=p.nose.y<.13,lo=p.sh.y+.42*p.torso>1.02;
  return hi&&lo||p.w>.62?'back':hi?'up':lo?'down':'';
 }
 // 每個影格呼叫一次；t 為秒。events 可能含 jump、crouchOn、crouchOff、hand、ready、lost
 update(lm,aspect,t){
  const T=this.tune,ev=[],dt=this.t===null?0:clamp(t-this.t,0,.25);let p=this.read(lm,aspect);
  if(p&&this.ref&&this.ref.full&&!p.hip)p=null;
  this.t=t;
  if(!p){
   if(this.seen>-9&&t-this.seen>T.lostSec){this.seen=-9;this.steer=0;if(this.crouch){this.crouch=false;ev.push('crouchOff')}this.hist=[];this.air=false;this.hand=0;this.handUp=false;ev.push('lost')}
   return this.out(ev,null);
  }
  this.seen=t;
  // 舉手：任一手高過鼻子並維持一段時間
  if(p.hands){this.hand+=dt;if(this.hand>=T.handSec&&!this.handUp){this.handUp=true;ev.push('hand')}}else{this.hand=0;this.handUp=false}
  if(!this.ref){this.calibrate(p,t,ev);return this.out(ev,p)}
  const R=this.ref,U=R.torso;
  // 轉向：肩膀中心相對校正位置的偏移，傾身和側移都算
  let s=(R.sx-p.sh.x)/U/T.steerFull;s=Math.abs(s)<T.steerDead?0:Math.sign(s)*(Math.abs(s)-T.steerDead)/(1-T.steerDead);
  s=clamp(s,-1,1);this.steer+=(s-this.steer)*(dt?1-Math.exp(-dt*22):1);
  const low=R.full?p.hip.y:(p.sh.y+p.nose.y)/2;
  // 身體高度與速度（取約 60ms 的差，避免單格雜訊）
  // 上半身模式取頭與肩之中變化較小的，聳肩或點頭不會誤判
  const rs=(R.sy-p.sh.y)/U,rn=(R.ny-p.nose.y)/U;
  this.rise=R.full?(R.hy-low)/U:rs*rn<=0?0:Math.abs(rs)<Math.abs(rn)?rs:rn;
  const H=this.hist;H.push({t,r:this.rise});while(H.length>2&&t-H[0].t>.6)H.shift();
  let o=H[0];for(const h of H)if(t-h.t>=.055)o=h;
  this.vel=t>o.t?(this.rise-o.r)/(t-o.t):0;
  // 跳躍：身體高過站姿且快速上升，全身模式腳也要離地
  const footRise=R.full&&p.footY!==null?(R.fy-p.footY)/U:null;
  if(!this.air&&this.rise>T.jumpRise&&this.vel>T.jumpVel&&(footRise===null||footRise>T.jumpFoot)&&t-this.lastJump>T.jumpCool){this.air=true;this.lastJump=t;ev.push('jump')}
  if(this.air&&(this.rise<.05||t-this.lastJump>1.2))this.air=false;
  // 蹲低：全身看腿長縮短，上半身看頭肩一起下降
  const drop=-this.rise;let on,off;
  if(R.full){if(p.ank)this.leg=(p.ank.y-p.hip.y)/R.leg;on=this.leg<T.crouchOn&&drop>T.crouchDrop;off=this.leg>T.crouchOff||drop<T.crouchDrop*.5}
  else{on=drop>T.upCrouchOn;off=drop<T.upCrouchOff}
  if(!this.crouch&&on&&!this.air&&this.vel<.6){this.crouch=true;ev.push('crouchOn')}
  else if(this.crouch&&off){this.crouch=false;ev.push('crouchOff')}
  // 站直不動時慢慢跟上位置變化（前後移動、鏡頭微動），不影響左右中心
  if(!this.crouch&&!this.air&&Math.abs(this.rise)<.07&&Math.abs(this.vel)<.25){const k=1-Math.exp(-dt/4);R.sy+=(p.sh.y-R.sy)*k;R.ny+=(p.nose.y-R.ny)*k;if(R.full){R.hy+=(p.hip.y-R.hy)*k;if(p.footY!==null)R.fy+=(p.footY-R.fy)*k}}
  return this.out(ev,p);
 }
 calibrate(p,t,ev){
  const T=this.tune,B=this.buf;
  if(p.hands||this.frame(p)){this.buf=[];this.calib=0;return} // 等手放下、構圖合適再校正
  B.push({t,p});
  while(B.length&&t-B[0].t>T.calibSec+.1)B.shift();
  const xs=B.map(b=>b.p.sh.x),ys=B.map(b=>b.p.sh.y),lim=T.calibMove*p.torso;
  if(Math.max(...xs)-Math.min(...xs)>lim||Math.max(...ys)-Math.min(...ys)>lim){this.buf=[{t,p}];this.calib=0;return}
  this.calib=clamp((t-B[0].t)/T.calibSec,0,1);
  if(this.calib<1||B.length<8)return;
  const F=B.filter(b=>b.p.ank),full=F.length>B.length*.7,A=full?F:B,g=f=>med(A.map(b=>f(b.p)));
  this.ref={full,sx:g(q=>q.sh.x),sy:g(q=>q.sh.y),ny:g(q=>q.nose.y),torso:g(q=>full?q.torso:q.w*1.4),hy:full?g(q=>q.hip.y):null,leg:full?g(q=>q.ank.y-q.hip.y):null,fy:full?g(q=>q.footY):null};
  this.buf=[];this.hist=[];ev.push('ready');
 }
 out(events,p){return{events,seen:!!p,feet:!!(p&&p.ank),ready:!!this.ref,full:!!(this.ref&&this.ref.full),frame:p&&!this.ref?this.frame(p):'',calib:this.calib,steer:this.steer,crouch:this.crouch,leg:this.leg,rise:this.rise,vel:this.vel,air:this.air,hand:clamp(this.hand/this.tune.handSec,0,1),p}}
}
root.Motion=Motion;root.MOTION_TUNE=TUNE;
})(typeof window==='undefined'?globalThis:window);
