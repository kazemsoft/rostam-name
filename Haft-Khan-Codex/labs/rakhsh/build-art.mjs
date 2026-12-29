import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const art = join(root, "art");
mkdirSync(art,{recursive:true});
function decode(file) {
  const size = execFileSync("ffprobe", ["-v","error","-select_streams","v:0","-show_entries","stream=width,height","-of","csv=p=0",file], {encoding:"utf8"}).trim().split(",").map(Number);
  const bytes = execFileSync("ffmpeg", ["-v","error","-i",file,"-frames:v","1","-threads","1","-pix_fmt","rgba","-f","rawvideo","pipe:1"], {maxBuffer:24_000_000});
  return {width:size[0],height:size[1],bytes};
}

function cut(image, bounds, white, holes=[], baseline=0) {
  const [x0,y0,x1,y1] = bounds;
  const w=x1-x0, h=y1-y0, length=w*h;
  const pixels=Buffer.alloc(length*4);
  const inside = new Uint8Array(length);
  for(let y=0;y<h;y++) {
    image.bytes.copy(pixels,y*w*4,((y+y0)*image.width+x0)*4,((y+y0)*image.width+x1)*4);
    for(let x=0;x<w;x++){
      const i=y*w+x,p=i*4;
      const r=pixels[p],g=pixels[p+1],b=pixels[p+2];
      if(baseline && y+y0>baseline-14 && r>159 && g>125 && b>95 && r-g<44 && r-b<66) continue;
      if (white) inside[i] = Math.min(r,g,b)<222 && Math.max(r,g,b)<254;
      else inside[i] = Number(r<192 || r-g>62 || r-b>120 || b>g+8 || (r<218 && g<160 && b<130));
    }
  }

  // Keep the main connected silhouette and close its interior cutout mask.
  const visited = new Uint8Array(length), main = new Uint8Array(length), queue = new Int32Array(length);
  let largest=0;
  function flood(start, pass, mark){
    let head=0,tail=1;
    queue[0]=start;
    mark[start]=1;
    while(head<tail){
      const p=queue[head++],x=p%w,y=Math.floor(p/w);
      if(x>0) add(p-1);
      if(x+1<w) add(p+1);
      if(y>0) add(p-w);
      if(y+1<h) add(p+w);
    }
    function add(p){
      if(!mark[p] && pass(p)){mark[p]=1;queue[tail++]=p;}
    }
    return tail;
  }
  for (let i=0;i<length;i++){
    if(!inside[i] || visited[i]) continue;
    const size=flood(i,p=>inside[p],visited);
    if(size>largest){
      main.fill(0);
      largest=size;
      for(let j=0;j<size;j++) main[queue[j]]=1;
    }
  }
  if(largest < length*0.055) throw Error("Small silhouette: " + bounds.join(","));
  const outside=new Uint8Array(length);
  for(let x=0;x<w;x++){
    for(const i of [x,(h-1)*w+x]) if(!main[i]&&!outside[i]) flood(i,p=>!main[p],outside);
  }
  for(let y=0;y<h;y++){
    for(const i of [y*w,y*w+w-1]) if(!main[i]&&!outside[i]) flood(i,p=>!main[p],outside);
  }
  for(const [x,y] of holes){
    const i=(y-y0)*w+x-x0;
    if(!main[i]&&!outside[i]) flood(i,p=>!main[p],outside);
  }
  if(white){
    const checked=new Uint8Array(length);
    for(let i=0;i<length;i++){
      if(main[i] || outside[i] || checked[i]) continue;
      const count=flood(i,p=>!main[p]&&!outside[p],checked);
      let light=0;
      for(let j=0;j<count;j++){
        const p=queue[j]*4,r=pixels[p],g=pixels[p+1],b=pixels[p+2];
        if(Math.min(r,g,b)>231 && Math.max(r,g,b)-Math.min(r,g,b)<15) light++;
      }
      if(count>=15 && light/count>.75) for(let j=0;j<count;j++) outside[queue[j]]=1;
    }
  }
  for(let i=0;i<length;i++){
    pixels[4*i+3]=outside[i] ? 0 : 255;
    if(outside[i]) pixels.fill(0,4*i,4*i+3);
  }
  return {pixels,w,h};
}

