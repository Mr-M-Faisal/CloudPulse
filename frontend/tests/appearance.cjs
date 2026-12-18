// Only run against the disposable local production stack from operations.yml.
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const engines = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const site = "http://127.0.0.1:18303";
const widths = [320, 360, 375, 390, 414, 480, 768, 1024, 1280, 1440, 1920, 2560];

async function run() {
  const { modes, accents } = await import("../src/components/workspace/appearance.mjs");
  const engine = process.env.CP_BROWSER || "chrome";
  const browser = await (["webkit", "firefox"].includes(engine)
    ? engines[engine].launch()
    : engines.chromium.launch({ executablePath: process.env.CHROME_PATH }));
  const errors = [];
  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 860 },
      reducedMotion: "reduce",
      colorScheme: "light",
    });
    context.setDefaultTimeout(25000);
    const p = await context.newPage();
    p.on("pageerror", (e) => errors.push(e.name));
    p.on("console", (m) => {
      if (m.type() === "error" && /hydrat|react error/i.test(m.text())) errors.push("React error");
    });
    const button = (name) => p.getByRole("button", { name, exact: true });
    const check = async (label) =>
      assert.ok(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        label + " overflow",
      );
    const shot = async (name) => {
      if (process.env.THEME_SHOTS) await p.screenshot({ path: ".local-cache/theme-" + name + ".png" });
    };
    await p.goto(site);
    console.log(
      engine,
      "home JS",
      await p.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .filter((e) => e.name.includes(".js"))
          .reduce((s, e) => s + e.transferSize, 0),
      ),
    );
    await p.locator(".look-trigger:enabled").waitFor();
    await button("Appearance").focus();
    await p.keyboard.press("Enter");
    await button("Light").click();
    await button("Electric Blue").click();
    await p.keyboard.press("Escape");
    await p.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Appearance");
    await p.reload();
    await p.waitForSelector('html[data-theme="light"][data-accent="blue"]');
    await p.getByText("Reachable", { exact: true }).waitFor();
    await shot("home");
    const peer = await context.newPage();
    await peer.goto(site + "/login");
    await peer.getByRole("button", { name: "Appearance" }).click();
    await peer.getByRole("button", { name: "AMOLED", exact: true }).click();
    await p.waitForSelector('html[data-theme="amoled"]');
    await peer.close();
    for (const path of ["/", "/login", "/register"]) {
      await p.goto(site + path);
      for (const width of widths) {
        await p.setViewportSize({ width, height: 850 });
        await check(path + width);
      }
    }
    await p.setViewportSize({ width: 1280, height: 860 });
    await shot("register");
    const user = { name: "Design Review", email: randomUUID() + "@example.test", password: randomUUID() };
    for (const [key, val] of Object.entries(user)) await p.locator("input[name=" + key + "]").fill(val);
    await button("Create account").click();
    await p.waitForURL(site + "/dashboard");
    await p.goto(site + "/settings");
    const shell = p.locator(".cp[data-theme]");
    await shell.waitFor();
    const peer2 = await context.newPage();
    await peer2.goto(site + "/settings");
    await peer2.locator(".cp[data-theme]").waitFor();
    const reads = [];
    const sockets = [];
    p.on("websocket", () => sockets.push(true));
    p.on("request", (r) => {
      if (r.url().includes("/api/v1/")) reads.push(r.method());
    });
    for (const [mode, name] of Object.entries(modes)) {
      await button(name).click();
      for (const scheme of mode === "system" ? ["dark", "light"] : [mode === "light" ? "dark" : "light"]) {
        await p.emulateMedia({ colorScheme: scheme });
        for (const [id, [label]] of Object.entries(accents)) {
          await button(label).click();
          await p.waitForSelector('.cp[data-theme="' + mode + '"][data-accent="' + id + '"]');
          const result = await shell.evaluate((el) => {
            const s = getComputedStyle(el);
            const color = (key) => {
              const x = document.createElement("span");
              x.style.color = "var(--" + key + ")";
              el.append(x);
              const c = getComputedStyle(x).color;
              x.remove();
              return c;
            };
            return [
              el.dataset.theme,
              el.dataset.accent,
              s.colorScheme,
              s.backgroundColor,
              color("color-brand"),
              color("color-success"),
              color("color-danger"),
              color("chart-cpu"),
              color("chart-memory"),
              color("chart-disk"),
              color("chart-uptime"),
              getComputedStyle(el.querySelector(".cp-rail")).backgroundImage,
              getComputedStyle(el.querySelector(".cp-rail [aria-current]")).color,
            ];
          });
          assert.deepEqual(result.slice(0, 3), [
            mode,
            id,
            mode === "system" ? scheme : mode === "light" ? "light" : "dark",
          ]);
          if (mode === "amoled") assert.equal(result[3], "rgb(0, 0, 0)");
          if (result[2] === "light") {
            assert.equal(result[3], "rgb(240, 244, 250)");
            assert.deepEqual(result.slice(7, 11), [
              "rgb(124, 58, 237)", "rgb(15, 118, 110)", "rgb(180, 83, 9)", "rgb(190, 24, 93)",
            ]);
            assert.match(result[11], /rgb\(16, 36, 58\)/);
            assert.notEqual(result[12], result[4], "rail uses the bright accent variant");
          }
          assert.ok(!result.slice(5, 7).includes(result[4]), "accent reused status");
          if (
            (mode === "dark" && id === "mint") ||
            (mode === "light" && id === "blue") ||
            (mode === "amoled" && id === "purple") ||
            (mode === "system" && id === "orange" && scheme === "light")
          )
            await shot(mode);
          if (id === "rose" && process.env.AXE_PATH) {
            await p.addScriptTag({ path: process.env.AXE_PATH });
            const violations = await p.evaluate(async () =>
              (
                await window.axe.run({ runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] } })
              ).violations.map((v) => [v.id, v.nodes.map((n) => n.target).slice(0, 3)]),
            );
            console.log(mode, scheme, "axe", JSON.stringify(violations));
            assert.deepEqual(violations, []);
          }
        }
      }
      console.log(engine, name, "passed");
    }
    await peer2.waitForSelector('.cp[data-theme="system"][data-accent="cyan"]');
    await peer2.close();
    assert.equal(sockets.length, 0, "theme reconnected socket");
    console.log("API requests during matrix", reads.length);
    await p.reload();
    await p.waitForSelector('.cp[data-theme="system"][data-accent="cyan"]');
    for (const width of widths) {
      await p.setViewportSize({ width, height: 850 });
      await check("settings" + width);
      if (width === 390) await shot("mobile");
    }
    await button("Reset to default").click();
    await p.waitForSelector('.cp[data-theme="dark"][data-accent="mint"]');
    await p.goto(site + "/login");
    await p.evaluate(() => localStorage.setItem("cloudpulse-appearance", "{bad"));
    await p.reload();
    await button("Appearance").click();
    await button("Midnight").waitFor();
    assert.equal(await button("Midnight").getAttribute("aria-pressed"), "true");
    await p.keyboard.press("Escape");
    const denied = await context.newPage();
    await denied.addInitScript(() =>
      Object.defineProperty(window, "localStorage", {
        get() {
          throw Error("blocked");
        },
      }),
    );
    await denied.goto(site);
    await denied.getByRole("button", { name: "Appearance" }).click();
    await denied.getByRole("button", { name: "AMOLED", exact: true }).click();
    await denied.waitForSelector('html[data-theme="amoled"]');
    await denied.close();
    assert.deepEqual(errors, []);
    console.log(engine, "appearance checks passed");
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e.stack.slice(0, 500));
  process.exitCode = 1;
});
