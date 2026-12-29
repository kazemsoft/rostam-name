import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const pack = join(root, "../../artwork/rostam");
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
  for(let i=0;i<length;i++){
    pixels[4*i+3]=outside[i] ? 0 : 255;
    if(outside[i]) pixels.fill(0,4*i,4*i+3);
  }
  return {pixels,w,h};
}

const move=decode(join(pack,"Rostam-Movement.png"));
const combat=decode(join(pack,"Rostam-Combat.png"));
const idle=decode(join(pack,"Rostam-Idle-Sprite.png"));
const files={};
function encode(name, pixels, w, h, ox, oy, factor){
  const filename=join(art,name+".webp");
  const width=Math.round(w*factor),height=Math.round(h*factor);
  execFileSync("ffmpeg",[
    "-y","-v","error","-f","rawvideo","-pix_fmt","rgba","-s",w+"x"+h,"-i","pipe:0","-frames:v","1",
    "-vf","scale="+width*2+":"+height*2+":flags=lanczos","-c:v","png","-threads","1",filename+".png"
  ],{input:pixels,maxBuffer:10_000_000});
  execFileSync("cwebp",["-quiet","-q","89","-alpha_q","100",filename+".png","-o",filename]);
  files[name]=[width,height,Math.round(ox*factor),Math.round(oy*factor),"data:image/webp;base64,"+readFileSync(filename).toString("base64")];
}
function pose(name,src,rect,pivot,scale,holes=[],onGround=false){
  const {pixels,w,h}=cut(src,rect,false,holes,onGround?pivot[1]:0);
  encode(name,pixels,w,h,pivot[0]-rect[0],pivot[1]-rect[1],scale);
}
// The source sheets share only the visual pose; these anchors register feet and hips
// in the same game coordinates, including when a pole or mace extends outwards.
encode("idle",idle.bytes,idle.width,idle.height,485,1514,.088);
pose("walk",move,[378,5,704,472],[537,469],.290,[[536,431]],true);
pose("crouch",move,[1169,75,1490,473],[1320,470],.290,[[1321,432]],true);
pose("rise",move,[44,487,373,960],[218,935],.290);
pose("apex",move,[389,487,734,833],[562,815],.290);
pose("fall",move,[751,500,1106,960],[943,951],.290);
pose("land",move,[1118,633,1520,988],[1330,978],.290,[[1294,940],[1409,945]],true);
pose("ready",combat,[82,0,430,350],[235,345],.405,[[224,314]],true);
pose("wind",combat,[550,0,904,350],[735,345],.405,[[735,316]],true);
pose("strike",combat,[1013,8,1502,350],[1240,344],.405,[[1248,313]],true);
pose("dodge",combat,[22,402,445,662],[261,654],.405,[[224,630]],true);
pose("recoil",combat,[1089,353,1460,664],[1260,660],.405,[[1300,620]],true);

{
  const loop=decode(process.argv[2] || join(pack,"Rostam-Walk-Loop.png"));
  const columns=3, rows=2;
  for(let row=0;row<rows;row++){
    for(let column=0;column<columns;column++){
      const x0=Math.floor(column*loop.width/columns),x1=Math.floor((column+1)*loop.width/columns);
      const y0=Math.floor(row*loop.height/rows),y1=Math.floor((row+1)*loop.height/rows);
      const rect=[x0,y0,x1,y1], cropped=cut(loop,rect,true);
      let left=cropped.w,right=0,top=cropped.h,bottom=0;
      for(let y=0;y<cropped.h;y++) for(let x=0;x<cropped.w;x++){
        if(cropped.pixels[(y*cropped.w+x)*4+3]){
          left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
        }
      }
      const frame=row*columns+column, factor=134/(bottom-top);
      const pivot=(left+right)/2;
      encode("step"+frame,cropped.pixels,cropped.w,cropped.h,pivot,bottom,factor);
      console.log("walk",frame,[left,top,right,bottom],factor.toFixed(3));
    }
  }
}
const turn=decode(join(pack,"Rostam-Turnaround.png"));
pose("front",turn,[33,0,500,990],[272,978],.137,[[255,913]],true);
pose("guard",combat,[550,350,938,665],[748,655],.405,[[739,607]],true);
const advanced=decode(join(pack,"Rostam-Advanced.png"));
// Each pivot is the pelvis on the horizontal axis and the lowest boot on the vertical.
const newFrames=[
  ["run0",190,330],["run1",524,346],["run2",881,345],["run3",1280,342],
  ["run4",185,675],["run5",526,706],["run6",883,705],["run7",1278,702],
  ["turn",178,1079],["rider",520,1071],["climb",861,1079],["smash",1265,1079]
];
for(const [i,[name,x,y]] of newFrames.entries()){
  const col=i%4,row=Math.floor(i/4),x0=col*362,y0=[0,360,720][row];
  const {pixels,w,h}=cut(advanced,[x0,y0,x0+362,y0+(row===2?366:360)],true);
  encode(name,pixels,w,h,x-x0,y-y0,.39);
}
files.forest="data:image/webp;base64,"+readFileSync(join(root,"../../artwork/environment/forest.webp")).toString("base64");
writeFileSync(join(root,"art.json"),JSON.stringify(files));
console.log(Object.keys(files));
