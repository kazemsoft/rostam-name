import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import "./build.mjs";

// Keep the three pages as siblings so the offline navigation links also work online.
for (const page of ["menu", "rostam", "rakhsh"]) {
  const destination = new URL(`../../dist/${page}/`, import.meta.url);
  mkdirSync(destination, { recursive: true });
  copyFileSync(
    new URL(`../labs/${page}/index.html`, import.meta.url),
    new URL("index.html", destination)
  );
}

const output = new URL("../../dist/", import.meta.url);
const menu = new URL("menu/index.html",output);
writeFileSync(menu,readFileSync(menu,"utf8").replace("</head>",'<link rel="manifest" href="/game.webmanifest">\n</head>'));
copyFileSync(new URL("../labs/menu/game.webmanifest",import.meta.url),new URL("game.webmanifest",output));
copyFileSync(new URL("../labs/menu/assets/Rakhsh.webp",import.meta.url),new URL("rakhsh.webp",output));
