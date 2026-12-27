// the studio as a still, for browsers without WebGL
const { chromium } = require("playwright"); const { srv } = require("./server");
srv.listen(4532, async () => { const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }); const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await p.goto("http://localhost:4532/?nointro"); await p.waitForTimeout(3500); await p.evaluate(() => document.querySelectorAll(".wbar,.chat,.cap").forEach(e => e.style.visibility = "hidden"));
  await p.locator("#win").screenshot({ path: "/tmp/studio.png" }); await b.close(); srv.close(); process.exit(0); });
