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
  addEventListener(name,fn){this.handlers.set(name,fn);}
  setPointerCapture(){}
  send(name,values={}){
    this.handlers.get(name)?.({target:this,preventDefault(){},...values});
  }
}
function byId(name){
  if(!elements.has(name)) elements.set(name,new Element());
  return elements.get(name);
}
const pads=Object.fromEntries(["left","right","jump","dodge","attack"].map(name=>{
  const pad=new Element();pad.dataset.control=name;return [name,pad];
}));
const drawingContext=new Proxy({},{
  get(_target,prop){
    if(prop==="createLinearGradient") return ()=>({addColorStop(){}});
    if(prop==="drawImage") return ()=>calls.draw++;
    return ()=>{};
  }
});
const canvas=byId("canvas");
canvas.parentElement={clientWidth:960,clientHeight:410};
canvas.getContext=()=>drawingContext;
const sandbox=vm.createContext({
  Image:class { naturalWidth=800; },
  HTMLButtonElement:Element,
  document:{getElementById:byId,querySelectorAll:()=>Object.values(pads),addEventListener(){}},
  window:{devicePixelRatio:1,addEventListener:(name,fn)=>windowHandlers.set(name,fn)},
  requestAnimationFrame:fn=>frames.push(fn)
});
const run=code=>vm.runInContext(code,sandbox);
// Keep the isolated tests of platforms, dummy AI and collision timings.
run(script.replace("const training=true","const training=false").replace("(() => {","").replace("\n})();",""));
assert.equal(run("walkFrames.length"),6);
for(const line of run("Object.values(assetData)")){
  const url=Array.isArray(line)?line[4]:line;
  const bytes=Buffer.from(url.split(",")[1],"base64");
  assert.equal(bytes.subarray(0,4).toString(),"RIFF");
  assert.equal(bytes.subarray(8,12).toString(),"WEBP");
}
frames.shift()(1000);
assert.ok(calls.draw>=2,"background and sprite draw");
const tick=n=>run("for(let i=0;i<"+n+";i++) step(STEP)");
const press=(name,code)=>windowHandlers.get(name)({code,preventDefault(){},target:{}});
const down=code=>press("keydown",code);
const up=code=>press("keyup",code);

down("ArrowRight");
const walked = new Set();
for(let i=0;i<99;i++){
  tick(1);
  walked.add(run("actionFrame().name"));
}
assert.ok(run("player.x")>325);
assert.equal([...walked].filter(x=>x.startsWith("step")).length,6);
up("ArrowRight");tick(24);
assert.equal(run("actionFrame().state"),"idle");
down("ArrowLeft");tick(17);up("ArrowLeft");
assert.equal(run("player.face"),-1);
assert.ok(run("player.vx")<0);

byId("reset").send("click");
down("Space");tick(28);up("Space");
assert.ok(run("player.y")<260);
assert.equal(run("player.grounded"),false);
tick(70);
assert.equal(run("player.y"),329);
assert.equal(run("player.grounded"),true);

byId("reset").send("click");
run("player.x=688;");
pads.right.send("pointerdown",{button:0,pointerId:1});
pads.jump.send("pointerdown",{button:0,pointerId:2});
tick(66);
pads.jump.send("pointerup",{pointerId:2});
pads.right.send("pointercancel",{pointerId:1});
assert.equal(run("pointers.size"),0);
assert.equal(run("player.y"),260);
assert.equal(run("player.grounded"),true);

byId("reset").send("click");
down("KeyX");tick(69);up("KeyX");
assert.equal(run("stats.hits"),0);
run("player.x=428;");
down("KeyX");tick(48);up("KeyX");
assert.equal(run("stats.hits"),1);
tick(16);
assert.equal(run("stats.hits"),1,"each swing counts once");

byId("reset").send("click");
run("player.x=428;dummy.timer=.001;");
tick(85);
assert.equal(run("dummy.phase"),"warn");
down("ArrowLeft");down("ShiftLeft");tick(24);
up("ArrowLeft");up("ShiftLeft");
assert.equal(run("dummy.phase"),"swing");
assert.equal(run("stats.dodges"),1);
assert.ok(run("player.x")<344);
assert.ok(run("player.dodgeCooldown")>0);

byId("reset").send("click");
run("player.x=428;dummy.timer=.001;");
tick(109);
assert.ok(run("player.stagger")>0);
assert.equal(run("stats.dodges"),0);
windowHandlers.get("blur")();
assert.equal(run("keyboard.size+pointers.size"),0);

Object.assign(canvas.parentElement,{clientWidth:375,clientHeight:308});
run("resize()");
assert.ok(run("viewWidth")<600);
frames.shift()(1017);
assert.equal(byId("action").textContent,"برخورد");
console.log("Passed: asset decoding headers, canvas render calls, all six walk frames, steering, jump, landed on first platform, simultaneous touch, missed/in-range attack, one hit per swing, dodge timing, dummy contact, responsive viewport and reset.");
