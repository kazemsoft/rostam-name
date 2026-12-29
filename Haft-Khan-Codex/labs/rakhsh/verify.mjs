import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const html=fs.readFileSync(new URL("./index.html",import.meta.url),"utf8");
const script=html.match(/<script>([\s\S]+)<\/script>/)[1];
const windowHandlers=new Map(),frames=[],elements=new Map(),calls={draw:0};
class Element {
  handlers=new Map();
  classList={add(){},remove(){}};
  dataset={};
  style={};
  addEventListener(name,fn){this.handlers.set(name,fn);}
  setPointerCapture(){}
  setAttribute(name,value){this[name]=value;}
  send(name,values={}){
    this.handlers.get(name)?.({target:this,currentTarget:this,preventDefault(){}, ...values});
  }
}
function byId(name){
  if(!elements.has(name)) elements.set(name,new Element());
  return elements.get(name);
}
const pads=Object.fromEntries(["left","right","jump","dodge","kick"].map(name=>{
  const pad=new Element();pad.dataset.input=name;return [name,pad];
}));
const drawingContext=new Proxy({},{
  get(_target,prop){
    if(prop==="createLinearGradient" || prop==="createRadialGradient") return ()=>({addColorStop(){}});
    if(prop==="measureText") return str=>({width:str.length*8});
    if(prop==="drawImage") return ()=>calls.draw++;
    return ()=>{};
  }
});
const canvas=byId("canvas");
canvas.parentElement={clientWidth:960,clientHeight:410};
canvas.getContext=()=>drawingContext;
const sandbox=vm.createContext({
  Image:class { naturalWidth=800; naturalHeight=450; complete=true; }, HTMLButtonElement:Element,
  document:{getElementById:byId,querySelectorAll:()=>Object.values(pads),addEventListener(){}},
  window:{devicePixelRatio:1,addEventListener(name,fn){
    const previous=windowHandlers.get(name);
    windowHandlers.set(name,previous?event=>{previous(event);fn(event)}:fn);
  }},
  requestAnimationFrame:fn=>frames.push(fn)
});
assert.ok(script.includes("\n(() => {") && script.includes("\n})();"));
Object.defineProperty(sandbox,"top",{value:sandbox.window,writable:false,configurable:false});
// Exercise the original combat sandbox apart from the new guided training tests.
const instrumented=script.replace("training=!campaign","training=false").replace("\n})();","\n  document.probeLab = code => eval(code);\n})();");
vm.runInContext(instrumented,sandbox);
const run=code=>vm.runInContext("document.probeLab("+JSON.stringify(code)+")",sandbox);
assert.equal(vm.runInContext("typeof player",sandbox),"undefined");

