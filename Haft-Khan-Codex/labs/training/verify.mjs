import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";

class Node {
  handlers=new Map();
  dataset={};
  classes=new Set();
  classList={
    add:key=>this.classes.add(key),remove:key=>this.classes.delete(key),
    toggle:(key,on)=>on?this.classes.add(key):this.classes.delete(key)
  };
  showModal(){this.open=true}
  close(){this.open=false}
  blur(){}
  setAttribute(){}
  setPointerCapture(){}
  addEventListener(name,fn){
    const list=this.handlers.get(name)||[];
    list.push(fn);
    this.handlers.set(name,list);
  }
  emit(name,fields){
    for(const fn of this.handlers.get(name)||[])fn({target:this,preventDefault(){},...fields});
  }
}
async function practice(actor){
  const horse=actor==="rakhsh";
  const html=readFileSync(new URL("../"+actor+"/index.html",import.meta.url),"utf8");
  assert.doesNotMatch(html,/__[A-Z_]+__/);
  const elements=new Map(),frames=[],window=new Node();
  const id=name=>{
    if(!elements.has(name))elements.set(name,new Node());
    return elements.get(name);
  };
  const compact=new Node(),portrait=new Node();
  compact.matches=false;portrait.matches=false;
  window.matchMedia=query=>query.includes("orientation")?portrait:compact;
  const pads=["left","right","jump","dodge",...(horse?["kick"]:["attack","power","guard","mount"])].map(name=>{
    assert.ok(html.includes('data-action="'+name+'"'),"missing mobile icon "+name);
    const button=id(name);button.dataset[horse?"input":"control"]=name;return button;
  });
  const canvas=id("canvas"),stage=id("stage");
  canvas.parentElement=Object.assign(stage,{clientWidth:1260,clientHeight:660});
  const ctx=new Proxy({}, {get(_,key){
    if(key==="createLinearGradient"||key==="createRadialGradient")return ()=>({addColorStop(){}});
    return ()=>{};
  }});
  canvas.getContext=()=>ctx;
  const sandbox=vm.createContext({
    HTMLButtonElement:Node,window,location:{search:""},
    document:{documentElement:new Node(),getElementById:id,querySelectorAll:()=>pads,addEventListener(){}},
    Image:class{naturalWidth=800;complete=true},
    requestAnimationFrame:fn=>frames.push(fn)
  });
  const script=html.match(/<script>([\s\S]+)<\/script>/)[1];
  vm.runInContext(script.replace("\n})();","\ndocument.probe=code=>eval(code);\n})();"),sandbox);
  await new Promise(resolve=>setImmediate(resolve));
  const run=sandbox.document.probe;
  const tick=n=>run("for(let i=0;i<"+n+";i++)step(STEP)");
  const press=(code,n=4)=>{
    window.emit("keydown",{target:{},code});tick(n);window.emit("keyup",{code});
  };
  const at=name=>assert.equal(run("currentSkill()"),name,actor+" "+id("instruction").textContent);
  frames.shift()(1000);
  assert.ok(run("training && W>=15000 && gaps.length===0 && bridges.length===4"));
  if(horse)assert.equal(run("lion"),null);
  else{
    for(const name of ["jump","grunt","battle","step","swish","shield","land","impact","hoof","neigh","smash"]){
      const actor=["hoof","neigh","smash"].includes(name)?"rakhsh":"rostam";
      const file=readFileSync(new URL("../"+actor+"/sounds/"+name+".mp3",import.meta.url));
      assert.ok(file.length>500 && run("heroClips."+name)===file.toString("base64"),name);
    }
    id("heroSound").onclick();assert.equal(run("heroSoundEnabled"),false);
    id("heroSound").onclick();assert.equal(run("heroSoundEnabled"),true);
  }
  assert.match(id("keys").innerHTML,/<kbd>/);
  compact.matches=true;compact.emit("change",{});
  assert.equal(id("keys").innerHTML,"");
  id("left").emit("pointerdown",{button:0,pointerId:1});
  portrait.matches=true;portrait.emit("change",{});
  assert.ok(id("rotateScreen").open);
  const position=run("player.x");
  frames.shift()(1010);
  window.emit("keydown",{target:{},code:"ArrowRight"});
  frames.shift()(1030);
  assert.equal(run("player.x"),position);
  assert.equal(run("pointers.size"),0);
  assert.equal(run("moveInput()"),0);
  portrait.matches=false;portrait.emit("change",{});
  assert.equal(id("rotateScreen").open,false);
  compact.matches=false;compact.emit("change",{});
  assert.match(id("keys").innerHTML,/<kbd>/);
  at("move");press("KeyX");tick(120);at("move");
  id("left").emit("pointerdown",{button:0,pointerId:1});
  tick(60);id("left").emit("pointerup",{pointerId:1});
  assert.equal(stage.dataset.coach,"right");
  press("ArrowRight",66);tick(125);
  {
    at("run");press("ArrowRight",122);tick(120);
  }
  at("jump");press("Space");tick(140);
  {
    at("double");press("Space");tick(145);at("double");
    press("Space",59);tick(145);
  }
  at("dodge");press("ShiftLeft");tick(140);
  at("hit");press("KeyX");tick(180);at("hit");
  press("ArrowRight",98);tick(10);press("KeyX");tick(150);
  at("air");press("KeyX");tick(90);at("air");
  compact.matches=true;compact.emit("change",{});
  const suggested=()=>pads.filter(p=>p.classes.has("suggest")).map(p=>p.dataset[horse?"input":"control"]);
  assert.deepEqual(suggested(),["jump"]);
  press("Space",17);assert.deepEqual(suggested(),[horse?"kick":"attack"]);
  press("KeyX");tick(155);
  if(horse){
    at("stomp");
    window.emit("keydown",{target:{},code:"ArrowRight"});press("Space");tick(110);
    window.emit("keyup",{code:"ArrowRight"});tick(160);
  }else{
    at("guard");assert.deepEqual(suggested(),["guard"]);press("KeyC",25);tick(70);at("guard");
    assert.ok(run("!player.ball && !player.guarding && !success"));
    press("KeyC",90);
    assert.ok(run("player.ball.blocked && player.vigor<100"));
    tick(120);
    at("power");press("KeyQ");tick(120);at("power");
    assert.equal(run("player.powerWait"),0,"a miss during instruction must not cost a minute");
    press("ArrowRight",112);press("KeyQ");tick(68);
    assert.equal(run("player.vigor"),40);
    assert.equal(run("stats.damage"),110);
    tick(140);at("mount");assert.deepEqual(suggested(),["mount"]);press("KeyE");tick(290);
    at("ride");press("ArrowRight",150);tick(110);
    at("dismount");press("KeyE");tick(190);
    assert.ok(run("!player.riding && steed && player.powerWait>0"));
    press("KeyQ");assert.equal(run("player.power"),0);
    tick(run("Math.round(player.powerWait/STEP)-6"));
    press("KeyQ");assert.ok(run("!player.power && player.powerWait>0"));
    tick(2);assert.equal(run("player.powerWait"),0);assert.equal(run("player.vigor"),100);
    press("KeyQ");assert.ok(run("player.power>0 && player.powerWait>59"));
  }
  at("done");assert.deepEqual(suggested(),[]);assert.ok(run("freeTargets.length>=12"));
  id("restart").onclick();at("move");assert.equal(run("target"),null);
  id("free").onclick();tick(2);at("free");frames.shift()(1020);
  const before=run("camera");
  if(horse){window.emit("keydown",{target:{},code:"ArrowLeft"});tick(46);press("Space",65);tick(155);window.emit("keyup",{code:"ArrowLeft"})}
  else{
    press("ArrowLeft",15);assert.equal(run("actionFrame().name"),"front");
    press("ArrowLeft",425);assert.equal(run("player.heading"),-1);
  }
  for(let i=1;i<=16;i++)frames.shift()(1020+30*i);
  assert.ok(run("camera")<before-450);
  assert.ok(run("grounded() && player.y===groundAt(player.x)"));
  id("free").onclick();at("move");
  console.log("Passed "+actor+" guided lessons, wrong inputs, free practice, scrolling and restart.");
}
await practice("rostam");
await practice("rakhsh");
