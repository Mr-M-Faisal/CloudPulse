// Public entry points against the same disposable API as recovery.cjs.
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const site = "http://127.0.0.1:18303";

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      reducedMotion: "reduce",
    });
    const exceptions = [];
    page.on("pageerror", (e) => exceptions.push(e.name));
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    if (process.env.THROTTLE_MOBILE) {
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 150,
        downloadThroughput: 200000,
        uploadThroughput: 96000,
      });
    }
    for (const path of ["/", "/login", "/register"]) {
      await page.goto(site + path);
      await page.locator("h1").first().waitFor();
      if (path === "/") {
        await page.getByText("Reachable", { exact: true }).waitFor();
        await page.getByRole("button", { name: "Load 3D" }).waitFor();
        assert.equal(await page.locator('[data-renderer="css"]').count(), 1);
      }
      for (const width of [320, 375, 390, 412, 480, 600, 768, 844, 1024, 1440, 1920]) {
        await page.setViewportSize({ width, height: width === 844 ? 390 : 844 });
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          path + " overflow at " + width,
        );
      }
      const stats = await page.evaluate(() => {
        const res = performance.getEntriesByType("resource");
        return {
          js: res.filter((e) => e.name.includes(".js")).reduce((s, e) => s + e.transferSize, 0),
          requests: res.length + 1,
          domMs: Math.round(performance.getEntriesByType("navigation")[0].domContentLoadedEventEnd),
        };
      });
      console.log(path, stats);
      // Baseline public route maximum 292 kB. Flag material growth, independent of CPU speed.
      assert.ok(stats.js < 330000, "public JS transfer budget");
    }
    const fallback = await browser.newPage({
      viewport: { width: 1366, height: 900 },
      reducedMotion: "no-preference",
    });
    await fallback.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...options) {
        return type === "webgl2" ? null : get.call(this, type, ...options);
      };
    });
    await fallback.goto(site);
    await fallback.getByText("Static view").waitFor();
    await fallback.getByRole("button", { name: "Exploded view" }).click();
    assert.equal(await fallback.locator(".infrastructure-scene").getAttribute("data-expanded"), "true");
    await fallback.close();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      window.webglRequests = 0;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (type === "webgl2") window.webglRequests++;
        return original.call(this, type, ...args);
      };
    });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(site);
    await page.locator(".scene-viewport").scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: "Pause rotation" }).click();
    await page.getByRole("button", { name: "Start rotation" }).click();
    assert.equal(await page.evaluate(() => window.webglRequests), 0, "mobile preview created WebGL");
    await page.getByRole("button", { name: "Load 3D" }).click();
    await page
      .locator('[data-renderer="webgl"], .scene-caption span:text("Static view")')
      .first()
      .waitFor({ timeout: 30000 });
    assert.ok(await page.evaluate(() => window.webglRequests > 0), "manual WebGL activation");
    if (await page.locator('[data-renderer="webgl"]').count()) {
      await page.getByRole("button", { name: "Pause rotation" }).click();
      await page.getByRole("button", { name: "Rotate right" }).click();
      await page.getByRole("button", { name: "Reset view" }).click();
      await page.getByRole("button", { name: "Start rotation" }).click();
      console.log("WebGL controls passed");
    } else console.log("Static fallback active on this renderer");
    assert.deepEqual(exceptions, []);
    console.log("Public layouts, reduced motion and WebGL fallback passed");
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e.message.slice(0, 300));
  process.exitCode = 1;
});
