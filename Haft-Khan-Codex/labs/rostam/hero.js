const mountArt=Object.fromEntries(Object.entries(__MOUNT__).map(([id,[w,h,ox,oy,url]])=>[id,{w,h,ox,oy,image:imageFrom(url)}]));
const MACE_DAMAGE=10,POWER_COST=60,POWER_DELAY=60;
let steed,noticeTime=0;
const heroClips=__HERO_SOUNDS__;
const buffers=new Map();
let heroSoundEnabled=!window.location?.search.includes("mute=1");
let audioContext,mix;
function enableHeroAudio(){
  const Context=window.AudioContext||window.webkitAudioContext;
  if(!heroSoundEnabled || !Context)return;
  if(!audioContext){
    audioContext=new Context();
    mix=audioContext.createGain();
    mix.connect(audioContext.destination);
    for(const [name,base64] of Object.entries(heroClips)){
      const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
      buffers.set(name,audioContext.decodeAudioData(bytes.buffer).catch(()=>null));
    }
  }
  if(audioContext.state==="suspended")audioContext.resume().catch(()=>{});
}
function cue(name,volume=1,rate=1,delay=0){
  if(!heroSoundEnabled || !audioContext)return;
  buffers.get(name).then(buffer=>{
    if(!buffer || !heroSoundEnabled)return;
    const source=audioContext.createBufferSource(),gain=audioContext.createGain();
    source.buffer=buffer;source.playbackRate.value=rate;gain.gain.value=volume;
    source.connect(gain).connect(mix);
    source.start(audioContext.currentTime+delay);
  });
}
function showSound(){
  const button=byId("heroSound");
  byId("soundLabel").textContent=heroSoundEnabled?"صدا روشن":"صدا خاموش";
  button.setAttribute("aria-pressed",String(heroSoundEnabled));
}
if(training){
  showSound();
  byId("heroSound").onclick=()=>{
    heroSoundEnabled=!heroSoundEnabled;
    enableHeroAudio();
    if(mix)mix.gain.value=heroSoundEnabled?1:0;
    showSound();
    cue("step",.34);
  };
}
function footfall(p){
  if(!p.grounded || p.transition || p.dodge || p.attack || p.land || !p.vx)return;
  p.stride+=Math.abs(p.x-p.oldX);
  if(p.stride<(p.riding?105:p.runTime>.42?96:72))return;
  p.stride=0;p.leftFoot=!p.leftFoot;
  cue(p.riding?"hoof":"step",p.riding?.35:.23,p.leftFoot?.94:1.04);
}
function initHero(){
  Object.assign(player,{stride:0,leftFoot:false,runTime:0,heading:1,jumps:0,airTime:0,guarding:false,guardTime:0,ball:null,
    power:0,powerWait:0,vigor:100,rest:0,transition:null,riding:false});
  steed=null;noticeTime=0;byId("feedback").hidden=true;
  stats.damage=0;
  refreshHero();
}
function feedback(text){
  byId("feedback").hidden=false;byId("feedback").textContent=text;noticeTime=1.45;
}
function refreshHero(){
  const p=player,n=Math.floor(p.vigor);
  const write=(id,value)=>{if(byId(id).textContent!==value)byId(id).textContent=value};
  if(byId("vigor").value!==n)byId("vigor").value=n;
  write("remaining",faNumber(n));
  write("powerState",p.powerWait>0?"سهمگین · "+faNumber(Math.ceil(p.powerWait))+" ثانیه":n<POWER_COST?"نیاز به ۶۰ توان":"سهمگین آماده");
  write("mountText",p.riding?"پیاده شو":"سواری");
}
function heroInput(action){
  enableHeroAudio();
  const p=player;
  if(!p || p.transition || p.power || p.guarding)return false;
  const skill=currentSkill();
  const free=skill==="done" || skill==="free";
  if(action==="mount"){
    if(!free && !["mount","ride","dismount"].includes(skill)){feedback("سواری را در درس‌های آخر یا تمرین آزاد امتحان کن.");return false}
    if(!p.grounded || p.dodge || p.attack || p.stagger || success)return false;
    if(Math.abs(p.y-groundAt(p.x))>3){feedback("برای سواری از سکو پایین بیا.");return false}
    if(skill==="ride" && p.riding){feedback("اول با رخش کمی بتاز.");return false}
    p.transition={time:0,boarding:!p.riding};
    p.jumpBuffer=p.attackBuffer=p.dodgeBuffer=p.vx=0;
    p.heading=p.face;
    if(!p.riding){
      cue("neigh",.38);
      if(!steed || Math.abs(steed.x-p.x)>viewWidth*.65)steed={x:p.x-p.face*(viewWidth*.62+120),face:p.face};
      steed.face=p.face;
      p.transition.start=steed.x;
    }
    return false;
  }
  if(p.riding && !["jump","left","right"].includes(action)){
    feedback("برای این حرکت، از رخش پیاده شو.");return false;
  }
  if(action==="power"){
    if(!free && skill!=="power"){feedback("ضربهٔ سهمگین را در درس خودش یا تمرین آزاد بزن.");return false}
    if(p.powerWait>0){feedback(faNumber(Math.ceil(p.powerWait))+" ثانیه تا ضربهٔ بعدی");return false}
    if(p.vigor<POWER_COST){feedback("برای این ضربه ۶۰ توان لازم داری.");return false}
    if(!p.grounded || p.dodge || p.attack || p.stagger)return false;
    if(!free && (!dummy || !inHeavyRange(p,dummy))){feedback("کمی نزدیک‌تر و رو به آدمک بایست.");return false}
    cue("battle",.69,.95);
    cue("swish",.33,.81,.29);
    p.power=STEP;p.powerWait=POWER_DELAY;p.vigor-=POWER_COST;p.rest=2;
    p.attackBuffer=p.dodgeBuffer=p.jumpBuffer=p.vx=0;
    return false;
  }
  return true;
}
function inHeavyRange(p,d){
  const dx=(d.x-p.x)*p.face;
  return dx>=-9 && dx<175 && Math.abs(groundAt(d.x)-p.y)<110;
}
function hitDummy(d,kind){
  const amount=MACE_DAMAGE*(kind==="power"?10:1);
  cue("impact",kind==="power"?.72:.51,kind==="power"?.78:1);
  if(kind==="power")cue("smash",.34);
  stats.damage+=amount;
  d.damage=(d.damage||0)+amount;
  d.flash=kind==="power"?.52:.27;
  feedback(faNumber(amount)+" امتیاز ضربه");
  practiceHit(d,kind);
}
// The padded practice ball travels towards the raised guard. A miss is harmless.
function updateBall(p,dt){
  const ball=p.ball;
  if(!ball)return;
  ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;
  if(ball.blocked)ball.vy+=680*dt;
  else if((ball.x-p.x)*ball.side<=84){
    if(p.guarding && p.face===ball.side && Math.abs(ball.y-(p.y-68))<48){
      ball.blocked=true;
      ball.vx=ball.side*310;ball.vy=-220;
      impact(ball.x,ball.y,"#b6ffff",14);
      cue("shield",.42);
    }else p.ball=null;
  }
  if((ball.life-=dt)<=0)p.ball=null;
}
function drawBall(p){
  const b=p.ball;
  if(!b)return;
  ctx.save();
  ctx.globalAlpha=Math.min(1,b.life*5);
  ctx.translate(b.x,b.y);ctx.rotate(b.x/32);
  ellipse(0,0,14,14,"#432827");
  ellipse(0,0,12,12,"#d86f29");
  ellipse(-3,-3,8,7,"#ffb447");
  path([[-11,-5],[-5,0],[0,2],[5,0],[11,-5]],null,"#fff0aa",3);
  ctx.restore();
}
function updateHero(p,dt,steer){
  if(noticeTime>0 && (noticeTime-=dt)<=0)byId("feedback").hidden=true;
  p.powerWait=p.powerWait<=dt+1e-9?0:p.powerWait-dt;
  p.rest=Math.max(0,p.rest-dt);
  if(p.transition){
    const tr=p.transition;
    tr.time+=dt;
    if(tr.boarding)steed.x=lerp(tr.start,p.x,Math.min(1,tr.time/.7));
    if(tr.time>=(tr.boarding?1.26:.56)){
      p.riding=tr.boarding;p.transition=null;
      if(p.riding)steed=null;
      else {steed={x:p.x-p.face*120,face:p.face};cue("land",.37)}
    }
  }
  p.guarding=held("guard") && !p.riding && !p.transition && p.grounded && !p.attack && !p.power && !p.dodge && !p.stagger && p.vigor>0;
  if(p.guarding){
    if(!p.guardTime){
      if(currentSkill()==="guard" && !success){
        p.ball={x:p.x+p.face*344,y:p.y-68,side:p.face,vx:-400*p.face,vy:0,life:1.28,blocked:false};
        cue("swish",.23);
      }else cue("shield",.42);
      p.jumpBuffer=p.attackBuffer=p.dodgeBuffer=0;
    }
    p.guardTime+=dt;p.rest=.7;
    p.vigor=Math.max(0,p.vigor-9*dt);
  }else{
    p.guardTime=0;
    if(!p.rest)p.vigor=Math.min(100,p.vigor+10*dt);
  }
  updateBall(p,dt);
  if(p.power){
    const old=p.power;
    p.power+=dt;
    if(old<.46 && p.power>=.46){
      impact(p.x+p.face*95,p.y-4,"#ffca65",32);
      if(dummy && inHeavyRange(p,dummy))hitDummy(dummy,"power");
    }
    if(p.power>=.92)p.power=0;
  }
  p.runTime=steer && steer===p.face && !p.power && !p.attack && !p.dodge && !p.transition && !p.guarding ? p.runTime+dt:0;
  refreshHero();
}
function drawPose(a,x,y,face,scale=1){
  if(!a?.image.naturalWidth)return;
  ctx.save();ctx.translate(x,y);ctx.scale(face*scale,scale);
  ctx.drawImage(a.image,-a.ox,-a.oy,a.w,a.h);ctx.restore();
}
function drawWaitingHorse(){
  if(!steed || player.transition)return;
  const {x,face}=steed,y=groundAt(x);
  drawOnSlope(x,true,()=>{
    ellipse(x,y,74,7,"#0a1a2480");drawPose(mountArt.horse0,x,y,face,1.3);
  });
}
function drawRider(p,x,y){
  const tr=p.transition;
  const facing=p.heading<0?-1:1;
  const running=Math.abs(p.vx)>30;
  const index=Math.floor(p.cycle*4);
  const turn=p.face!==p.heading && p.grounded;
  const horsePose=turn?"horseTurn"+(Math.abs(p.heading)<.24?3:Math.abs(p.heading)<.7?2:1):
    !p.grounded?(p.vy<-280?"horse3":p.vy>150?"horse5":"horse4"):running?"horseRun"+index:"horse0";
  const progress=tr?clamp((tr.time-(tr.boarding?.7:0))/.56,0,1):1;
  const rise=tr && !tr.boarding?1-progress:progress;
  const hx=tr?.boarding?steed.x:x-facing*(1-rise)*120;
  const hy=tr?groundAt(hx):y;
  const arriving=tr?.boarding && tr.time<.7;
  const pose=arriving?"horseRun"+Math.floor(tr.time*12)%4:horsePose;
  ellipse(hx,groundAt(hx)+2,72,8,"#0a1a2480");
  drawPose(mountArt[pose],hx,hy,facing,1.3);
  if(rise<.77){
    drawPose(poses[rise<.12?"idle":"climb"],x+facing*12*rise,y-rise*79,facing);
    return;
  }
  const bob=running?[0,5,0,-4][index]:0;
  const seat=turn?54:!p.grounded?46:running?42+bob:53;
  drawPose(poses.rider,x-6*facing,y-seat-(1-rise)*22,facing);
}
function drawHeroEffects(p,x,y){
  if(p.guarding){
    ctx.save();ctx.translate(x,y-68);ctx.scale(p.face,1);
    ctx.beginPath();ctx.arc(4,0,70,-1.23,1.23);
    ctx.lineWidth=5;ctx.strokeStyle="#b6ffff";ctx.stroke();
    ctx.fillStyle="#8eecff4d";ctx.fill();ctx.restore();
  }
  if(p.power){
    ctx.save();ctx.translate(x,y);ctx.scale(p.face,1);
    if(p.power<.46){
      const size=12+29*p.power;
      ellipse(-44,-125,size,size,"#ffe39a73");
    }else{
      const k=(p.power-.46)/.46;
      ctx.globalAlpha=1-k;ctx.strokeStyle="#ffdf88";ctx.lineWidth=7;
      ctx.beginPath();ctx.arc(0,-56,95,-1.93,.48);ctx.stroke();
      for(let j=0;j<2;j++){
        ctx.beginPath();ctx.ellipse(94,-3,25+k*(135-j*40),9+k*18,0,0,Math.PI*2);ctx.stroke();
      }
    }
    ctx.restore();
  }
}
