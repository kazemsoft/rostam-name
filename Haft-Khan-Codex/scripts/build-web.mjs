import { copyFileSync, mkdirSync } from "node:fs";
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
