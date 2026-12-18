const { chromium } = require(process.env.PLAYWRIGHT_CORE),
  { randomUUID } = require("node:crypto"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const { MongoClient, ObjectId } = require("node:module").createRequire(
  process.cwd() + "/backend/package.json",
)("mongodb");
const site = "http://127.0.0.1:18303",
  api = "http://127.0.0.1:18503/api/v1",
  out = ".local-cache/screens/after";
assert.match(process.env.MONGODB_URI, /^mongodb:\/\/127\.0\.0\.1:28457\/ui_[a-f0-9]+$/);
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
  });
  const dbclient = new MongoClient(process.env.MONGODB_URI);
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on("response", (r) => {
      if (r.status() >= 500) console.error("HTTP", r.status(), new URL(r.url()).pathname);
    });
    page.on("pageerror", (e) => errors.push(e.name));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 70));
    });
    async function go(url) {
      await page.goto(site + url, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(650);
    }
    async function shot(name) {
      await page.screenshot({
        path: out + "/" + name + ".png",
        animations: "disabled",
        fullPage: true,
        mask: [page.locator("code:visible")],
      });
      console.log(
        name,
        await page.evaluate(() => [
          document.documentElement.scrollWidth,
          Math.round(performance.getEntriesByType("navigation")[0].domContentLoadedEventEnd),
          performance.getEntriesByType("resource").filter((x) => x.name.includes("/api/v1/")).length,
        ]),
      );
    }
    for (const path of ["/", "/login", "/register"]) {
      await go(path);
      await shot(path.slice(1) || "home");
    }
    await go("/dashboard");
    assert.ok(page.url().includes("/login"));
    const auth = { name: "Jordan Lee", email: randomUUID() + "@example.test", password: randomUUID() };
    const r = await page.request.post(api + "/auth/register", { data: auth });
    assert.equal(r.status(), 201);
    const owner = new ObjectId((await r.json()).user.id),
      db = dbclient.db(),
      now = Date.now(),
      ago = (n) => new Date(now - n * 60000);
    await go("/dashboard");
    await shot("empty");
    const hosts = ["Gateway API", "Orders worker", "Archive node", "Staging host"].map((name, i) => ({
      _id: new ObjectId(),
      name,
      owner,
      hostname: ["api.prod.internal", "orders.internal", "archive.internal", "stage.internal"][i],
      provider: "Amazon Web Services",
      createdAt: ago(i + 3000),
      updatedAt: ago(0),
      status: ["online", "online", "offline", "pending"][i],
      ...(i < 3 && {
        lastSeenAt: ago(i === 2 ? 35 : 0),
        agentVersion: "1.1.0",
        setupState: "connected",
        installedAt: ago(1000),
        os: "Ubuntu 24.04",
      }),
    }));
    await db.collection("servers").insertMany(hosts);
    const serverId = hosts[0]._id;
    await db.collection("metrics").insertMany(
      hosts.slice(0, 3).flatMap((host, j) =>
        Array.from({ length: 80 }, (_, i) => ({
          serverId: host._id,
          timestamp: ago(i + (j === 2 ? 35 : 0)),
          receivedAt: ago(i + (j === 2 ? 35 : 0)),
          expiresAt: ago(-1440),
          cpuUsage:
            i === 0 && j === 0
              ? 0
              : Math.round(27 + 11 * Math.sin(i * 0.7) + ((i * 7) % 11) + j * 10 + (i % 17 === 1 ? 25 : 0)),
          memoryUsage: 55 + Math.round(6 * Math.sin(i * 0.32)) + (i % 5),
          diskUsage: 35 + (i % 3),
          networkBytesSent: 1000000000 - i * 600000 + (i % 5) * 90000,
          networkBytesReceived: 1500000000 - i * 1000000 + (i % 3) * 200000,
          uptimeSeconds: 671000 - i * 60,
        })),
      ),
    );
    const mid = new ObjectId();
    await db.collection("monitors").insertOne({
      _id: mid,
      owner,
      name: "Storefront",
      url: "https://example.test/",
      intervalSeconds: 60,
      failureThreshold: 2,
      enabled: true,
      status: "up",
      lastLatencyMs: 127,
      lastStatusCode: 200,
      lastCheckedAt: ago(1),
      nextCheckAt: ago(-200),
      createdAt: ago(21),
    });
    await db
      .collection("healthchecks")
      .insertOne({ monitorId: mid, checkedAt: ago(1), ok: true, statusCode: 200, latencyMs: 127 });
    await db.collection("alertrules").insertOne({
      owner,
      serverId,
      name: "High CPU",
      metric: "cpuUsage",
      threshold: 85,
      consecutiveReadings: 3,
      enabled: true,
      evaluationStartedAt: ago(0),
      createdAt: ago(1),
    });
    await db.collection("incidents").insertOne({
      owner,
      serverId: hosts[2]._id,
      sourceId: hosts[2]._id,
      sourceType: "offline",
      status: "open",
      title: "Archive node offline",
      detail: "No recent readings from the monitoring agent.",
      openedAt: ago(31),
    });
    await db.collection("inventories").insertOne({
      owner,
      serverId,
      time: ago(0),
      state: "ok",
      items: [
        {
          id: "c".repeat(64),
          name: "gateway",
          image: "gateway:1",
          state: "running",
          health: "healthy",
          cpu: 12,
          memory: 83886080,
          restarts: 0,
        },
      ],
    });
    const paths = {
      dashboard: "/dashboard",
      servers: "/servers",
      detail: "/servers/" + serverId,
      setup: "/servers/" + hosts[3]._id,
      monitors: "/monitors",
      alerts: "/alerts",
      incidents: "/incidents",
      docker: "/docker",
      costs: "/costs",
      deployments: "/deployments",
      health: "/infrastructure-health",
      settings: "/settings",
      integrations: "/integrations",
    };
    const issues = [],
      widths = [320, 360, 390, 430, 768, 820, 1024, 1280, 1366, 1440, 1920, 2560];
    const by = (name) => page.getByRole("button", { name, exact: typeof name === "string" });
    const click = (name) => by(name).first().click(),
      esc = () => page.keyboard.press("Escape");
    const setWidth = async (width) => {
      await page.setViewportSize({ width, height: width < 700 ? 800 : 1000 });
      await page.waitForTimeout(95);
    };
    const extra = async (name) => {
      await page.screenshot({
        path: out + "/" + name + ".png",
        animations: "disabled",
        fullPage: true,
        mask: [page.locator("code:visible")],
      });
    };
    async function accessibility(k) {
      if (!process.env.AXE_PATH) return;
      await page.addScriptTag({ path: process.env.AXE_PATH });
      const result = await page.evaluate(async () =>
        (
          await window.axe.run({
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
          })
        ).violations.map((x) => [
          x.id,
          x.nodes.length,
          x.nodes.map((n) => n.target),
          x.nodes[0].failureSummary.slice(0, 145),
        ]),
      );
      if (result.length) console.log("axe", k, JSON.stringify(result));
      issues.push(...result);
    }
    for (const [k, v] of Object.entries(paths)) {
      await go(v);
      await page.locator("main h1").first().waitFor();
      await page.waitForTimeout(250);
      if (k === "dashboard")
        console.log(
          "fleet",
          await page.getByText("Server fleet", { exact: true }).count(),
          await page.evaluate(() => [
            document.body.scrollHeight,
            Math.round(
              performance
                .getEntriesByType("resource")
                .filter((e) => e.name.includes(".js"))
                .reduce((s, e) => s + e.encodedBodySize, 0) / 1024,
            ),
          ]),
        );
      await shot(k);
      await accessibility(k);
      for (const width of widths) {
        await setWidth(width);
        if (k === "dashboard" || k === "detail") {
          await page.waitForFunction(() => {
            const surfaces = [
              ...document.querySelectorAll(".recharts-responsive-container .recharts-surface"),
            ];
            return (
              surfaces.length >= 5 &&
              surfaces.every(
                (s) => s.getBoundingClientRect().width > 120 && s.getBoundingClientRect().height > 100,
              )
            );
          });
        }
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (overflow > 0) {
          issues.push([k, width, overflow]);
          console.log("overflow", k, width, overflow);
        }
        if (width === 390) {
          await page.waitForTimeout(750);
          if (k === "dashboard" || k === "detail") {
            await page.locator(".recharts-area-curve").first().waitFor();
            assert.ok((await page.locator(".recharts-area-curve").count()) >= 6);
          }
          await extra(k + "-mobile");
        }
      }
      await setWidth(1440);
    }
    console.log("widths and axe complete", issues.length);
    await go(paths.dashboard);
    await click("Customize");
    await click("Move Status summary down");
    await page.getByRole("checkbox", { name: "Server fleet" }).uncheck();
    await esc();
    await page.reload();
    await by("Customize").waitFor();
    await page.waitForTimeout(550);
    assert.equal(await page.getByText("Server fleet", { exact: true }).count(), 0);
    await click("Customize");
    await page.getByLabel("Density").selectOption("compact");
    await click("Restore default layout");
    await esc();
    await click("Collapse sidebar");
    await page.reload();
    await click("Expand sidebar");
    await page.keyboard.press("?");
    await page.getByRole("dialog").waitFor();
    await esc();
    await click("Quick add");
    await esc();
    await click(/Notifications/);
    await click("Mark all as read");
    await esc();
    await click("Appearance");
    await click(/^light$/i);
    await go(paths.dashboard);
    assert.equal(await page.locator(".cp").getAttribute("data-theme"), "light");
    await extra("dashboard-light");
    await accessibility("light");
    await click("Expand CPU utilization");
    await page.locator("dialog select").selectOption("6h");
    await page.getByText(/5-minute intervals/).waitFor();
    await page.getByRole("dialog").waitFor();
    await extra("expanded");
    await esc();
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    assert.ok(await by("Expand CPU utilization").evaluate((el) => el === document.activeElement));
    await click("Focus mode");
    await by("Exit focus").waitFor();
    await esc();
    await by("Exit focus").waitFor({ state: "hidden" });
    await page.waitForFunction(() => !document.fullscreenElement);
    const [file] = await Promise.all([page.waitForEvent("download"), click("Export CPU utilization CSV")]);
    const csv = fs.readFileSync(await file.path(), "utf8");
    assert.ok(csv.includes("cpuUsage") && csv.includes("Time UTC") && !csv.includes("token"));
    const exported = csv.trim().split(/\r?\n/).slice(1).map(line => line.slice(1,-1).split('","'));
    const raw = await db.collection("metrics").find({ serverId }).toArray();
    let verified = 0;
    for (const [iso, usage] of exported) {
      const time = Date.parse(iso);
      const group = raw.filter(row => +row.timestamp >= time && +row.timestamp < time + 300000);
      if (!group.length) assert.equal(usage, "");
      else {
        const expected = group.reduce((total, row) => total + row.cpuUsage, 0) / group.length;
        assert.ok(usage !== "" && Math.abs(Number(usage) - expected) < 0.00001);
        verified++;
      }
    }
    assert.ok(verified >= 15);
    console.log("Layout, theme, notifications, expansion, range, focus and CSV passed", verified);
    await page.keyboard.press("Control+k");
    await page.getByRole("combobox", { name: "Search resources" }).fill("gateway api");
    await page
      .locator("dialog")
      .getByRole("option", { name: /^Gateway API.*Server/ })
      .waitFor();
    await page.waitForTimeout(220);
    await page.keyboard.press("Enter");
    await page.waitForURL(site + paths.detail);
    await click("Favorite Gateway API");
    await page.locator(".cp-subnav").getByText("Settings").click();
    await page.getByText("Server registration").waitFor();
    await page.getByText("More actions").click();
    await click("Remove server");
    await click("Cancel");
    await go(paths.servers);
    await click("Grid");
    await page.getByLabel("Sort servers").selectOption("Name");
    assert.match(await page.locator(".cp-hosts li").first().innerText(), /Archive node/);
    await click(/^Pending \(/);
    assert.equal(await page.locator(".cp-hosts li").count(), 1);
    await click(/^All \(/);
    await page.getByRole("searchbox").fill("Archive");
    assert.equal(await page.locator(".cp-hosts li").count(), 1);
    await go(paths.docker);
    await page.getByText("gateway", { exact: true }).click();
    await page.getByLabel("History", { exact: false }).filter({visible:true}).first().waitFor();
    await click("Favorite gateway");
    await go(paths.monitors);
    await click("Show recent checks");
    await by("Export endpoint-checks CSV").waitFor();
    await click("Favorite Storefront");
    await go(paths.dashboard);
    await by("Favorite Storefront").waitFor();
    await by("Favorite gateway").waitFor();
    await by("Favorite Gateway API").first().waitFor();
    await go("/settings");
    await page.getByLabel("Timezone").selectOption("UTC");
    await page.getByLabel("Summary refresh").selectOption("manual");
    await page.reload();
    await page.waitForTimeout(500);
    assert.equal(await page.getByLabel("Timezone").inputValue(), "UTC");
    await click("Appearance");
    // Settings also has an inline mode grid behind the modal.
    await page.getByRole("dialog", { name: "Appearance" }).getByRole("button", { name: /^system$/i }).click();
    await page.emulateMedia({ colorScheme: "dark" });
    await page.waitForTimeout(300);
    assert.equal(await page.locator(".cp").evaluate((e) => getComputedStyle(e).colorScheme), "dark");
    await click(/^Profile menu/);
    await click("Sign out");
    await page.waitForURL(site + "/login");
    await go(paths.dashboard);
    assert.ok(page.url().includes("/login"));
    const other = await page.request.post(api + "/auth/register", {
      data: { ...auth, email: randomUUID() + "@example.test" },
    });
    assert.equal(other.status(), 201);
    await go("/settings");
    assert.equal(await page.getByLabel("Timezone").inputValue(), "local");
    console.log("Search, navigation, filters, favorites, cancellation, system mode, sign-out passed");
    console.log("errors", errors.slice(0, 4));
    assert.equal(errors.length, 0);
    assert.equal(issues.length, 0);
  } finally {
    await browser.close();
    await dbclient.close();
  }
})().catch((e) => {
  console.error(
    e.name,
    e.message.slice(0, 160),
    e.stack
      .split("\n")
      .filter((s) => s.includes("redesign.cjs"))
      .slice(-2),
  );
  process.exitCode = 1;
});
