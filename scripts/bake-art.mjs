// Bakes the heaviest procedural art into image files in public/, so visitors download it instead of painting
// it on launch (which froze the page): the knitted globe (src/world/globeTexture.ts, ~45k stitches) and the
// cloud bank behind gubby (paintCloudBank in src/world/paintSky.ts, ~24k blurred dabs).
// Run it again whenever that art changes:  npm run bake:art   (or `npm run bake:art -- sky` / `-- globe` for just one;
// needs Google Chrome: set CHROME to its path if it isn't in the usual place)
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createServer } from "vite";

// each job paints canvases in the page and names the files they go to, with a WebP quality per file
// (lossy is ~5× smaller and looks the same; quality 1 = lossless, for the globe's height map, since lighting reads its slopes)
const JOBS = [
  ...[4096, 2048].map((W) => ({
    name: "globe",
    module: "/src/world/globeTexture.ts",
    paint: `const t = m.buildGlobeTexture(${W}); return { "globe/albedo-${W}.webp": [t.albedo, 0.9], "globe/height-${W}.webp": [t.height, 1] };`,
  })),
  { name: "sky", module: "/src/world/paintSky.ts", paint: `return { "sky/cloud-bank.webp": [m.paintCloudBank(1), 0.9] };` },
];
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const OUT = new URL("../public/", import.meta.url).pathname;

const server = await createServer({ logLevel: "error", clearScreen: false, server: { port: 0, strictPort: false } });
await server.listen();
const origin = server.resolvedUrls.local[0];
const profile = mkdtempSync(join(tmpdir(), "bake-art-"));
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
  for (const job of JOBS.filter((j) => !process.argv[2] || j.name === process.argv[2])) {
    const { result } = await send("Runtime.evaluate", {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        const m = await import(${JSON.stringify(job.module)});
        const files = (() => { ${job.paint} })();
        const out = {};
        for (const [name, [c, q]] of Object.entries(files)) {
          const blob = await new Promise((r) => c.toBlob(r, "image/webp", q));
          const bytes = new Uint8Array(await blob.arrayBuffer());
          let s = "";
          for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
          out[name] = btoa(s);
        }
        return out;
      })()`,
    });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    for (const [name, b64] of Object.entries(result.result.value)) {
      const file = join(OUT, name);
      mkdirSync(dirname(file), { recursive: true });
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
