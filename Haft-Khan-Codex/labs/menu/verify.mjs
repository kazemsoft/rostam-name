import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";

const read=file=>readFileSync(new URL(file,import.meta.url),"utf8");
const html=read("index.html"),chapters=JSON.parse(read("chapters.json"));
assert.ok(html.includes('ساخته شده توسط امیر حسین قُلییان. <span>دبستان البرز گرمسار.</span>'));
assert.equal(chapters.length,8);
const intro=chapters.slice(0,2).flatMap(c=>c.frames);
assert.equal(intro.length,9);
const clips=chapters.slice(0,2).flatMap(c=>c.narration);
assert.equal(clips.length,intro.length);
const embedded=JSON.parse(html.match(/const chapters=(.*);/)[1]);
for(const [i,src] of embedded.slice(0,2).flatMap(c=>c.narration).entries()){
  const file=readFileSync(new URL("narration/"+clips[i],import.meta.url));
  assert.equal(src==="data:audio/mpeg;base64,"+file.toString("base64"),true,clips[i]);
}
assert.equal(chapters[1].ending.length,3);
const endingClips=chapters[1].endingNarration;
assert.deepEqual(endingClips,["10-Narrator.mp3","11-Rostam.mp3","12-Narrator.mp3"]);
assert.equal(endingClips.length,chapters[1].ending.length);
endingClips.forEach((name,i)=>{
  const bytes=readFileSync(new URL("narration/"+name,import.meta.url));
  assert.ok(embedded[1].endingNarration[i]==="data:audio/mpeg;base64,"+bytes.toString("base64"),name);
});
for(const [file,frames] of [["Narration",intro],["Ending",chapters[1].ending]]){
  assert.deepEqual(read("Khan-1-"+file+"-fa.txt").trim().split("\n\n"),frames.map(([line])=>line));
}
const panels=chapters.flatMap(c=>c.frames.map((_,i)=>c.start+i));
assert.deepEqual(panels.sort((a,b)=>a-b),Array.from({length:27},(_,i)=>i));
assert.equal(html.match(/data:image\/webp;base64,/g)?.length,10);
assert.ok(html.includes('const campaign=true;'));
assert.doesNotMatch(html,/__[A-Z_]+__/);
new vm.Script(html.match(/<script>([\s\S]*)<\/script>/)[1]);

