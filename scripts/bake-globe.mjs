// Bakes the procedural knitted globe (src/world/globeTexture.ts) into image files in public/globe/,
// so visitors download it instead of painting ~45k stitches on launch (which froze the page for seconds).
// Run it again whenever the globe art changes:  npm run bake:globe   (needs Google Chrome; set CHROME to its path if it isn't in the usual place)
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";

const SIZES = [4096, 2048];
// colour: lossy is ~5× smaller and looks the same on the globe; height: exact (quality 1 = lossless WebP), since lighting reads its slopes
const QUALITY = { albedo: 0.9, height: 1 };
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const OUT = new URL("../public/globe/", import.meta.url).pathname;

const server = await createServer({ logLevel: "error", clearScreen: false, server: { port: 0, strictPort: false } });
await server.listen();
const origin = server.resolvedUrls.local[0];
const profile = mkdtempSync(join(tmpdir(), "bake-globe-"));
const port = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  let ws;
  for (let i = 0; i < 100 && !ws; i++) {
    try {
      const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === "page");
      if (page) ws = new WebSocket(page.webSocketDebuggerUrl);
    } catch {}
    await sleep(100);
  }
  if (!ws) throw new Error(`couldn't reach Chrome at ${CHROME}`);
  if (ws.readyState !== WebSocket.OPEN) await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  let id = 0;
  const pending = new Map();
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    pending.get(m.id)?.(m);
  });
  const send = (method, params = {}) => new Promise((r) => {
    pending.set(++id, r);
    ws.send(JSON.stringify({ id, method, params }));
  });

  await send("Page.enable");
  await send("Page.navigate", { url: `${origin}favicon.png` }); // any page on the dev server will do
  await sleep(1000);
  mkdirSync(OUT, { recursive: true });
  for (const W of SIZES) {
    const { result } = await send("Runtime.evaluate", {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        const { buildGlobeTexture } = await import("/src/world/globeTexture.ts");
        const t = buildGlobeTexture(${W});
        const out = {};
        for (const [k, q] of Object.entries(${JSON.stringify(QUALITY)})) {
          const blob = await new Promise((r) => t[k].toBlob(r, "image/webp", q));
          const bytes = new Uint8Array(await blob.arrayBuffer());
          let s = "";
          for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
          out[k] = btoa(s);
        }
        return out;
      })()`,
    });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    for (const [k, b64] of Object.entries(result.result.value)) {
      const file = join(OUT, `${k}-${W}.webp`);
      writeFileSync(file, Buffer.from(b64, "base64"));
      console.log(`${file}  ${(Buffer.byteLength(b64, "base64") / 1e6).toFixed(2)} MB`);
    }
  }
} finally {
  chrome.kill();
  await server.close();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
}
