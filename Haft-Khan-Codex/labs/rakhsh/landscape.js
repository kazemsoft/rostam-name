// Shared scenery for the campaign and both training grounds. Distances are in the same world units as the actors.
const valley=imageFrom("data:image/webp;base64,__VALLEY__");
const trailArt=imageFrom("data:image/webp;base64,__TRAIL__");
const atlas={
  oak:[4,39,553,484], cypress:[601,0,350,527], bare:[989,12,547,514],
  log:[3,680,504,207], ruin:[513,617,510,290], cart:[1023,611,513,325]
};
const bridges=[[1370,1930,45],[3460,4070,58],[7550,8110,64],[11140,11720,47]];
// Gap endpoints are safe terrain, their open interiors have no collision floor.
const gaps=training?[]:[[5450,5690],[6675,7190],[8480,8740],[10345,10860],
  [12060,12330],[13125,13640],[14230,14470]];
const gapAt=x=>gaps.find(([a,b])=>x>a && x<b);
const doubleGap=([a,b])=>b-a>400;
const spans=[...bridges,...gaps].sort((a,b)=>a[0]-b[0]);
// Heights relative to the camp. Plateaus give props a level base.
const heights=[
  [0,0],[420,0],[680,-88],[835,-88],[1140,4],[1230,4],
  [1370,-42],[1930,-42],[2100,-30],[2350,0],[3000,0],
  [3270,-108],[3460,-108],[4070,6],[4280,6],[4520,82],[4680,82],
  [4782,6],[4920,6],[5070,-42],[5880,-42],[6110,45],[6280,45],
  [6500,-40],[7320,-40],[7550,-86],[8110,-55],[8310,12],[8920,12],
  [9120,78],[9270,78],[9560,-68],[9740,-68],[10200,3],[11000,3],
  [11140,-36],[11720,-36],[11910,40],[12540,40],[12720,-40],[12910,-40],
  [13060,-87],[13850,-87],[14100,15],[14660,15],[14840,-26],[W,-26]
];
function trailHeight(x){
  const n=heights.findIndex(p=>p[0]>=x);
  if(n<=0)return GROUND+(n===0?0:heights.at(-1)[1]);
  const [a,y]=heights[n-1], [b,z]=heights[n], u=(x-a)/(b-a);
  const bridge=bridges.find(span=>span[0]===a);
  if(bridge)return GROUND+lerp(y,z,u)+bridge[2]*4*u*(1-u);
  // Round the transitions at the ends, keeping the main slope gentle.
  const blend=u<.2?u*u/.32:u>.8?1-(1-u)*(1-u)/.32:(u-.1)/.8;
  return GROUND+lerp(y,z,blend);
}
function slopeAt(x){
  return Math.atan2(trailHeight(x+42)-trailHeight(x-42),84);
}
function drawOnSlope(x,grounded,draw){
  if(!grounded){draw();return;}
  const y=trailHeight(x);
  ctx.save();ctx.translate(x,y);ctx.rotate(slopeAt(x));ctx.translate(-x,-y);
  draw();ctx.restore();
}
function stamp(name,x,base,w,h){
  ctx.drawImage(trailArt,...atlas[name],x-w/2,base-h,w,h);
}
function noise(i){
  const v=Math.sin(i*53.144+32)*24834.7;
  return v-Math.floor(v);
}
function drawObstacle(t){
  if(!t.hp){drawCrate(t);return;}
  const y=groundAt(t.x);
  ellipse(t.x,y+3,t.w*.55,7,"#030e16bc");
  stamp(t.kind,t.x,y+4,t.w+7,t.h+7);
  if(t.flash)ellipse(t.x,y-t.h*.45,t.w*.45,t.h*.3,"#ffcf7440");
}
const farSpeed=.068;
function drawValley(height){
  // Use one panoramic view with overscan, never a repeated sky or a mirrored moon.
  const scroll=(camera+viewWidth/2-W/2)*farSpeed;
  const w=Math.max(wide+W*farSpeed,height*2.85);
  const h=Math.max(height,w/3);
  ctx.drawImage(valley,(wide-w)*.5-scroll,-(h-height)*.24,w,h);
  const haze=ctx.createLinearGradient(0,0,0,height);
  haze.addColorStop(0,"#031e36aa");haze.addColorStop(.52,"#2552781a");
  haze.addColorStop(.7,"#3d9aab17");haze.addColorStop(1,"#041726dd");
  ctx.fillStyle=haze;ctx.fillRect(0,0,wide,height);
  // Separate forest bands, with slow vertical drift when climbing.
  for(const [rate,spacing,alpha] of [[.23,148,.33],[.48,317,.58]]){
    const shift=(camera+viewWidth/2)*rate-wide/2;
    const ridge=x=>height*.92+47*Math.cos(x/306+rate*8)+23*Math.sin(x/135)-(cameraY-GROUND)*rate;
    const crest=[];
    for(let x=-15;x<=wide+15;x+=15)crest.push([x,ridge(x+shift)]);
    const bank=ctx.createLinearGradient(0,height*.76,0,height);
    bank.addColorStop(0,rate<.3?"#19566c":"#103444");bank.addColorStop(1,"#041726");
    path([...crest,[wide+15,height+155],[-15,height+155]],bank);
    ctx.globalAlpha=alpha;
    for(let i=Math.floor(shift/spacing)-1;i<=(shift+wide)/spacing+1;i++){
      const x=i*spacing-shift;
      const base=ridge(i*spacing)+20;
      const size=(rate<.3?138:205)*(1+noise(i)*.83);
      const oak=rate>.3 && i%4===0;
      stamp(oak?"oak":"cypress",x,base,size*(oak?1.18:.63),size);
    }
    ctx.globalAlpha=1;
  }
  ctx.globalAlpha=1;
  for(let i=0;i<36;i++){
    const x=(i*167-camera*.58+W*2+9*Math.sin(worldTime*.62+i))%wide;
    const y=height*(.45+noise(i+9)*.35)+9*Math.sin(worldTime*.8+i);
    ellipse(x,y,1.4,1.4,"rgba(255,230,156,"+(.2+.55*Math.sin(i+worldTime)**2)+")");
  }
}
function drawNearLayer(height){
  ctx.save();ctx.setTransform(renderScale,0,0,renderScale,0,0);
  // Silhouettes at the bottom of the view pass the camera faster than the path.
  const scroll=(camera+viewWidth*.5)*1.24-wide*.5;
  ctx.globalAlpha=.92;
  for(let i=Math.floor(scroll/298)-1;i*298<scroll+wide+230;i++){
    const x=i*298-scroll;
    const size=120+noise(i+4)*125;
    stamp(i%3===0?"cypress":"oak",x,height+size*.7,size*1.45,size);
  }
  ctx.restore();
}
function bridgeDeck(a,b,sag){
  const start=groundAt(a),end=groundAt(b);
  const rope=(x1,y1,x2,y2,drop,line,width)=>{
    ctx.beginPath();ctx.moveTo(x1,y1);
    ctx.quadraticCurveTo((x1+x2)/2,(y1+y2)/2+drop*2,x2,y2);
    ctx.strokeStyle=line;ctx.lineWidth=width;ctx.stroke();
  };
  const n=24,d=(b-a)/n;
  // Stays and planking follow the same sag as the collision surface.
  for(let i=0;i<n;i++){
    const x=a+i*d,y=groundAt(x),v=groundAt(x+d);
    path([[x-1,y],[x+d,v],[x+d,v+17],[x-1,y+18]],i%4?"#392b23":"#56331f","#100f14",2);
    path([[x,y],[x+d-2,v]],null,i%3?"#cc9459":"#f5c27b",3);
    if(i%2===0)path([[x,y-68],[x,y+20]],null,"#161d22",4);
  }
  for(const offset of [-68,-43,18]){
    rope(a,start+offset,b,end+offset,sag,"#0c1820",offset===-43?3:6);
  }
  for(const x of [a,b]){
    const y=groundAt(x);
    path([[x,y+45],[x,y-92]],null,"#09131d",15);
    path([[x+2,y-2],[x+2,y-91]],null,"#98653b",3);
    for(let k=0;k<4;k++)path([[x-9,y-74+k*4],[x+9,y-72+k*4]],null,"#ce9a5c",2);
    torch(x,y-95);
  }
}
function torch(x,y){
  const glow=ctx.createRadialGradient(x,y-14,0,x,y-14,84);
  glow.addColorStop(0,"#ffb541aa");glow.addColorStop(1,"#ff922100");
  ctx.fillStyle=glow;ctx.fillRect(x-85,y-100,170,170);
  path([[x-12,y-3],[x+12,y-3],[x+6,y+9],[x-6,y+9]],"#30241b","#100f14",2);
  for(let i=0;i<3;i++){
    const h=34-i*9+5*Math.sin(worldTime*9+i*x),d=9-i*2.6;
    ctx.beginPath();ctx.moveTo(x-d,y-3);
    ctx.quadraticCurveTo(x-d*1.5,y-h*.45,x+7*Math.sin(worldTime*7+x),y-h);
    ctx.quadraticCurveTo(x+d*2,y-h*.35,x+d,y-3);
    ctx.fillStyle=["#ef6526","#ffbd39","#fff6bb"][i];ctx.fill();
  }
}
const treeLine=[
  ["oak",90,475],["cypress",512,240],["bare",974,312],["cypress",1312,290],
  ["oak",2105,400],["bare",2398,201],["cypress",3065,293],["bare",3305,350],
  ["cypress",4140,296],["bare",4518,254],["oak",5125,492],
  ["bare",5910,321],["cypress",6600,274],["oak",7470,370],
  ["cypress",8250,262],["bare",9050,337],["oak",9640,420],
  ["cypress",10200,251],["bare",11110,343],["oak",11780,369],
  ["bare",12630,314],["cypress",12900,233],["oak",13960,418],
  ["bare",14680,258],["oak",15176,450]
];
function cliff(a,b){
  if(b<camera-60 || a>camera+viewWidth+60)return;
  const from=Math.max(a,Math.floor((camera-50)/10)*10);
  const to=Math.min(b,Math.ceil((camera+viewWidth+50)/10)*10);
  const rim=[];
  for(let x=from;x<to;x+=8)rim.push([x,groundAt(x)]);
  rim.push([to,groundAt(to)]);
  const rock=ctx.createLinearGradient(0,groundAt((a+b)/2)-30,0,groundAt((a+b)/2)+198);
  rock.addColorStop(0,"#112a32");rock.addColorStop(1,"#040e19");
  const edge=[[to-18,groundAt(to)+62],[to+6,groundAt(to)+100],[to-12,1120],
    [from+18,1120],[from-6,groundAt(from)+110],[from+16,groundAt(from)+38]];
  path([...rim,...edge],rock);
  for(let x=Math.ceil(Math.max(a+16,from)/37)*37;x<Math.min(b-16,to);x+=37){
    const y=groundAt(x),depth=32+noise(x)*127;
    path([[x-17,y+14],[x+17,y+16],[x+8,y+depth*.75],[x-10,y+depth],[x-3,y+42]],
      noise(x+7)>.47?"#04101c80":"#20373b45");
    if(noise(x+11)>.5)path([[x-10,y+24],[x+1,y+38],[x-8,y+68]],null,"#04111a",2);
  }
  path(rim,null,"#04131b",13);
  path(rim,null,"#527668",4);
  for(let x=Math.ceil(from/6)*6;x<to;x+=6){
    const y=groundAt(x),n=noise(x),h=3+n*n*19;
    path([[x-4,y],[x-2,y-h*.65],[x+1,y-3],[x+2+n*5,y-h],[x+4,y-2],[x+10,y-8],[x+6,y+1]],n>.72?"#132e32":"#1c413f");
    if(n>.7)path([[x,y+1],[x+6,y+1]],null,"#a4ae72",1.4);
    if(n<.14)path([[x-5,y+5],[x+6,y+4],[x-1,y+17+n*198]],"#061823");
    if(n<.034){
      const len=52+105*noise(x-6);
      const ends=[];
      for(let j=0;j<len;j+=7)ends.push([x+Math.sin(j*.057)*4,y+2+j]);
      path(ends,null,"#04151b",2);
      for(let j=1;j<ends.length-1;j+=2){
        const [u,v]=ends[j],sign=j%4===1?-1:1;
        path([[u,v],[u+7*sign,v+4],[u+11*sign,v+14],[u+3*sign,v+8]],"#09232a");
      }
    }
  }
}
function drawGap(a,b){
  const count=doubleGap([a,b])?2:1;
  for(const [x,side] of [[a,-1],[b,1]]){
    const y=groundAt(x),px=x+side*35;
    path([[x,y],[px+side*32,y]],null,"#fbd794",4);
    path([[px,y],[px,y-93]],null,"#14212a",9);
    path([[px-2,y],[px-2,y-91]],null,"#97623b",3);
    const top=y-101,h=29+count*21;
    path([[px-24,top],[px+24,top],[px+24,top+h-9],[px,top+h],[px-24,top+h-9]],
      count===2?"#7a291d":"#074744","#efbd68",2.5);
    for(let i=0;i<count;i++){
      const v=top+13+21*i;
      path([[px-12,v+12],[px,v],[px+12,v+12]],null,"#fff1b1",6);
    }
    for(let i=0;i<5;i++){
      const t=(worldTime*.53+i*.2)%1;
      ctx.globalAlpha=Math.sin(t*Math.PI)*.78;
      ellipse(x-side*(20+i*10),y+105-136*t,2.4,2.4,"#ffeab1");
    }
    ctx.globalAlpha=1;
  }
}
function drawTrail(){
  for(const [name,x,h] of treeLine){
    if(x+h<camera || x-h>camera+viewWidth)continue;
    stamp(name,x,groundAt(x)+10,h*(name==="cypress" ? .67 : 1.04),h);
  }
  let end=0;
  for(const [a,b,sag] of spans){
    cliff(end,a);
    if(b>=camera-90 && a<=camera+viewWidth+90){
      if(sag)bridgeDeck(a,b,sag);
      else drawGap(a,b);
    }
    end=b;
  }
  cliff(end,W);
}