// Run the actual storyboard clock without a browser or wall-clock delays.
class Element {
  children=[];
  dataset={};
  style={setProperty(){}};
  classList={add(){},remove(){},toggle(){}};
  focus(){}
  setAttribute(name,value){this[name]=value}
  addEventListener(type,fn){this["on"+type]=fn}
  showModal(){this.open=true}
  close(){this.open=false}
  append(...items){this.children.push(...items)}
  get firstChild(){return this.children[0]}
  replaceChildren(...items){this.children=items}
}
const elements=new Map();
const $=selector=>{
  if(!elements.has(selector))elements.set(selector,new Element());
  return elements.get(selector);
};
let now=0,tick;
const voice=$("#narrator");
const lengths=[8.7,10.2,6.68,11.44,7.15,7.66,10.14,9.26,7.5];
voice.pause=()=>{voice.paused=true};
voice.play=()=>{voice.paused=false;return Promise.resolve()};
Object.defineProperty(voice,"src",{set(file){
  voice.file=file;voice.currentTime=0;voice.ended=false;voice.error=false;
  voice.duration=lengths[clips.indexOf(file)] ?? [8.50,7.83,10][endingClips.indexOf(file)];
  voice.onloadedmetadata();
}});
const victory=$("#victory");
const song=readFileSync(new URL("assets/Victory.mp3",import.meta.url));
assert.ok(html.includes('id="victory" preload="auto" src="data:audio/mpeg;base64,'+song.toString("base64")));
let plays=0;
victory.pause=()=>{victory.paused=true};
victory.play=()=>{plays++;victory.paused=false;return Promise.resolve()};
const storage=new Map();
const compact=new Element(),portrait=new Element();
compact.matches=portrait.matches=true;
const context=vm.createContext({
  localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,v)=>storage.set(key,v)},
  sound:true,
  $,chapters,all:()=>$("#timeline").children.map(e=>e.firstChild),fa:String,
  show:(subject,title)=>{$("#heading").textContent=title},action:()=>{},
  popup:new Element(),home:new Element(),window:Object.assign(new Element(),{matchMedia:q=>q.includes("orientation")?portrait:compact}),
  document:Object.assign(new Element(),{documentElement:new Element(),getElementById:name=>$("#"+name),createElement:()=>new Element()}),
  performance:{now:()=>now},clearTimeout,
  requestAnimationFrame:cb=>{tick=cb;return 1},cancelAnimationFrame:()=>{tick=null}
});
vm.runInContext(read("../mobile/viewport.js")+"\n"+read("story.js").replace("__ADVENTURE__",'""')+"\n"+read("journey.js"),context);
$("#saveWarning").hidden=true;
const turn=value=>{portrait.matches=value;portrait.onchange()};
$("#begin").onclick();
assert.equal($("#rotateScreen").open,true);
turn(false);assert.equal($("#rotateScreen").open,false);
const route=$("#route");
assert.equal(route.children.length,7);
assert.equal(route.children.filter(b=>b.className.includes("shut")).length,6);
assert.equal($("#tally").textContent,"0 از 35");
route.children[1].onclick();
assert.equal($("#playKhan").disabled,true);
$("#playKhan").onclick();
assert.equal($("#journey").hidden,false);
assert.equal(storage.size,0);
route.children[0].onclick();
$("#playKhan").onclick();
assert.equal($("#journey").hidden,true);
const advance=ms=>{now+=ms;tick?.(now)};
voice.currentTime=1.2;
turn(true);assert.equal(voice.paused,true);assert.equal(tick,null);
turn(false);assert.equal(voice.paused,false);assert.equal(voice.currentTime,1.2);
advance(1200);$("#auto").onclick();turn(true);turn(false);advance(20000);
assert.equal(voice.paused,true);
assert.equal($("#counter").textContent,"1 از 9");
$("#auto").onclick();assert.equal(voice.currentTime,1.2);$("#auto").onclick();
$("#next").onclick();assert.equal($("#caption").textContent,intro[1][0]);
assert.equal(voice.paused,true);
assert.equal(voice.currentTime,0);
$("#prev").onclick();$("#auto").onclick();
for(const [i,[line]] of intro.entries()){
  assert.equal(voice.file,clips[i]);
  assert.equal(voice.paused,false);
  voice.currentTime=voice.duration/2;
  advance(12000);
  assert.equal($("#caption").textContent,line);
  assert.equal($("#counter").textContent,(i+1)+" از 9");
  assert.equal($("#timeline").children[i].firstChild.style.transform,"scaleX(0.5)");
  voice.currentTime=voice.duration;voice.ended=true;voice.paused=true;
  advance(16);
}
assert.equal($("#comic").hidden,true);
assert.equal($("#battle").hidden,false);
assert.equal($("#arena").children.length,1);
const sent=[];
const activeGame=$("#arena").firstChild;
activeGame.contentWindow={postMessage:cmd=>sent.push(cmd),focus(){}};
context.window.onmessage({source:activeGame.contentWindow,data:"ready"});
assert.equal($("#heading").textContent,"شیر در حال دویدن به سمت رستم است");
assert.deepEqual(sent,[]);
vm.runInContext("fight()",context);
assert.deepEqual(sent,["resume"]);
turn(true);turn(false);
assert.deepEqual(sent,["resume","pause","resume"]);
vm.runInContext("pauseGame()",context);
turn(true);turn(false);
assert.equal(sent.at(-1),"pause","turning back does not override manual pause");
assert.equal(tick,null);
assert.equal(voice.paused,true);
vm.runInContext("toMenu();story([1],false)",context);
turn(true);assert.equal($("#rotateScreen").open,false);turn(false);
assert.equal(voice.file,"04-Narrator.mp3");
$("#next").onclick();assert.equal(voice.file,"05-Rostam.mp3");
$("#skip").onclick();assert.equal(voice.paused,true);
vm.runInContext("story([2],false)",context);
assert.equal(voice.paused,true);
advance(9000);assert.equal($("#counter").textContent,"2 از 3");
$("#skip").onclick();
$("#begin").onclick();$("#playKhan").onclick();
voice.error=true;advance(16);advance(9000);
assert.equal($("#counter").textContent,"2 از 9");
$("#skip").onclick();assert.equal(voice.paused,true);
const won=(stats={guard:2,fenceLife:2,horseLife:3,falls:0})=>{
  const iframe=$("#arena").firstChild;
  iframe.contentWindow={postMessage(){},focus(){}};
  context.window.onmessage({source:iframe.contentWindow,data:"ready"});
  vm.runInContext("fight()",context);
  context.window.onmessage({source:iframe.contentWindow,data:{type:"sunrise",...stats}});
  assert.equal($("#arena").children.length,0);
  assert.equal($("#battle").hidden,true);
  assert.equal($("#comic").hidden,false);
  assert.equal(voice.paused,false);
  assert.equal($("#storySound").hidden,false);
};
won();
const saved=()=>JSON.parse(storage.get("haft-khan.best.v1"));
assert.equal(saved()[1],5);
$("#auto").onclick();$("#next").onclick();$("#prev").onclick();advance(20000);
assert.equal($("#counter").textContent,"1 از 3");
$("#auto").onclick();
for(const [i,[line]] of chapters[1].ending.entries()){
  assert.equal($("#caption").textContent,line);
  assert.equal($("#currentArt div").dataset.sheet,3);
  assert.equal($("#currentArt div").style.backgroundPosition,i*50+"% 0%");
  assert.equal(plays,0);
  assert.equal(voice.file,chapters[1].endingNarration[i]);
  assert.equal(voice.paused,false);
  voice.currentTime=voice.duration/2;
  advance(15000);
  assert.equal($("#caption").textContent,line);
  assert.equal(plays,0);
  voice.currentTime=voice.duration;voice.ended=true;voice.paused=true;
  advance(16);
}
assert.equal($("#comic").hidden,true);
const title="خان اول با موفقیت پایان پذیرفت";
assert.equal($("#heading").textContent,title);
assert.equal(plays,1);
assert.equal(victory.paused,false);
assert.equal($("#earned").textContent,"5 از ۵ پَرِ سیمرغ");
assert.equal($("#merits").children.length,5);
vm.runInContext("toMenu();launch()",context);
assert.equal(victory.paused,true);
context.sound=false;
won({guard:1,fenceLife:0,horseLife:1,falls:2});
voice.error=true;
advance(16);advance(11000);
assert.equal($("#counter").textContent,"2 از 3");
$("#skip").onclick();
assert.equal(voice.paused,true);
assert.equal($("#heading").textContent,title);
assert.equal(plays,1);
assert.equal(tick,null);
assert.equal($("#earned").textContent,"1 از ۵ پَرِ سیمرغ");
assert.equal(saved()[1],5);
vm.runInContext("best.fill(0);chooseJourney()",context);
assert.equal($("#tally").textContent,"5 از 35");
assert.equal(route.firstChild.className,"station done");
route.children[1].onclick();
assert.equal($("#playKhan").disabled,true);
assert.match($("#khanNote").textContent,/ساخت/);
storage.set("haft-khan.best.v1","[0,6,5]");
vm.runInContext("best.fill(0);chooseJourney()",context);
assert.equal($("#tally").textContent,"0 از 35");
context.localStorage.setItem=()=>{throw Error("unavailable")};
vm.runInContext("saveRun(1,[true,true,false,false,true]);chooseJourney()",context);
assert.equal($("#tally").textContent,"3 از 35");
assert.equal($("#saveWarning").hidden,false);
console.log("Passed: chapter selection, locked previews, five feathers, keeping best score and storage fallback.");
console.log("Passed: 30 comic panels, 12 voice clips, navigation, silent fallback, battle and separate ending.");
