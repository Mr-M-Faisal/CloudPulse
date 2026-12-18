import { monitorEventLoopDelay } from "node:perf_hooks";
import { classify } from "./policy.js";

// Only fixed component and category names enter this process-local journal.
export function journal(write = line => console.log(line)) {
  const history = new Map();
  function log(event) {
    try { write(JSON.stringify({ time: new Date().toISOString(), ...event })); }
    catch { console.warn("CloudPulse operations log unavailable"); }
  }
  function transition(component, state, category, now = Date.now()) {
    const key = component + ":" + category;
    const row = history.get(key) ?? { component, category, first: now, count: 0, attempts: 0, successes: 0, meanMs: 0 };
    if (state === "Detected") {
      row.count++;
      row.since ??= now;
      row.latest = now;
    }
    if (state === "Recovering") row.attempts++;
    if (state === "Recovered" && row.since != null) {
      row.meanMs += (now - row.since - row.meanMs) / ++row.successes;
      row.since = null;
      row.method = "verified " + component;
    }
    row.state = state;
    history.set(key, row);
    if (history.size > 100) history.delete(history.keys().next().value);
    log({ event: "recovery", level: state === "Manual intervention required" ? "error" : "info", ...row });
  }
  return { transition, log, history };
}
export const ops = journal();
export const jobs = new Map();
let pressure = false;
let requests = 0, errors = 0, totalMs = 0, samples = 0, lastSample;
export function observe(status, elapsed, ingested) {
  requests++;
  if (status >= 500) errors++;
  totalMs += elapsed;
  if (ingested) { samples++; lastSample = Date.now(); }
}
export function pressureGate() {
  let bad = 0, good = 0, limited = false;
  return overloaded => {
    bad = overloaded ? bad + 1 : 0;
    good = overloaded ? 0 : good + 1;
    if (bad >= 3) limited = true;
    if (good >= 3) limited = false;
    return limited;
  };
}

export function track(name, run, { optional = false, next = () => null, ready = () => true } = {}) {
  const row = { state: "Unknown", failures: 0, next: next() };
  jobs.set(name, row);
  return async () => {
    if (row.running) return;
    if (row.cooldownUntil > Date.now()) {
      row.state = "Degraded";
      return;
    }
    row.next = next();
    if (!ready() || (pressure && optional)) {
      row.state = "Degraded";
      return;
    }
    row.running = true;
    row.start = Date.now();
    row.state = row.failures ? "Recovering" : "Running";
    if (row.failures) ops.transition(name, "Recovering", row.category);
    try {
      await run();
      if (row.failures) ops.transition(name, "Recovered", row.category);
      row.cooldownUntil = null;
      row.failures = 0;
      row.success = Date.now();
      row.state = "Healthy";
    } catch (error) {
      row.failure = Date.now();
      row.category = classify(error);
      row.state = "Degraded";
      row.failures++;
      ops.transition(name, "Detected", row.category);
      if (row.failures > 1) ops.transition(name, "Recovery failed", row.category);
      // Only optional pollers may be deferred. Core monitoring must keep its cadence.
      if (optional && row.failures >= 3) {
        row.cooldownUntil = Date.now() + 60000;
        ops.transition(name, "Cooldown", row.category);
      }
      ops.transition(name, row.failures >= 3 ? "Manual intervention required" : "Recovery scheduled", row.category);
    } finally {
      row.durationMs = Date.now() - row.start;
      row.running = false;
      row.next = next();
    }
  };
}

export function startDiagnostics(connection, io, env) {
  const lag = monitorEventLoopDelay({ resolution: 50 });
  lag.enable();
  const gate = pressureGate();
  const period = (env.OPERATIONS_INTERVAL_SECONDS ?? 60) * 1000;
  let probing = false, interrupted = false, unavailable = 0;
  const started = Date.now();
  function lost() {
    interrupted = true;
    ops.transition("database", "Detected", "DATABASE_UNAVAILABLE");
    ops.transition("database", "Recovering", "DATABASE_UNAVAILABLE");
  }
  function restored() {
    unavailable = 0;
    if (interrupted) ops.transition("database", "Recovered", "DATABASE_UNAVAILABLE");
    interrupted = false;
  }
  connection.on("disconnected", lost);
  connection.on("connected", restored);
  const timer = setInterval(async () => {
    if (probing) return;
    probing = true;
    const begin = Date.now();
    try {
      let database = "Unavailable";
      if (connection.readyState === 1) {
        try {
          await connection.db.command({ ping: 1 }, { timeoutMS: 3000 });
          database = "Healthy";
          restored();
        } catch {
          database = "Degraded";
          if (!interrupted) lost();
        }
      } else if (!interrupted) lost();
      if (interrupted && ++unavailable === 3) ops.transition("database", "Manual intervention required", "DATABASE_UNAVAILABLE");
      const { rss, heapUsed } = process.memoryUsage();
      const p95 = Math.round(lag.percentile(95) / 1e6);
      lag.reset();
      pressure = gate(rss > env.OPERATIONS_RSS_MB * 1048576 || p95 > 250);
      const stale = [...jobs.values()].some(j => (j.next && begin - +j.next > period) ||
        (j.running && begin - j.start > 300000) || (!j.start && begin - started > 360000));
      const degraded = [...jobs.values()].some(j => j.state === "Degraded");
      const health = database === "Unavailable" ? "Unavailable" : database === "Degraded" || pressure || stale || errors || degraded ? "Degraded" : "Healthy";
      const patterns = [...ops.history.values()].filter(row => row.count >= 3 && row.since != null);
      ops.log({ event: "operations", health, database, pingMs: database === "Healthy" ? Date.now() - begin : null,
        recurring: patterns.map(row => ({ component: row.component, category: row.category, count: row.count })),
        errorRate: requests ? errors / requests : null,
        rss, heapUsed, eventLoopP95Ms: p95, pressure, staleScheduler: stale,
        connections: io.engine.clientsCount, requests, errors, meanMs: requests ? Math.round(totalMs / requests) : null,
        samples, lastSample, estimatedRawBytes: samples * 215, jobs: Object.fromEntries(jobs),
        email: env.SMTP_HOST ? "Configured" : "Disabled" });
      requests = errors = totalMs = samples = 0;
    } catch (error) {
      ops.log({ event: "diagnostic_failed", level: "error", category: classify(error) });
    } finally { probing = false; }
  }, period);
  timer.unref();
  return () => {
    clearInterval(timer);
    connection.off("disconnected", lost);
    connection.off("connected", restored);
    lag.disable();
  };
}
