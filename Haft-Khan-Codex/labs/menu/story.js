const comic=$("#comic"),battle=$("#battle"),spread=$("#spread");
const names=["پیش‌درآمد","خان اول","خان دوم","خان سوم","خان چهارم","خان پنجم","خان ششم","خان هفتم"];
const adventure=__ADVENTURE__;
const voice=$("#narrator");
let followingVoice=false,stalled=0;
let sequence=[],cursor=0,mode="",running=false,timer=0,lastTick=0,elapsed=0;
let game=null,battleState="";
let resumeStory=false;
const requireLandscape=landscapeGate(blocked=>{
  if(blocked){
    resumeStory=running;
    if(running)setPlaying(false);
    if(battleState==="playing")tellGame("pause");
  }else{
    if(resumeStory && !comic.hidden && !document.hidden)setPlaying(true);
    resumeStory=false;
    if(battleState==="playing"){
      if(document.hidden)pauseGame();
      else tellGame("resume");
    }
  }
},()=>{
  resumeStory=false;
  setPlaying(false);stopVoice();comic.hidden=true;
  journey.hidden=true;toMenu();
});
function art(element,n){
  element.dataset.sheet=Math.floor(n/9);
  element.style.backgroundPosition=(n%3*50)+"% "+(Math.floor(n/3)%3*50)+"%";
}
function library(){
  show("هفت‌خان رستم","دفتر شاهنامه","");
  $("#links").className="library";
  chapters.forEach((chapter,i)=>{
    const button=document.createElement("button"),thumb=document.createElement("span");
    thumb.className="thumb";art(thumb,chapter.start);
    const label=document.createElement("span"),tag=document.createElement("small");
    tag.textContent=names[i];label.append(tag,chapter.title);button.append(thumb,label);
    button.onclick=()=>story([i],false);
    $("#links").append(button);
  });
}
function story(indices,play){
  const frames=indices.flatMap(i=>chapters[i].frames.map(([line,speaker],j)=>({
    line,speaker,chapter:i,image:chapters[i].start+j,clip:chapters[i].narration?.[j],
    duration:Math.min(8500,Math.max(5000,1800+line.split(/\s+/).length*350))
  })));
  openComic(frames,play?"campaign":"library");
}
function endingStory(){
  game=null;$("#arena").replaceChildren();battle.hidden=true;battleState="";
  const frames=chapters[1].ending.map(([line,speaker],j)=>({
    line,speaker,chapter:1,image:27+j,clip:chapters[1].endingNarration[j],duration:[8500,7830,10000][j]
  }));
  openComic(frames,"ending");
}
function openComic(frames,kind){
  popup.close();home.inert=true;comic.hidden=false;
  mode=kind;sequence=frames;
  $("#timeline").replaceChildren(...sequence.map(()=>{
    const b=document.createElement("b");b.append(document.createElement("i"));return b;
  }));
  $("#leave").textContent=mode==="library"?"فهرست":mode==="campaign"?"انتخاب خان":"منوی اصلی";
  $("#skip").textContent=mode==="ending"?"نتیجهٔ نبرد":mode==="campaign"?"رد کردن داستان":"منوی اصلی";
  $("#storySound").hidden=!sequence.some(frame=>frame.clip);
  showFrame(0);setPlaying(true);
  $("#auto").focus({preventScroll:true});
}
function playVoice(){
  if(!followingVoice || voice.ended)return;
  stalled=0;
  // Rapid navigation can abort a pending play request. Only the current clip drives the clock.
  voice.play().catch(()=>{});
}
function stopVoice(){
  voice.pause();
  followingVoice=false;
}
voice.addEventListener("loadedmetadata",()=>{
  if(!followingVoice || !Number.isFinite(voice.duration) || voice.duration<=0)return;
  sequence[cursor].duration=voice.duration*1000;
  spread.style.setProperty("--duration",sequence[cursor].duration+"ms");
});
function showFrame(index){
  if(index<0)return;
  if(index>=sequence.length){leaveComic(mode==="ending"?"result":mode==="campaign"?"battle":"library");return}
  stopVoice();
  cursor=index;elapsed=0;lastTick=performance.now();
  const frame=sequence[cursor],prior=sequence[cursor-1];
  const single=!prior || prior.chapter!==frame.chapter || frame.image%3===0;
  $("#part").textContent=names[frame.chapter];
  $("#chapterTitle").textContent=mode==="ending"?"سپیده‌دم در بیشه":chapters[frame.chapter].title;
  $("#counter").textContent=fa(cursor+1)+" از "+fa(sequence.length);
  $("#prev").disabled=cursor===0;
  $("#next").textContent=cursor===sequence.length-1?(mode==="ending"?"نتیجهٔ نبرد":mode==="campaign"?"ورود به نبرد":"فهرست"):"قاب بعدی";
  $("#caption").textContent=frame.line;
  $("#role").textContent=frame.speaker||"راوی";
  $("#words").classList.toggle("dialogue",!!frame.speaker);
  spread.classList.toggle("single",single);
  $("#previousArt").hidden=single;
  if(!single)art($("#previousArt div"),prior.image);
  art($("#currentArt div"),frame.image);
  spread.style.setProperty("--duration",frame.duration+"ms");
  spread.classList.remove("reveal");void spread.offsetWidth;spread.classList.add("reveal");
  all("#timeline i").forEach((el,i)=>el.style.transform="scaleX("+(i<cursor?1:0)+")");
  if(frame.clip){
    followingVoice=true;
    voice.src=frame.clip;
    if(running)playVoice();
  }
}
function tickStory(now){
  if(!running)return;
  const delta=Math.max(0,now-lastTick);lastTick=now;
  if(followingVoice){
    const position=voice.currentTime*1000;
    stalled=position===elapsed?stalled+delta:0;
    elapsed=position;
    // Keep silent reading available if the browser blocks playback or decoding stalls.
    if(voice.error || (!voice.ended && (voice.paused || stalled>2500)))stopVoice();
  }else elapsed+=delta;
  const fraction=elapsed/sequence[cursor].duration;
  $("#timeline").children[cursor].firstChild.style.transform="scaleX("+Math.min(1,fraction)+")";
  if(followingVoice?voice.ended:fraction>=1)showFrame(cursor+1);
  if(running)timer=requestAnimationFrame(tickStory);
}
function setPlaying(value){
  cancelAnimationFrame(timer);running=value;
  $("#auto").textContent=running?"مکث":"پخش";
  comic.classList.toggle("stopped",!running);
  lastTick=performance.now();
  if(running){playVoice();timer=requestAnimationFrame(tickStory)}
  else voice.pause();
}
function leaveComic(destination){
  setPlaying(false);stopVoice();comic.hidden=true;
  if(destination==="battle")return launch();
  if(destination==="journey")return chooseJourney();
  if(destination==="result")return result(true);
  home.inert=false;
  if(destination==="library")library();
  else $("#begin").focus({preventScroll:true});
}
$("#auto").onclick=()=>setPlaying(!running);
$("#next").onclick=()=>showFrame(cursor+1);
$("#prev").onclick=()=>showFrame(cursor-1);
$("#skip").onclick=()=>leaveComic(mode==="ending"?"result":mode==="campaign"?"battle":"home");
$("#leave").onclick=()=>leaveComic(mode==="library"?"library":mode==="campaign"?"journey":"home");
$("#begin").onclick=chooseJourney;
$("#stories").onclick=library;
let startTouch;
spread.addEventListener("touchstart",e=>{startTouch=e.touches[0].clientX},{passive:true});
spread.addEventListener("touchend",e=>{
  const delta=e.changedTouches[0].clientX-startTouch;
  if(Math.abs(delta)>45)showFrame(cursor+Math.sign(delta));
});
function tellGame(cmd){game?.contentWindow.postMessage(cmd,"*")}
const victory=$("#victory");
function stopVictory(){
  victory.pause();victory.currentTime=0;
  $("#awards").hidden=true;
  popup.classList.remove("victory","warning");
}
function launch(){
  requireLandscape(true);
  stopVictory();
  popup.close();home.inert=true;
  battleState="loading";battle.hidden=false;
  $("#pauseBattle").disabled=true;
  game=document.createElement("iframe");game.title="نبرد رخش و شیر";
  game.srcdoc=adventure;
  $("#arena").replaceChildren(game);
}
function toMenu(){
  playScreen.cancel();
  stopVictory();
  battleState="";requireLandscape(false);
  game=null;$("#arena").replaceChildren();
  popup.close();battle.hidden=true;home.inert=false;
  $("#begin").focus({preventScroll:true});
}
function fight(){
  popup.classList.remove("warning");
  popup.close();battleState="playing";
  if(!rotateBlocked){tellGame("resume");game.contentWindow.focus()}
}
function pauseGame(){
  if(battleState!=="playing")return;
  battleState="paused";tellGame("pause");
  show("خان اول","توقف بازی","");action("ادامهٔ بازی",fight,true);
  action("شروع دوباره",launch);action("منوی اصلی",toMenu);
}
function result(won,reason){
  battleState="result";
  if(won){
    popup.classList.add("victory");
    showAwards();
    if(sound){victory.volume=.72;victory.currentTime=0;victory.play().catch(()=>{});}
  }
  show(won?"پیروزی رخش":"خان اول",won?"خان اول با موفقیت پایان پذیرفت":reason,won?"":"پیش از شکستن حصار به شیر برس. برای پرتگاه‌های پهن پرش را نگه دار. پس از چشمک شیر دوباره لگد بزن.");
  action("بازی دوباره",launch,!won);action("انتخاب خان",chooseJourney,won);
}
$("#exitBattle").onclick=toMenu;
$("#pauseBattle").onclick=pauseGame;
popup.addEventListener("close",()=>{
  if(popup.open)return;
  if(battleState==="paused" || battleState==="ready")fight();
  else if(battleState==="result")toMenu();
});
window.addEventListener("message",e=>{
  if(!game || e.source!==game.contentWindow)return;
  if(e.data==="ready" && battleState==="loading"){
    battleState="ready";$("#pauseBattle").disabled=false;
    if(!sound)tellGame("mute");
    popup.classList.add("warning");
    show("هشدار","شیر در حال دویدن به سمت رستم است","به چپ بتاز و پیش از شکستن حصار جلوی شیر را بگیر. کنار یک پیکان بپر و کنار دو پیکان، پرش را نگه دار.");
    action("آغاز نبرد",fight,true);action("منوی اصلی",toMenu);
    $("#links button").focus({preventScroll:true});
  }else if(e.data==="soundOn" || e.data==="soundOff")setSound(e.data==="soundOn");
  else if(e.data==="pause")pauseGame();
  else if(e.data==="guardLost")result(false,"شیر به رستم رسید");
  else if(e.data==="horseLost")result(false,"رخش خسته شد");
  else if(e.data?.type==="sunrise" && battleState==="playing"){
    const {guard,horseLife,fenceLife,falls}=e.data;
    saveRun(selected,[true,guard===2,fenceLife===2,horseLife===3,falls===0]);
    endingStory();
  }
});
document.addEventListener("visibilitychange",()=>{
  if(!document.hidden)return;
  if(!comic.hidden)setPlaying(false);
  pauseGame();
});
document.addEventListener("keydown",event=>{
  if(rotateBlocked || popup.open)return;
  if(!comic.hidden){
    const command={ArrowLeft:"#next",ArrowRight:"#prev",Escape:"#leave",Space:"#auto"}[event.code];
    if(command){event.preventDefault();if(!event.repeat)$(command).click()}
  }else if(!battle.hidden && event.code==="Escape")pauseGame();
});