const files={};
function encode(name, pixels, w, h, ox, oy, factor){
  const filename=join(art,name+".png");
  const width=Math.round(w*factor),height=Math.round(h*factor);
  execFileSync("ffmpeg",[
    "-y","-v","error","-f","rawvideo","-pix_fmt","rgba","-s",w+"x"+h,"-i","pipe:0","-frames:v","1",
    "-vf","scale="+width*2+":"+height*2+":flags=lanczos","-c:v","png","-threads","1",filename
  ],{input:pixels,maxBuffer:10_000_000});
  files[name]=[width,height,Math.round(ox*factor),Math.round(oy*factor),"data:image/png;base64,"+readFileSync(filename).toString("base64")];
}
const horse=decode(process.argv[2] || join(root,"../../artwork/rakhsh/Rakhsh-Movement.png"));
const lion=decode(process.argv[3] || join(root,"../../artwork/rakhsh/Lion-Movement.png"));
const rearKick=decode(process.argv[4] || join(root,"../../artwork/rakhsh/Rakhsh-Rear-Kicks.png"));
function frame(name,source,rect,pivot,scale){
  const {pixels,w,h}=cut(source,rect,true);
  encode(name,pixels,w,h,pivot[0]-rect[0],pivot[1]-rect[1],scale);
}
frame("horse0",horse,[28,0,492,312],[239,302],.397);
frame("horse1",horse,[518,0,1009,310],[754,302],.397);
frame("horse2",horse,[1027,0,1536,310],[1252,297],.397);
frame("horse3",horse,[29,312,481,680],[250,669],.397);
frame("horse4",horse,[535,314,1010,589],[753,577],.397);
frame("horse5",horse,[1029,337,1536,644],[1289,630],.397);
frame("horse6",rearKick,[0,233,753,805],[304,784],.245);
frame("horse7",rearKick,[770,232,1536,681],[1074,655],.241);
frame("horse8",horse,[1015,755,1536,1004],[1274,982],.397);
frame("lion0",lion,[32,0,720,461],[357,445],.255);
frame("lion1",lion,[793,101,1536,456],[1122,440],.255);
frame("lion2",lion,[0,503,765,934],[348,913],.255);
frame("lion3",lion,[796,621,1536,967],[1125,955],.255);
// This sheet already has an alpha channel. Keep the fine fur and use paw/hoof pivots.
let turns=decode(join(root,"../../artwork/rakhsh/Turns-Rest.png"));
function transparentFrame(name,x,y,w,h,footX,footY,scale){
  const pixels=Buffer.alloc(w*h*4);
  for(let row=0;row<h;row++){
    const start=((y+row)*turns.width+x)*4;
    turns.bytes.copy(pixels,row*w*4,start,start+w*4);
  }
  encode(name,pixels,w,h,footX-x,footY-y,scale);
}
transparentFrame("horseTurn1",20,30,392,376,221,393,.34);
transparentFrame("horseTurn2",450,30,342,376,629,392,.34);
transparentFrame("horseTurn3",960,20,170,391,1046,400,.323);
transparentFrame("lionTurn1",15,450,412,355,209,785,.35);
transparentFrame("lionTurn2",450,440,384,370,633,792,.335);
transparentFrame("lionTurn3",930,430,232,380,1046,793,.32);
transparentFrame("lionSit",14,856,380,346,180,1169,.36);
transparentFrame("lionPant",401,970,423,225,607,1166,.42);
transparentFrame("lionRest",832,990,422,205,1036,1165,.42);
turns=decode(join(root,"../../artwork/rakhsh/Lion-Trot.png"));
transparentFrame("lionStep0",0,0,768,490,340,440,.255);
transparentFrame("lionStep1",768,0,768,490,1090,448,.255);
transparentFrame("lionStep2",0,508,768,500,340,947,.255);
transparentFrame("lionStep3",768,508,768,500,1090,960,.255);
turns=decode(join(root,"../../artwork/rakhsh/Rakhsh-Run.png"));
transparentFrame("horseRun0",0,0,768,490,417,456,.265);
transparentFrame("horseRun1",768,0,768,490,1172,443,.265);
transparentFrame("horseRun2",0,510,768,490,410,950,.265);
transparentFrame("horseRun3",768,510,768,490,1172,951,.265);
const story=decode(join(root,"../../artwork/rostam/Rostam-Story.png"));
const sleeper=cut(story,[0,80,510,375],false);
encode("sleep",sleeper.pixels,sleeper.w,sleeper.h,255,269,.315);
for(const [name,x,y,w,h,foot,scale] of [
  ["awake",514,0,506,410,387,.32],
  ["tracks",1026,0,508,412,396,.36],
  ["thanks",0,420,505,604,1009,.32]
]){
  const pose=cut(story,[x,y,x+w,y+h],false,name==="thanks"?[[245,935]]:[]);
  encode(name,pose.pixels,w,h,w/2,foot-y,scale);
}
const forestFile=join(art,"forest.jpg");
execFileSync("ffmpeg",["-y","-v","error","-i",join(root,"../../artwork/environment/forest.webp"),"-frames:v","1","-c:v","mjpeg","-q:v","3",forestFile]);
files.forest="data:image/jpeg;base64,"+readFileSync(forestFile).toString("base64");
writeFileSync(join(root,"art.json"),JSON.stringify(files));
await import("../../scripts/build.mjs");
console.log(Object.keys(files));