await new Promise(resolve=>setImmediate(resolve));
assert.equal(byId("loading").hidden,true);
assert.equal(run("Object.keys(poses).length"),34);
for(const value of run("Object.values(assetData)")){
  const url=Array.isArray(value)?value[4]:value, bytes=Buffer.from(url.split(",")[1],"base64");
  if(Array.isArray(value)) assert.equal(bytes.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
  else assert.equal(bytes.subarray(0,2).toString("hex"),"ffd8");
}
frames.shift()(1000);
assert.ok(calls.draw>=4,"background, horse and lion rendered");
const tick=n=>run("for(let i=0;i<"+n+";i++) step(STEP)");
const press=(name,code)=>windowHandlers.get(name)({code,preventDefault(){},target:{}});
const down=code=>press("keydown",code), up=code=>press("keyup",code), reset=()=>byId("reset").send("click");
const state=()=>run("JSON.stringify({x:player.x,y:player.y,vx:player.vx,vy:player.vy,c:[...cleared],hp:obstacles.map(t=>t.hp),lion:lion.phase,airHits,pose:horsePose()})");
function check(expression){assert.ok(run(expression),expression+" "+state());}

// Chase starts on the first frame. Obstacles stop both walking and lunging.
check("lion.target===player && lion.phase==='chase'");
tick(1);check("lion.moving && lion.x<1223");
tick(320);check("left(lion)===right(obstacles[2]) && !lion.moving && !player.stagger");
run("obstacles[2].hp=0");tick(260);
check("left(lion)===right(obstacles[1])");
run("obstacles[1].hp=0");tick(260);
check("left(lion)===right(obstacles[0])");
run("Object.assign(lion,{phase:'pounce',timer:attackTime(),from:lion.x,to:120})");tick(60);
check("left(lion)===right(obstacles[0]) && !player.stagger");
reset();run("lion.x=700;player.x=1000");tick(120);
check("right(lion)===left(obstacles[2]) && lion.face===1");
byId("scenario").send("click");
check("lion.target===rostam");
tick(300);check("rostam.flash>0 && !player.stagger");
reset();down("ArrowRight");tick(74);
check("horsePose()[1]==='دویدن' && player.vx>400 && lion.target===player");
up("ArrowRight");
byId("scenario").send("click");
tick(45);const slowX=run("lion.x"),slowWarn=run("warningTime()"),slowAttack=run("attackTime()");
reset();run("lion.hp=1");tick(45);
assert.ok(run("lion.x")<slowX-50 && run("warningTime()")<slowWarn && run("attackTime()")<slowAttack);

// One extra impulse per jump, triggered by a second tap or by holding.
reset();down("Space");tick(3);up("Space");tick(38);check("player.jumps===1");
down("Space");tick(2);up("Space");check("player.jumps===2 && player.vy<0");
tick(16);const beforeThird=run("player.vy");
down("Space");tick(3);up("Space");assert.ok(run("player.vy")>beforeThird);
tick(105);check("player.floor==='ground' && player.jumps===0");
reset();pads.jump.send("pointerdown",{button:0,pointerId:6});tick(50);
check("player.jumps===2 && horsePose()[1]==='پرش دوم'");
tick(160);check("player.floor==='ground' && player.jumps===0");
pads.jump.send("pointerup",{pointerId:6});
reset();

// Low solid rock stops a grounded horse, but is passable with the normal jump input.
down("ArrowRight");tick(65);
check("Math.abs(player.x-247)<.5");
down("Space");tick(107);up("Space");up("ArrowRight");
check("player.x>381 && cleared.has('stone')");

// Use two simultaneous touch pointers to jump over, rather than hit, the taller dummy.
reset();run("player.x=439;player.vx=290;");
pads.right.send("pointerdown",{button:0,pointerId:1});
pads.jump.send("pointerdown",{button:0,pointerId:2});
tick(102);
pads.jump.send("pointerup",{pointerId:2});pads.right.send("pointercancel",{pointerId:1});
check("player.x>648 && obstacles[1].hp===2 && cleared.has('dummy') && pointers.size===0");

// The living lion remains an obstacle, and can be cleared before its lunge.
reset();run("player.x=1077;player.vx=320;");
down("ArrowRight");down("Space");tick(103);up("Space");up("ArrowRight");
check("player.x>1305 && cleared.has('lion') && lion.hp===3");

// Kick damage is timed, constrained by range, and applied at most once to each target per kick.
reset();run("player.x=339;");
down("KeyX");tick(52);up("KeyX");
check("obstacles[1].hp===2 && airHits===0");
run("player.x=494;");
down("KeyX");tick(7);
check("horsePose()[1]==='چرخش برای لگد' && horsePose()[0]==='horseTurn3' && obstacles[1].hp===2");
tick(9);
check("horsePose()[0]==='horse6' && horsePose()[2]===false && obstacles[1].hp===1 && airHits===0");
tick(26);
check("horsePose()[1]==='برگشت به مسیر' && horsePose()[2]===false");
tick(13);up("KeyX");
check("player.face===1 && horsePose()[0]==='horse0' && obstacles[1].hp===1");
reset();run("player.x=675;player.face=-1;");
down("KeyX");tick(16);
check("horsePose()[0]==='horse6' && horsePose()[2]===true && obstacles[1].hp===1");
tick(44);up("KeyX");
check("player.face===-1 && obstacles[1].hp===1");
reset();run("player.x=499;");
down("Space");tick(6);down("KeyX");tick(25);up("KeyX");up("Space");
check("obstacles[1].hp===1 && airHits===1 && player.kickAir && horsePose()[0]==='horse7'");
reset();run("player.x=752;");
down("Space");down("KeyX");tick(29);up("Space");up("KeyX");
check("obstacles[2].hp===0 && airHits===1");
reset();run("player.x=753;");
pads.jump.send("pointerdown",{button:0,pointerId:3});
pads.kick.send("pointerdown",{button:0,pointerId:4});
tick(31);
pads.jump.send("pointerup",{pointerId:3});pads.kick.send("pointerup",{pointerId:4});
check("obstacles[2].hp===0 && airHits===1 && pointers.size===0");

reset();run("player.x=1134;");
down("Space");tick(6);down("KeyX");tick(30);up("Space");up("KeyX");
check("lion.hp===2 && airHits===1 && lion.phase==='recover'");

// The rock still supports the horse. Touch movement and jump suffice to hit the dummy.
reset();run("player.x=314;player.floor=null;player.y=270;player.vy=388;");
tick(14);
check("player.floor==='stone' && obstacles[0].hp===1 && airHits===0");
reset();run("player.x=528");
pads.right.send("pointerdown",{button:0,pointerId:5});
pads.jump.send("pointerdown",{button:0,pointerId:6});
tick(21);
pads.jump.send("pointerup",{pointerId:6});pads.right.send("pointerup",{pointerId:5});
tick(83);
check("obstacles[1].hp===1.5 && airHits===1 && player.vy<0 && pointers.size===0");

// The first landing pushes the horse back. A fresh jump is needed to score again.
reset();run("player.x=1141");
down("ArrowRight");down("Space");tick(28);up("Space");up("ArrowRight");tick(76);
check("lion.hp===2.5 && airHits===1 && lion.phase==='recover' && player.vy<0 && !cleared.has('lion')");
assert.match(byId("hint").textContent,/ضربهٔ فرود به شیر/);
tick(72);
check("lion.hp===2.5 && airHits===1 && player.floor==='ground' && player.x<lion.x-90");
down("ArrowRight");down("Space");tick(40);up("Space");up("ArrowRight");tick(65);
check("lion.hp===2 && airHits===2 && player.rebounding");
tick(330);
check("lion.hp===2 && airHits===2");
reset();run("player.x=1305;player.face=-1");
down("ArrowLeft");down("Space");tick(28);up("Space");up("ArrowLeft");tick(150);
check("lion.hp===2.5 && airHits===1 && player.floor==='ground' && player.x>lion.x+90");

// Chase persists across the whole lab, turns with the player and leads to a real attack.
reset();run("player.x=970");tick(35);
check("lion.phase==='chase' && lion.x<1190 && lion.face===-1");
run("player.x=1400");tick(13);
check("turnView('lion',lion.heading)[0]==='lionTurn3'");
tick(17);
check("lion.x>1200 && lion.face===1");
tick(36);
check("lion.phase==='warn' && lion.to>lion.x");
tick(Math.round(run("warningTime()")*120)+3);
check("lion.phase==='pounce'");
tick(24);
check("player.stagger>0 && lion.phase==='recover'");
run("player.x=120;player.vx=0");tick(440);
check("lion.phase==='chase' && lion.face===-1 && lion.x<1000");

// A descending horse can also hit a lunging lion.
reset();run("lion.phase='pounce';lion.timer=.3;lion.to=1053;player.x=1150;player.floor=null;player.y=188;player.vy=388;");
tick(5);
check("lion.hp===2.5 && airHits===1 && player.vy<0 && !player.stagger");

reset();run("player.x=588;player.floor=null;player.y=230;player.vy=388;");
tick(2);
check("obstacles[1].hp===1.5 && airHits===1 && player.vy<0");
tick(75);
run("player.x=494");
down("KeyX");tick(50);up("KeyX");
check("obstacles[1].hp===.5 && player.x<470");
run("player.x=494");
down("KeyX");tick(50);up("KeyX");
check("obstacles[1].hp===0");

reset();run("player.x=835;player.oldX=835;player.floor=null;player.y=237;player.oldY=237;player.vy=388;");
tick(14);
check("obstacles[2].hp===.5 && airHits===1 && player.vy<0");
tick(128);
check("obstacles[2].hp===.5 && airHits===1 && player.floor==='ground'");
down("KeyX");tick(50);up("KeyX");
check("obstacles[2].hp===0 && airHits===1");
// A kick that connects just before or exactly on landing does full damage only once.
reset();run("player.x=588;player.floor=null;player.y=218;player.vy=388;player.kick=.113;player.kickAir=true;");
tick(16);
check("obstacles[1].hp===1 && airHits===1 && player.vy<0");
reset();run("player.x=835;player.oldX=835;player.floor=null;player.y=276;player.oldY=276;player.vy=388;player.kick=.113;player.kickAir=true;");
tick(16);
check("obstacles[2].hp===0 && airHits===1 && player.vy<0");

// The defeated lion settles on its paws and cannot attack or take another hit.
reset();run("player.x=1130;lion.hp=.5");
down("KeyX");tick(18);up("KeyX");
check("lion.hp===0 && lion.phase==='down' && restingPose(lion.timer)==='lionSit'");
run("drawLion()");tick(60);
check("restingPose(lion.timer)==='lionPant'");
run("drawLion()");tick(400);
check("restingPose(lion.timer)==='lionRest' && !player.stagger && !active(lion)");
run("drawLion()");
reset();down("ArrowLeft");
tick(4);check("horsePose()[0]==='horseTurn1'");
tick(3);check("horsePose()[0]==='horseTurn2'");
tick(4);check("horsePose()[0]==='horseTurn3'");
tick(14);up("ArrowLeft");check("player.heading===-1 && player.face===-1");
for(const name of ["roar","neigh","hit","hoof","smash"]){
  const bytes=Buffer.from(run("soundData."+name),"base64");
  assert.ok(bytes.length>1000 && bytes.subarray(0,3).toString()==="ID3");
}
byId("sound").send("click");check("!soundEnabled");
byId("sound").send("click");check("soundEnabled");

// Dodge remains available and does not drain jump responsiveness.
reset();
down("ShiftLeft");tick(14);up("ShiftLeft");
check("player.dodge>0 && player.x>169");
tick(25);down("Space");tick(10);up("Space");
check("player.y<GROUND");
windowHandlers.get("blur")();
check("keys.size+pointers.size===0");
Object.assign(canvas.parentElement,{clientWidth:375,clientHeight:307});
run("resize()");
check("viewWidth>500 && viewWidth<600");
frames.shift()(1017);
console.log("Passed: startup, rendering, running, double tap and held jump, obstacle traversal and blocking, turns and kicks in both directions, single landing and recoil, closest target, faster pursuit and attack, defeat and rest, sound assets and mute, simultaneous touch and reset.");

// Use the actual campaign embedded by the menu build, with its own inputs and messages.
const menu=fs.readFileSync(new URL("../menu/index.html",import.meta.url),"utf8");
const adventure=JSON.parse(menu.match(/const adventure=(.*);/)[1]);
const battle=adventure.match(/<script>([\s\S]+)<\/script>/)[1];
const messages=[];
windowHandlers.clear();frames.length=0;
sandbox.document.body=new Element();
sandbox.window.parent={postMessage:event=>messages.push(event)};
vm.runInContext(battle.replace("\n})();","\n document.probeLab = code => eval(code);\n})();"),sandbox);
await new Promise(resolve=>setImmediate(resolve));
assert.deepEqual(messages,["ready"]);
frames.shift()(1000);
check("campaign && paused && viewWidth<W/4 && camera>0 && rostam.x<120 && lion.target===fence && lion.hp===4");
check("W===15200 && trail.length===17 && lion.x-rostam.x>4*viewWidth && camera>lion.x && player.x>lion.x");
const command=data=>windowHandlers.get("message")({source:sandbox.window.parent,data});
command("resume");
// The camp is level, each bridge has a sagging collision surface and no seam at its ends.
check("groundAt(108)===GROUND && groundAt(4600)-groundAt(3340)>180");
check("bridges.every(([a,b,sag])=>Math.abs(groundAt((a+b)/2)-(groundAt(a)+groundAt(b))/2-sag)<.001)");
check("Array.from({length:W},(_,x)=>Math.abs(groundAt(x+1)-groundAt(x))).every(v=>v<1)");
check("trail.some(t=>t.kind==='cart' && breakable(t)) && trail.some(t=>t.kind==='log' && platform(t))");
check("farSpeed>0 && farSpeed<.1");
const startCamera=run("camera");
run("player.x-=200;followHorse(.2)");
assert.equal(run("camera"),startCamera);
run("player.x-=470;followHorse(.2)");
assert.ok(run("camera")<startCamera);
reset();run("player.x=4480;player.face=1");down("KeyX");tick(28);up("KeyX");
check("trail[9].hp===0 && trail[8].hp===1");
reset();run("player.x=4850;player.y=targetTop(trail[10])-1;player.vy=220;player.floor=null");
tick(2);check("player.floor==='prop10' && player.y===targetTop(trail[10])");
reset();run("player.x=3580;player.y=groundAt(player.x)");
down("ArrowRight");tick(40);up("ArrowRight");
check("player.x>3650 && player.floor==='ground' && player.y===groundAt(player.x)");
reset();run("player.x=5030;player.y=groundAt(player.x)");
down("ArrowLeft");tick(120);up("ArrowLeft");
check("player.x===right(trail[10])+BODY_HALF && fence.hp===2 && guard===2");
// A normal jump clears the narrow cuts. Holding jump also clears the wider ones.
check("gaps.length===7 && gaps.filter(doubleGap).length===3");
for(const [a,b] of run("gaps")){
  const approach=()=>{
    reset();run("player.x="+(b+119)+";player.y=groundAt(player.x)");
    down("ArrowLeft");tick(30);down("Space");
  };
  approach();tick(5);up("Space");tick(120);up("ArrowLeft");
  if(b-a>300){
    check("player.falling && !player.floor && player.falls===1");
    tick(100);check("player.x==="+(b+166)+" && player.floor==='ground' && horseLife===3");
    // Even a full sprint launched at the lip needs a second impulse.
    reset();run("player.x="+b+";player.y=groundAt(player.x);player.runTime=1;player.vx=-465");
    down("ArrowLeft");down("Space");tick(5);up("Space");tick(120);up("ArrowLeft");
    check("player.falling");
    approach();tick(5);up("Space");tick(7);down("Space");tick(5);up("Space");tick(150);up("ArrowLeft");
    check("player.floor==='ground' && player.x<"+a);
    approach();tick(55);up("Space");tick(130);up("ArrowLeft");
  }
  check("player.floor==='ground' && player.x<"+a);
}
// Place the lion at the far end as well, so future spawns can use the entire trail.
reset();run("lion.x=14900;player.x=50;player.y=groundAt(50)");
check(`(()=>{
  const seen=new Set();
  for(let i=0;i<10000 && lion.x>gaps[0][0];i++){
    step(STEP);
    if(gapAt(lion.x))seen.add(gapAt(lion.x));
  }
  return seen.size===gaps.length && lion.x<gaps[0][0];
})()`);
reset();
check(`(()=>{
  const crossed=new Set();
  for(let i=0;i<7500 && fence.hp===2;i++){
    step(STEP);
    const gap=gapAt(lion.x);
    if(gap){
      if(!lion.vault || lion.y>=0)return false;
      crossed.add(gap);
    }
  }
  return crossed.size===3 && !trail[6].hp && trail[7].hp===1 &&
    fence.hp===1 && left(lion)>=right(fence) && guard===2;
})()`);
command("pause");tick(600);check("fence.hp===1 && guard===2");
command("resume");tick(240);check("fence.hp===0 && guard===2 && !active(fence)");
tick(240);check("guard===1 && lion.x<fence.x && horseLife===3");
tick(240);check("finished && guard===0");
assert.deepEqual(messages,["ready","guardLost"]);

reset();run("player.x=345;player.face=-1");
down("KeyX");tick(24);up("KeyX");check("fence.hp===2");
run("player.x=fence.x;player.y=targetTop(fence)-1;player.floor=null;player.vy=220;player.kick=0");
tick(2);check("player.floor==='fence' && fence.hp===2");
// Both fighters separate on impact, including on the opposite side and against props.
for(const side of [-1,1]){
  reset();run("lion.x=2700;player.x=lion.x+("+side+")*100;player.face="+(-side)+";resize()");
  down("KeyX");tick(16);up("KeyX");tick(46);
  check("lion.hp===3 && Math.abs(player.x-lion.x)>253 && (lion.x-2700)*("+side+")<0");
  assert.equal(byId("lionBar").style.transform,"scaleX(0.75)");
  check("left(lion)>=right(trail[4]) && right(lion)<=left(trail[5])");
  for(let i=0;i<8;i++){down("KeyX");up("KeyX");tick(12)}
  check("lion.hp===3");
}
reset();run("lion.x=2650;player.x=2780;resize()");
tick(4);check("lion.phase==='warn' && attackCount()===3");
tick(35);check("attackCount()===2");
tick(35);check("attackCount()===1");
tick(121);
check("horseLife===2 && lion.x<2650 && player.x>2780 && player.x-lion.x>260");
assert.equal(byId("horseLife")["aria-valuenow"],2);
tick(1000);check("finished && horseLife===0 && guard===2");
assert.equal(messages.at(-1),"horseLost");
reset();run("lion.x=2650;player.x=2660;player.takeoffX=2800;player.floor=null;player.y=targetTop(lion)-15;player.vy=300");
tick(45);check("lion.hp===3.5 && player.x-lion.x>245");
reset();run("player.x=2660;lion.x=2550;trail[4].hp=0;resize()");
tick(12);run("followHorse(.5)");
check("zoom>1.15 && viewWidth<wide && camera<lion.x && camera+viewWidth>player.x");
down("ArrowRight");tick(65);up("ArrowRight");run("followHorse(.9)");
check("zoom<1.02 && camera>=0 && camera+viewWidth<=W");

// Chase from the actual spawn, using the same movement, jump and attack keys as a player.
reset();down("ArrowLeft");
let release=0;
for(let i=0;i<5500 && run("lion.hp");i+=5){
  const [x,lx,can,prop,gap,attack]=run(`[player.x,lion.x,!!player.floor&&!player.stagger,
    trail.findLast(t=>t.hp&&t.x<player.x)?.x,gaps.findLast(([a,b])=>b<player.x),!lion.braced&&!player.kick]`);
  if(release && i>=release){up("Space");release=0}
  const edge=gap && x-gap[1]<75;
  if(can && x-lx<157 && attack){down("KeyX");up("KeyX")}
  else if(can && !release && x-lx>180 && (edge || x-prop<210)){
    down("Space");release=i+(edge && gap[1]-gap[0]>300?55:5);
  }
  tick(5);
  check("!player.falling");
}
up("ArrowLeft");
check("player.x<gaps[0][0] && cleared.size>=3");
check("lion.hp===0 && guard===2 && fence.hp===2 && horseLife>0");
tick(360);check("finished");
assert.deepEqual({...messages.at(-1)},{type:"sunrise",guard:2,horseLife:run("horseLife"),fenceLife:2,falls:0});
console.log("Passed: scrolling, combat zoom, health meters, recoil, seven gaps, lion vaults, attack countdown, fence destruction, both losses and rescue.");
