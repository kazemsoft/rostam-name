import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const pages = new Map([
  ["/labs/menu/", new URL("../labs/menu/index.html", import.meta.url)],
  ["/labs/rostam/", new URL("../labs/rostam/index.html", import.meta.url)],
  ["/labs/rakhsh/", new URL("../labs/rakhsh/index.html", import.meta.url)]
]);
const port = 8765;
createServer(async (request, response) => {
  const route = new URL(request.url, "http://127.0.0.1").pathname;
  if (route === "/") {
    response.writeHead(302,{Location:"/labs/menu/"});
    response.end();
    return;
  }
  const asset = pages.get(route.replace(/index\.html$/, ""));
  if (!asset) {
    response.writeHead(404);
    response.end();
    return;
  }
  try {
    const html = await readFile(asset);
    response.writeHead(200, {"Content-Type":"text/html; charset=utf-8", "Cache-Control":"no-store"});
    response.end(html);
  } catch {
    response.writeHead(500, {"Content-Type":"text/plain; charset=utf-8"});
    response.end("ابتدا npm run build را اجرا کن.");
  }
}).listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}/`));
