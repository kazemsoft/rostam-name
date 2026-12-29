// A nonzero best score also records completion. Index zero is the prologue.
const journey=$("#journey"),route=$("#route");
const scoreKey="haft-khan.best.v1";
const playable=new Map([[1,()=>story([0,1],true)]]);
const covers=[null,5,6,9,12,17,19,23];
const challenges=["پیروزی","سلامت رستم","سلامت حصار","جان کامل رخش","بدون سقوط"];
let selected=1,lastRun=[],best=chapters.map(()=>0);
function storageWarning(){
  $("#saveWarning").hidden=false;
}
function readProgress(){
  try{
    const saved=JSON.parse(localStorage.getItem(scoreKey));
    if(!Array.isArray(saved))return;
    for(let i=1;i<best.length;i++){
      const n=saved[i];
      if(!Number.isInteger(n) || n<1 || n>5)break;
      best[i]=Math.max(best[i],n);
    }
  }catch{storageWarning()}
}
function saveRun(level,earned){
  readProgress();
  lastRun=earned;
  best[level]=Math.max(best[level],earned.filter(Boolean).length);
  try{localStorage.setItem(scoreKey,JSON.stringify(best))}
  catch{storageWarning()}
}
function icon(name){
  return '<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
}
function feathers(score){
  return Array.from({length:5},(_,i)=>'<span class="'+(i<score?"lit":"")+'">'+icon("plume")+'</span>').join("");
}
function showAwards(){
  const score=lastRun.filter(Boolean).length;
  $("#awards").hidden=false;
  $("#plumes").innerHTML=feathers(score);
  $("#earned").textContent=fa(score)+" از ۵ پَرِ سیمرغ";
  $("#record").textContent=$("#saveWarning").hidden?"بهترین امتیاز این خان  ·  "+fa(best[selected])+" از ۵":"امتیاز فقط در این صفحه می‌ماند.";
  $("#merits").replaceChildren(...challenges.map((text,i)=>{
    const label=document.createElement("span");
    label.className=lastRun[i]?"met":"missed";
    label.textContent=(lastRun[i]?"✓ ":"× ")+text;
    return label;
  }));
}
function available(i){
  return playable.has(i) && (i===1 || best[i-1]>0);
}
function selectKhan(i){
  selected=i;
  const ready=available(i),done=best[i]>0,prevDone=i===1 || best[i-1]>0;
  [...route.children].forEach((el,j)=>el.setAttribute("aria-pressed",String(j+1===i)));
  art($("#land"),covers[i]);
  $("#khanNumber").textContent=names[i]+(done?"  •  به پایان رسید":"");
  $("#khanTitle").textContent=chapters[i].title;
  $("#khanNote").textContent=ready?(done?"بهترین امتیاز تو  ·  "+fa(best[i])+" از ۵ پَرِ سیمرغ":"پیش از رسیدن شیر به رستم، راهش را ببند."):
    prevDone?"این خان هنوز در دست ساخت است.":"برای گشودن این خان، نخست "+names[i-1]+" را به پایان برسان.";
  $("#playKhan").disabled=!ready;
  $("#playKhan").textContent=ready?(done?"بازی دوباره":"آغاز "+names[i]):"قفل است";
  journey.classList.toggle("sealed",!ready);
}
function chooseJourney(){
  stopVictory();
  battleState="";game=null;$("#arena").replaceChildren();battle.hidden=true;
  popup.close();home.inert=true;journey.hidden=false;
  $("#journeyNight").src=$("#night").src;
  readProgress();
  const sum=best.reduce((a,b)=>a+b,0);
  $("#tally").textContent=fa(sum)+" از "+fa(5*(chapters.length-1));
  $("#tally").setAttribute("aria-label",fa(sum)+" پر سیمرغ از "+fa(5*(chapters.length-1)));
  route.replaceChildren();
  for(let i=1;i<chapters.length;i++){
    const button=document.createElement("button"),ready=available(i),done=best[i]>0;
    const state=done?fa(best[i])+" از ۵ پر":ready?"آمادهٔ بازی":"قفل";
    button.className="station "+(done?"done":ready?"ready":"shut");
    button.setAttribute("aria-label",names[i]+"، "+chapters[i].title+"، "+state);
    button.title=chapters[i].title+" · "+state;
    const portrait=document.createElement("span"),picture=document.createElement("span");
    portrait.className="portrait";picture.className="thumb";art(picture,covers[i]);
    portrait.append(picture);
    if(!ready){
      const lock=document.createElement("span");lock.className="padlock";lock.innerHTML=icon("locked");portrait.append(lock);
    }
    const label=document.createElement("span");label.className="stationName";label.textContent=names[i];
    const row=document.createElement("span");row.className="plumes";
    if(ready)row.innerHTML=feathers(best[i]);
    button.append(portrait,label,row);
    button.onclick=()=>selectKhan(i);
    route.append(button);
  }
  const next=best.findIndex((n,i)=>available(i) && !n);
  selectKhan(next>0?next:1);
  $("#playKhan").focus({preventScroll:true});
  requireLandscape(true);
}
$("#pointsHelp").onclick=()=>{
  show("امتیاز خان اول","پَرِ سیمرغ","با پیروزی یک پر می‌گیری. اگر رستم آسیب نبیند، حصار ترک نخورد، رخش هر سه جانش را نگه دارد و در پرتگاه نیفتد، برای هر کدام یک پر دیگر می‌گیری. مجموع بهترین امتیازهای هفت خان، ۳۵ پر است.");
  action("بازگشت به خان‌ها",()=>popup.close(),true);
};
$("#journeyHome").onclick=()=>{journey.hidden=true;toMenu()};
$("#playKhan").onclick=()=>{
  if(journey.hidden || !available(selected))return;
  journey.hidden=true;
  playable.get(selected)();
};
journey.addEventListener("keydown",event=>{
  const delta=event.key==="ArrowLeft"?1:event.key==="ArrowRight"?-1:0;
  if(delta){
    event.preventDefault();
    selectKhan(Math.min(chapters.length-1,Math.max(1,selected+delta)));
    route.children[selected-1].focus({preventScroll:true});
  }else if(event.key==="Escape")$("#journeyHome").click();
  else if(event.key==="Enter" && route.contains(event.target) && available(selected)){
    event.preventDefault();
    $("#playKhan").click();
  }
});
