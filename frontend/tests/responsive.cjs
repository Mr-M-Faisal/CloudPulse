// Called by the isolated recovery fixture after its first two telemetry submissions.
const assert = require("node:assert/strict");
const widths = [320, 360, 375, 390, 412, 430, 480, 600, 768, 820, 1024, 1280, 1366, 1440, 1536, 1920, 2560];

async function responsive(page) {
  const errors = [];
  const onError = (e) => errors.push(e.name);
  page.on("pageerror", onError);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const drawer = button("Open navigation");
  const checkLayout = async () => {
    const issues = await page.evaluate(() => {
      const issues = [];
      if (document.documentElement.scrollWidth > innerWidth) issues.push("horizontal overflow");
      const controls = [...document.querySelectorAll(".cp-bar button")]
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width && r.height);
      for (const [i, box] of controls.entries()) {
        if (box.left < -1 || box.right > innerWidth + 1) issues.push("clipped toolbar");
        if (i && controls[i - 1].right > box.left + 1) issues.push("toolbar overlap");
      }
      return issues;
    });
    assert.deepEqual(issues, [], "layout at " + page.viewportSize().width + ": " + issues.join(", "));
  };
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator(".recharts-surface").first().waitFor();
  for (const width of process.env.FULL_WIDTHS ? widths : [320, 390, 768, 1366]) {
    await page.setViewportSize({ width, height: 850 });
    await page.waitForFunction(() => {
      const charts = [...document.querySelectorAll(".recharts-responsive-container .recharts-surface")];
      return (
        charts.length >= 5 &&
        charts.every((el) => {
          const w = el.getBoundingClientRect().width;
          return w > 120 && Math.abs(w - el.closest(".recharts-responsive-container").clientWidth) <= 2;
        })
      );
    });
    await checkLayout();
  }
  await page.setViewportSize({ width: 375, height: 812 });
  // WebKit pointer activation may leave focus on the document. Test keyboard return
  // from an actual focused trigger, then exercise pointer activation below.
  await drawer.focus();
  await drawer.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Navigation" });
  await dialog.waitFor();
  assert.equal(await dialog.locator("nav a").count(), 11);
  await page.setViewportSize({ width: 812, height: 375 });
  await dialog.getByRole("link", { name: "Settings" }).scrollIntoViewIfNeeded();
  assert.ok(
    await dialog.getByRole("button", { name: "Close dialog" }).evaluate((el) => {
      const box = el.getBoundingClientRect();
      return box.top >= -1 && box.bottom <= innerHeight;
    }),
  );
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.ok(await drawer.evaluate((el) => document.activeElement === el));
  await drawer.click();
  await button("Appearance").click();
  await button(/^light$/i).click();
  await page.locator('.cp[data-theme="light"]').waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await button("Expand CPU utilization").click();
  await page.getByRole("dialog").waitFor();
  await checkLayout();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 1366, height: 900 });
  page.off("pageerror", onError);
  assert.deepEqual(errors, []);
  console.log("Responsive charts, toolbar, landscape drawer, focus and theme passed");
}
module.exports = { responsive };
