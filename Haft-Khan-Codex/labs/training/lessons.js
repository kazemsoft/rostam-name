// Both actors report the result of a physics step, never a raw key press.
const practicePlatforms=[720,2180,3730,6020,7620,9500,11200,13280,14500].map(x=>({x,w:148,y:groundAt(x+74)-59}));
const lessons=horse?["move","run","jump","double","dodge","hit","air","stomp"]:["move","run","jump","double","dodge","hit","air","guard","power","mount","ride","dismount"];
const faNumber=n=>n.toLocaleString("fa-IR");
const padName=pad=>pad.dataset.input||pad.dataset.control;
let lesson=0,success=0,touch=handheld();
let leftWalk=0,rightWalk=0,sprint=0,wasAir=false,wasDodging=false,wasStriking=false;
let target=null,retryAfter=0,displayKey="",freePlay=false,wasDouble=false;
let freeTargets=[];
const grounded=()=>horse?!!player.floor:player.grounded;
const currentSkill=()=>freePlay?"free":lessons[lesson]||"done";
const attackKey=horse?"kick":"attack";
const attackLabel=horse?"لگد":"ضربه";
const prompts={
  move:["حرکت","به چپ و راست حرکت کن.",["left","right"],"با دو پیکان پایین صفحه، به چپ و راست برو."],
  left:["حرکت به چپ","حالا کمی به چپ برو.",["left"]],
  right:["حرکت به راست","حالا کمی به راست برو.",["right"]],
  run:[horse?"تاختن":"دویدن",horse?"یکی از جهت‌ها را نگه دار تا رخش بتازد.":"یکی از جهت‌ها را نگه دار تا رستم بدود.",["left","right"]],
  jump:["پرش","یک بار کلید فاصله را بزن.",["jump"],"یک بار دکمهٔ پرش را بزن."],
  double:["پرش دوگانه","فاصله را نگه دار یا دو بار بزن.",["jump","jump"],"پرش را نگه دار یا دو بار بزن."],
  dodge:["جاخالی","روی زمین، شیفت را بزن تا سریع کنار بروی.",["dodge"],"روی زمین، دکمهٔ جاخالی را بزن."],
  hit:[horse?"لگد با دو سم":"ضربه با گرز",horse?"رو به جعبه بایست و لگد بزن.":"رو به آدمک بایست و با گرز ضربه بزن.",[attackKey]],
  air:[horse?"لگد هوایی":"ضربهٔ هوایی","اول بپر، سپس در هوا "+attackLabel+" بزن.",["jump",attackKey]],
  stomp:["ضربهٔ فرود","به سوی جعبه بپر و روی آن فرود بیا. لگد نزن.",["jump"]],
  guard:["دفاع","کلید دفاع را نگه دار تا توپ را برگردانی.",["guard"],"دکمهٔ دفاع را نگه دار تا توپ را برگردانی."],
  power:["ضربهٔ سهمگین","گرز را با ده برابر نیرو فرود بیاور. هزینهٔ ضربه ۶۰ توان است.",["power"],"دکمهٔ صاعقه را بزن. این ضربه ۶۰ توان می‌گیرد."],
  mount:["سوار شدن","رخش را صدا بزن و سوار شو.",["mount"],"روی زمین دکمهٔ سواری را بزن تا رخش بیاید."],
  ride:["سواری","یکی از جهت‌ها را نگه دار تا با رخش بتازی.",["left","right"]],
  dismount:["پیاده شدن","روی زمین، دوباره کلید سواری را بزن.",["mount"],"روی زمین، دکمهٔ پیاده شدن را بزن."],
  done:["آفرین!","همهٔ حرکت‌ها را یاد گرفتی. حالا آزادانه تمرین کن.",[]],
  free:["تمرین آزاد","هرقدر می‌خواهی حرکت‌ها را تمرین کن.",[]],
  good:["آفرین!","حرکت را درست انجام دادی.",[]]
};
const keyboardGuide=[
  ["left","←","چپ"],["right","→","راست"],["jump","Space","پرش"],
  ["dodge","Shift","جاخالی"],[attackKey,"X",horse?"لگد":"گرز"],
  ...horse?[]:[["guard","C","دفاع"],["power","Q","ضربهٔ سهمگین"],["mount","E","سواری"]]
];
function beginLessons(){
  lesson=0;success=retryAfter=sprint=leftWalk=rightWalk=0;
  freePlay=wasAir=wasDodging=wasStriking=wasDouble=false;
  displayKey="";target=null;freeTargets=[];
  if(horse)obstacles=[];else dummy=null;
  stage.dataset.air="false";
  cameraY=groundAt(player.x);
  camera=clamp(player.x-viewWidth/2,0,W-viewWidth);
  byId("practiceTitle").textContent=horse?"تمرینگاه رخش":"تمرینگاه رستم";
  renderLesson();
}
function renderLesson(){
  let key=success?"good":currentSkill();
  if(key==="move")key=leftWalk>=55?"right":rightWalk>=55?"left":"move";
  let [title,line,pads,mobile]=prompts[key];
  if(touch && mobile)line=mobile;
  if(touch && key==="air"){
    if(grounded()){
      pads=["jump"];
      line="اول بپر، بعد در هوا "+attackLabel+" بزن.";
    }else{
      pads=[attackKey];line="حالا در هوا "+attackLabel+" بزن!";
    }
  }
  const dx=target?target.x-player.x:0;
  if((key==="hit" || key==="power") && target && (Math.abs(dx)>115 || dx*player.face<0)){
    const side=dx>0?"راست":"چپ";
    line="به "+side+" برو و به "+(horse?"جعبه":"آدمک")+" نزدیک شو.";
    pads=[dx>0?"right":"left"];
  }
  if(key==="stomp" && target && !grounded()){
    line="بگذار سم‌های رخش روی جعبه فرود بیاید.";
    pads=[];
  }else if(key==="stomp" && target){
    const sign=dx>0?"right":"left";
    pads=[sign,"jump"];
    if(Math.abs(dx)<165){
      line="کمی از جعبه فاصله بگیر، بعد به سویش بپر.";
      pads=[dx>0?"left":"right"];
    }
  }
  if(key==="power" && pads[0]==="power" && !horse && player.powerWait>0){
    line="ضربه هر ۶۰ ثانیه آماده می‌شود.";
  }
  const stamp=[key,line,...pads,touch,lesson,player.riding].join("|");
  if(stamp===displayKey)return;
  displayKey=stamp;
  const completed=Math.min(lessons.length,lesson+Number(!!success));
  const finished=freePlay||lesson===lessons.length;
  byId("counter").textContent=finished?"تمرین آزاد":faNumber(Math.min(lesson+1,lessons.length))+" از "+faNumber(lessons.length);
  byId("steps").innerHTML=freePlay?"":lessons.map((_,i)=>'<i class="'+(i<completed?"passed":i===lesson?"here":"")+'"></i>').join("");
  byId("skill").textContent=title;
  byId("instruction").textContent=line;
  byId("keys").innerHTML=handheld()?"":keyboardGuide.map(([action,keycap,label])=>{
    const active=pads.includes(action);
    if(action==="mount" && player.riding)label="پیاده شدن";
    return '<span class="'+(active?"suggest":"")+'"><kbd>'+keycap+'</kbd>'+label+'</span>';
  }).join("");
  byId("free").textContent=finished?"آموزش گام‌به‌گام":"تمرین آزاد";
  stage.dataset.coach=success||key==="done"?"success":key;
  for(const pad of controls)pad.classList.toggle("suggest",pads.includes(padName(pad)));
}
function passed(){
  if(!success && lessons[lesson] && !freePlay){
    success=.86;
    renderLesson();
  }
}
function spawnTarget(){
  const distance=currentSkill()==="stomp"?285:200;
  let side=player.face;
  if(player.x+side*distance<160 || player.x+side*distance>W-160)side=-side;
  const x=player.x+side*distance;
  if(horse){
    target={id:"crate",x,y:0,w:58,h:52,hp:1,max:1,flash:0};
    obstacles=[target];
  }else{
    target=dummy={x,phase:"wait",face:-side,flash:0};
  }
}
// In free play, markers stay in the world and never follow or attack the player.
function freeTargetsAtRest(){
  if(!freeTargets.length){
    const places=[310,1160,2240,3050,4180,4870,5700,6550,7300,8400,9200,10320,11360,12120,12920,13950,14800];
    freeTargets=places.filter(x=>Math.abs(player.x-x)>150).map((x,i)=>{
      if(!horse)return {x,phase:"wait",face:-1,flash:0};
      const log=i%3===0;
      return {id:"practice"+i,kind:log?"log":"crate",x,y:0,w:log?124:58,h:log?45:52,hp:1,max:1,flash:0};
    });
    if(horse)obstacles=freeTargets;
    target=null;
  }
  if(!horse)dummy=freeTargets.reduce((a,b)=>Math.abs(a.x-player.x)<Math.abs(b.x-player.x)?a:b);
}
function practiceHit(object,kind){
  if(object!==target || success)return;
  const skill=currentSkill();
  if(skill==="hit" && (kind==="ground" || (kind==="attack" && grounded())))passed();
  else if(skill==="stomp" && kind==="stomp")passed();
  else if(skill==="power" && kind==="power")passed();
  else if(horse && !object.hp)retryAfter=.7;
}
function teach(dt){
  const p=player,air=!grounded(),dodging=p.dodge>0;
  const striking=horse?kickActive(p):p.attack>=.21 && p.attack<=.35;
  const skill=currentSkill();
  if(air!==wasAir)stage.dataset.air=String(air);
  if(success>0){
    success=Math.max(0,success-dt);
    if(!success){
      lesson++;
      if(horse)obstacles=[];else dummy=null;
      target=null;retryAfter=0;
    }
  }else if(skill==="move" && !air && !dodging && !striking){
    if(moveInput()<0)leftWalk+=Math.max(0,p.oldX-p.x);
    if(moveInput()>0)rightWalk+=Math.max(0,p.x-p.oldX);
    if(leftWalk>=55 && rightWalk>=55)passed();
  }else if(skill==="run" || skill==="ride"){
    sprint=!air && p.runTime>=.42 && Math.abs(p.vx)>330?sprint+dt:0;
    if(sprint>.35)passed();
  }else if(skill==="jump" && air && !wasAir && p.vy<0)passed();
  else if(skill==="double" && p.jumps===2 && !wasDouble)passed();
  else if(skill==="dodge" && dodging && !wasDodging)passed();
  else if(skill==="air" && air && striking && !wasStriking && (horse?p.kickAir:p.airSwing))passed();
  else if(skill==="guard" && p.ball?.blocked)passed();
  else if(skill==="mount" && p.riding && !p.transition)passed();
  else if(skill==="dismount" && !p.riding && !p.transition)passed();
  wasDouble=p.jumps===2;
  wasAir=air;wasDodging=dodging;wasStriking=striking;
  if(freePlay || lesson===lessons.length)freeTargetsAtRest();
  else if(!success && ["hit","power","stomp"].includes(currentSkill())){
    retryAfter=Math.max(0,retryAfter-dt);
    if(!air && !retryAfter && (!target || (horse && !target.hp) || Math.abs(target.x-p.x)>viewWidth*.46))spawnTarget();
  }
  renderLesson();
}
if(training){
  const hosted=window.parent!==window && window.name==="haftKhanPractice";
  if(hosted){
    const gesture=()=>window.parent.postMessage("practiceGesture","*");
    document.addEventListener("pointerup",gesture,{once:true,capture:true});
    document.addEventListener("keydown",gesture,{once:true,capture:true});
  }else playScreen.arm();
  byId("changeHero").onclick=event=>{
    const muted=horse?!soundEnabled:!heroSoundEnabled;
    if(hosted){
      event.preventDefault();
      window.parent.postMessage({type:"leavePractice",muted},"*");
      return;
    }
    event.currentTarget.href="../menu/index.html"+(muted?"?mute=1":"")+"#training";
  };
  byId("restart").onclick=()=>{reset();byId("restart").blur()};
  byId("free").onclick=()=>{
    if(freePlay||lesson===lessons.length)reset();
    else{freePlay=true;success=0;renderLesson()}
    byId("free").blur();
  };
  function setInterface(isTouch){
    if(isTouch===touch)return;
    touch=isTouch;
    if(player)renderLesson();
  }
  window.addEventListener("keydown",event=>{
    if(rotateBlocked)return;
    if(keyMap[event.code])setInterface(handheld());
    if(event.code==="Escape")byId("changeHero").click();
  });
  for(const button of controls){
    button.addEventListener("pointerdown",()=>setInterface(handheld()));
  }
  compactView?.addEventListener("change",()=>{displayKey="";setInterface(handheld())});
  byId("turnBack").textContent="انتخاب شخصیت";
  const requireLandscape=landscapeGate(blocked=>{
    lastFrame=accumulator=0;
    if(blocked){
      if(horse){clearInputs();silence()}
      else clearControls();
      if(player){
        player.jumpBuffer=player.dodgeBuffer=0;
        if(horse)player.kickBuffer=0;
        else player.attackBuffer=0;
      }
    }
    if(!horse && mix)mix.gain.value=blocked || !heroSoundEnabled?0:1;
  },()=>byId("changeHero").click());
  requireLandscape(true);
}
function resizePractice(){
  const density=Math.min(2,window.devicePixelRatio || 1);
  canvas.width=Math.max(1,Math.round(stage.clientWidth*density));
  canvas.height=Math.max(1,Math.round(stage.clientHeight*density));
  renderScale=Math.min(canvas.height/650,canvas.width/785);
  wide=viewWidth=canvas.width/renderScale;
  camera=clamp(player.x-viewWidth*.5,0,W-viewWidth);
}
function drawPractice(elapsed){
  const height=canvas.height/renderScale;
  const ease=1-Math.exp(-elapsed*9);
  camera=lerp(camera,clamp(player.x-viewWidth*.5,0,W-viewWidth),ease);
  cameraY=lerp(cameraY,Math.min(groundAt(player.x),player.y+100),ease);
  ctx.setTransform(renderScale,0,0,renderScale,0,0);
  drawValley(height);
  ctx.translate(-camera,height*.76-cameraY);
  drawTrail();
  if(!horse){
    for(const ledge of practicePlatforms)drawPlatform(ledge);
    drawWaitingHorse();
  }
  for(const item of freeTargets){
    if(Math.abs(item.x-player.x)>viewWidth*.6+130)continue;
    if(horse){
      if(item.kind==="log")drawObstacle(item);
      else drawCrate(item);
    }else drawDummy(item);
  }
  if(target){
    if(horse)drawCrate(target);else drawDummy();
    if(!success && !freePlay && lessons[lesson] && !retryAfter){
      const x=target.x,y=groundAt(x)-(horse?80:150)+5*Math.sin(worldTime*5);
      path([[x-17,y-13],[x,y],[x+17,y-13]],null,"#3c281c",12);
      path([[x-17,y-13],[x,y],[x+17,y-13]],null,"#ffda79",6);
    }
  }
  const alpha=clamp(accumulator/STEP,0,1);
  drawOnSlope(player.x,grounded(),()=>horse?drawHorse(alpha):drawPlayer(alpha));
  if(!horse)drawBall(player);
  drawEffects();drawNearLayer(height);
}
