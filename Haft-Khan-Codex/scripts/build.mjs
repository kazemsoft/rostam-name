import { readFileSync, writeFileSync } from "node:fs";
import { addIcons } from "../labs/mobile/icons.mjs";

const shared=(file,encoding="utf8")=>readFileSync(new URL("../labs/"+file,import.meta.url),encoding);
const viewport=shared("mobile/viewport.js");
const rotateScreen=shared("mobile/rotate.html");
const rotateStyle=shared("mobile/rotate.css");
const touchStyle=shared("mobile/controls.css");
const landscape=shared("rakhsh/landscape.js");
const arad='@font-face{font-family:Arad;src:url(data:font/woff2;base64,'+shared("menu/assets/AradVF.woff2","base64")+') format("woff2");font-weight:100 1000;font-display:swap}';
const practiceStyle=arad+shared("training/style.css")
  .replace("__ARIO__",shared("menu/assets/ArioVF.woff2","base64"));
let adventure;
for (const lab of ["rostam", "rakhsh"]) {
  const directory = new URL(`../labs/${lab}/`, import.meta.url);
  const template = readFileSync(new URL("template.html", directory), "utf8");
  const art = readFileSync(new URL("art.json", directory), "utf8");
  if (template.split("__ART__").length !== 2) throw new Error(`${lab}: expected one art placeholder`);
  JSON.parse(art);
  let html = template.replace("__ART__", art)
    .replace("/* LANDSCAPE */",()=>landscape)
    .replace("__VALLEY__",shared("rakhsh/valley.webp","base64"))
    .replace("__TRAIL__",shared("rakhsh/trail.webp","base64"));
  html=addIcons(html).replace("/* TRAINING */",()=>viewport+"\n/* TRAINING */");
  if (lab === "rakhsh") {
    const sounds = {};
    for (const name of ["roar", "neigh", "hoof", "hit", "smash"]) {
      sounds[name] = readFileSync(new URL(`sounds/${name}.mp3`, directory), "base64");
    }
    html = html
      .replace("__SOUNDS__", JSON.stringify(sounds))
      .replace("__PLAYER__",readFileSync(new URL("../menu/assets/Rakhsh.webp",directory),"base64"))
      .replace("__ENEMY__",readFileSync(new URL("../menu/assets/Lion.webp",directory),"base64"));
    adventure = html.replace("const campaign=false;", "const campaign=true;")
      .replace("<style>",()=>"<style>"+arad)
      .replace("</style>",()=>touchStyle+"\n</style>");
  }
  if(lab==="rostam"){
    const horses=Object.entries(JSON.parse(shared("rakhsh/art.json"))).filter(([name])=>name.startsWith("horse"));
    const sounds={};
    for(const name of ["jump","grunt","battle","step","swish","shield","land","impact"])
      sounds[name]=shared("rostam/sounds/"+name+".mp3","base64");
    for(const name of ["neigh","hoof","smash"])
      sounds[name]=shared("rakhsh/sounds/"+name+".mp3","base64");
    const hero=shared("rostam/hero.js")
      .replace("__HERO_SOUNDS__",JSON.stringify(sounds))
      .replace("__MOUNT__",JSON.stringify(Object.fromEntries(horses)));
    html=html.replace("/* HERO */",()=>hero);
  }
  html=html.replace("</style>",()=>practiceStyle+rotateStyle+touchStyle+"\n</style>")
    .replace("</main>",()=>"</main>"+rotateScreen)
    .replace(/<main[^>]*>/,tag=>tag+shared("training/bar.html"))
    .replace("</canvas>",()=>"</canvas>"+shared("training/coach.html"))
    .replace("/* TRAINING */",()=>shared("training/lessons.js"));
  writeFileSync(new URL("index.html", directory), html);
  console.log(`Built labs/${lab}/index.html`);
}

const menu = new URL("../labs/menu/", import.meta.url);
const assets = {
  ARIO: "assets/ArioVF.woff2",
  ARAD: "assets/AradVF.woff2",
  NIGHT: "assets/moonrise.webp",
  SUN: "assets/sunset.webp",
  VICTORY: "assets/Victory.mp3",
  HOOF: "../rakhsh/sounds/hoof.mp3",
  FOREST: "assets/Forest-Desert.webp",
  GARDEN: "assets/Dragon-Garden-Pasture.webp",
  DAWN: "assets/Dawn.webp",
  CAVE: "assets/Camp-Cave-Prologue.webp",
};
let menuHtml = readFileSync(new URL("template.html", menu), "utf8");
const chapters = JSON.parse(readFileSync(new URL("chapters.json", menu), "utf8"));
for (const chapter of chapters) {
  for (const [field, panels] of [["narration", chapter.frames], ["endingNarration", chapter.ending]]) {
    if (!chapter[field]) continue;
    if (chapter[field].length !== panels?.length) throw new Error(`Missing ${field} for ${chapter.title}`);
    chapter[field] = chapter[field].map(file =>
      "data:audio/mpeg;base64," + readFileSync(new URL("narration/" + file, menu), "base64")
    );
  }
}
const lines = [...chapters[0].frames,...chapters[1].frames,...chapters[1].ending];
const cueNames = {0:"مقدمه — پیام مازندران",3:"خان اول — نبرد رخش و شیر",9:"پس از پیروزی — صبح در بیشه"};
const script = lines.map(([line,speaker],i)=>
  (cueNames[i] ? cueNames[i]+"\n\n" : "")+
  (i+1).toLocaleString("fa-IR")+" — "+(speaker||"راوی")+"\n"+line
).join("\n\n");
writeFileSync(new URL("Khan-1-Storyboard-fa.txt", menu),script+"\n");
writeFileSync(new URL("Khan-1-Narration-fa.txt", menu),lines.slice(0,9).map(([line])=>line).join("\n\n")+"\n");
writeFileSync(new URL("Khan-1-Ending-fa.txt", menu),lines.slice(9).map(([line])=>line).join("\n\n")+"\n");
menuHtml = menuHtml
  .replace("<script>",()=>rotateScreen+"<script>")
  .replace("__STORY_JS__",()=>viewport+"\n"+["story.js","journey.js"].map(file=>readFileSync(new URL(file,menu),"utf8")).join("\n"))
  .replace("__STORY_CSS__",()=>rotateStyle+["story.css","journey.css","dojo.css"].map(file=>readFileSync(new URL(file,menu),"utf8")).join("\n"));
menuHtml = menuHtml.replace("__CHAPTERS__",JSON.stringify(chapters))
  .replace("__ADVENTURE__",()=>JSON.stringify(adventure).replaceAll("<","\\u003c"));
for (const [key, file] of Object.entries(assets)) {
  menuHtml = menuHtml.replace("__"+key+"__", readFileSync(new URL(file, menu)).toString("base64"));
}
const license = readFileSync(new URL("assets/OFL.txt",menu),"utf8");
writeFileSync(new URL("index.html",menu),menuHtml.replace("__FONT_LICENSE__",license));
console.log("Built labs/menu/index.html");
