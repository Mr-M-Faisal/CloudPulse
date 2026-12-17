// Run against an isolated, local stack. Never point this test at a deployed API.
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const assert = require("node:assert/strict");
const { randomBytes, randomUUID } = require("node:crypto");
const { spawn } = require("node:child_process");
const { once } = require("node:events");

const site = "http://127.0.0.1:18303";
const api = "http://127.0.0.1:18503/api/v1";

async function test() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
    page.setDefaultTimeout(15000);
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: site });
    const response = await page.request.post(api + "/auth/register", { data: {
      name: "Local Test", email: randomUUID() + "@example.test", password: randomBytes(24).toString("hex"),
    } });
    assert.equal(response.status(), 201);
    let socket;
    await page.routeWebSocket(/socket\.io/, ws => { socket = ws; ws.connectToServer(); });
    await page.goto(site + "/servers/add");
    await page.fill("[name=name]", "Isolated server");
    await page.selectOption("select", "Amazon Web Services");
    await page.getByText("Continue to Installation").click();
    const copy = page.getByRole("button", { name: "Copy Installation Command" });
    await copy.waitFor();
    const serverId = new URL(page.url()).pathname.split("/").pop();
    assert.match(serverId, /^[a-f0-9]{24}$/);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const first = await page.locator("code").first().textContent();
    await copy.click();
    await page.getByText("Copied!").waitFor();
    assert.ok((await page.evaluate(() => navigator.clipboard.readText())).trim() === first.trim());
    await page.evaluate(() => navigator.clipboard.writeText(""));
    const timer = page.getByText(/Expires in/);
    const initial = await timer.innerText();
    await page.waitForTimeout(1400);
    assert.ok(initial !== await timer.innerText());
    await page.clock.install();
    await page.clock.fastForward(605000);
    await page.getByText(/Setup command expired/).waitFor();
    assert.equal(await copy.count(), 0);
    await page.clock.setSystemTime(new Date());
    await page.reload();
    await page.getByText(/previous commands are hidden/).waitFor();
    assert.ok(!(await page.content()).includes(first.trim()));
    console.log("Registration, optional hostname, clipboard, mobile width, countdown and refresh passed");
    const issue = async () => {
      await page.getByText("Generate New Command").click();
      await copy.waitFor();
      const value = await page.locator("code").first().textContent();
      assert.ok(value !== first);
      const token = value.match(/ ([\w-]{43}) \|/)[1];
      const exchange = await fetch(api + "/agent/enroll", {
        method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ serverId }),
      });
      assert.equal(exchange.status, 201);
      return (await exchange.json()).agentToken;
    };
    const failed = await issue();
    await fetch(api + "/agent/installation-status", {
      method: "POST", headers: { Authorization: "Bearer " + failed, "Content-Type": "application/json" },
      body: JSON.stringify({ serverId, state: "failed" }),
    });
    await page.reload();
    await page.getByText(/Installation failed\./).waitFor();
    const key = await issue();
    await page.getByText("Live", { exact: true }).waitFor();
    const agent = spawn(process.env.TEST_PYTHON, ["agent/agent.py", "--once"], {
      env: { ...process.env, CLOUDPULSE_API_URL: api, SERVER_ID: serverId, AGENT_TOKEN: key, DISK_PATH: process.cwd() },
      stdio: "ignore",
    });
    const [code] = await once(agent, "exit");
    assert.equal(code, 0);
    await page.getByText(/Connected successfully/).waitFor();
    await page.getByText(/Latest sample/).waitFor();
    await page.getByText("online", { exact: true }).first().waitFor();
    await socket.close({ code: 1001 });
    await page.getByText("Reconnecting", { exact: true }).waitFor();
    await page.getByText("Live", { exact: true }).waitFor();
    console.log("Socket reconnect passed");
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.reload();
    await page.getByText(/Latest sample/).waitFor();
    assert.equal(await copy.count(), 0);
    await page.getByText("6 hours").click();
    await page.getByText("5-minute intervals").waitFor();
    console.log("Failure, regeneration, live Python reading, activation, history and dashboard reload passed");
    page.once("dialog", dialog => dialog.accept());
    await page.getByText("Revoke agent access").click();
    await page.getByText("revoked", { exact: true }).waitFor();
    console.log("Revocation passed");
  } finally { await browser.close(); }
}
test().catch(error => { console.error(error.name, error.stack.split("\n").filter(line => line.includes("onboarding.cjs"))); process.exitCode = 1; });
