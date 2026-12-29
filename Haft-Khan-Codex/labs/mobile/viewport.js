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
