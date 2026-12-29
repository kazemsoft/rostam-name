// The menu owns rotation during a campaign. The game iframe only needs the touch layout.
const playWindow=window.frameElement?.hasAttribute("srcdoc") ? window.parent : window;
const compactView=playWindow.matchMedia?.("(pointer: coarse), (max-width: 820px), (max-width: 1100px) and (max-height: 600px)");
const upright=window.matchMedia?.("(orientation: portrait)");
const handheld=()=>!!compactView?.matches;
let rotateBlocked=false;
function setTouchLayout(){
  document.documentElement.classList.toggle("handheld",handheld());
}
if(compactView){
  setTouchLayout();
  compactView.addEventListener("change",setTouchLayout);
}
function landscapeGate(onChange,onBack){
  if(!compactView)return ()=>{};
  const dialog=document.getElementById("rotateScreen");
  let active=false;
  function sync(){
    const block=active && handheld() && upright.matches;
    if(block===rotateBlocked)return;
    rotateBlocked=block;
    if(block)dialog.showModal();
    else dialog.close();
    onChange(block);
  }
  dialog.addEventListener("cancel",e=>e.preventDefault());
  document.getElementById("turnBack").onclick=onBack;
  upright.addEventListener("change",sync);
  compactView.addEventListener("change",sync);
  return enabled=>{active=enabled;sync()};
}

// Keep fullscreen on the outer document. A navigation to a new document would end it.
function gameDisplay(){
  const root=document.documentElement;
  const enter=root?.requestFullscreen || root?.webkitRequestFullscreen;
  const exit=document.exitFullscreen || document.webkitExitFullscreen;
  const current=()=>document.fullscreenElement || document.webkitFullscreenElement;
  const available=!!enter && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true);
  let waiting=false,attempting=false;
  async function request(){
    if(!available || attempting || current() || document.hidden)return;
    attempting=true;
    try{
      if(root.requestFullscreen)await root.requestFullscreen({navigationUI:"hide"});
      else await enter.call(root);
      if(current())waiting=false;
    }catch{
      // Rotation alone may not grant user activation. Keep the game playable.
    }finally{attempting=false}
  }
  function begin(){
    if(!available || current())return;
    waiting=true;
    // Use the initiating tap even if the player still needs to turn the phone.
    request();
  }
  function retry(){
    if(waiting && !upright?.matches){
      waiting=false;
      request();
    }
  }
  function observe(){
    if(!available || window.parent!==window)return;
    const rotated=()=>{if(waiting && handheld() && !upright.matches)request()};
    upright?.addEventListener("change",rotated);
    window.screen?.orientation?.addEventListener?.("change",rotated);
    document.addEventListener("pointerup",retry,true);
    document.addEventListener("keydown",event=>{
      if(!event.repeat && event.key!=="Escape")retry();
    },true);
    // An explicit exit must not be undone by the next movement key.
    for(const type of ["fullscreenchange","webkitfullscreenchange"]){
      document.addEventListener(type,()=>{waiting=false});
    }
  }
  observe();
  return {
    available,current,begin,retry,
    arm(){waiting=available && !current()},
    cancel(){waiting=false},
    async toggle(){
      waiting=false;
      if(!current())return request();
      if(exit)await exit.call(document);
    }
  };
}
const playScreen=gameDisplay();
