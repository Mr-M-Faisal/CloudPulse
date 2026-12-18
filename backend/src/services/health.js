const mean = (rows, key) => rows.reduce((sum, row) => sum + row[key], 0) / rows.length;
const round = (v) => Math.round(v * 10) / 10;
export function classification(score) {
  return score >= 90
    ? "Excellent"
    : score >= 75
      ? "Healthy"
      : score >= 60
        ? "Needs attention"
        : score >= 40
          ? "Warning"
          : "Critical";
}
export function score(samples, expected, inventory) {
  const coverage = Math.min(1, samples.length / expected);
  const incomplete = { state: "Insufficient data", score: null, coverage };
  if (samples.length < 5 || coverage < 0.6) return incomplete;
  const weights = { cpu: 20, memory: 25, disk: 20, availability: 25 };
  const categories = { availability: Math.round(coverage * 100) };
  const values = {};
  for (const field of ["cpu", "memory", "disk"]) {
    if (!samples.every((s) => Number.isFinite(s[field]) && s[field] >= 0 && s[field] <= 100))
      return incomplete;
    const value = mean(samples, field);
    values[field] = round(value);
    const sustained = samples.filter((s) => s[field] >= 90).length / samples.length;
    const floor = field === "disk" ? 70 : 60;
    const pressure = Math.max(0, (value - floor) / (100 - floor));
    categories[field] = Math.max(0, Math.round(100 * (1 - Math.max(pressure, sustained))));
  }
  if (inventory?.state === "ok" && inventory.items.length) {
    const bad = inventory.items.filter(
      (c) => c.state === "restarting" || c.health === "unhealthy" || c.state === "dead",
    ).length;
    weights.containers = 10;
    categories.containers = Math.round(100 * (1 - bad / inventory.items.length));
  }
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  const value = Math.round(Object.entries(weights).reduce((n, [k, w]) => n + w * categories[k], 0) / total);
  return { score: value, state: classification(value), categories, values, coverage };
}
export function predict(days) {
  const valid = days.filter(
    (d) => d.count >= 48 && d.capacity > 0 && d.capacity === d.maximum && d.free >= 0 && d.free <= d.capacity,
  );
  if (valid.length < 5 || valid.length !== days.length) return null;
  const capacity = valid[0].capacity;
  const deltas = [];
  for (let i = 1; i < valid.length; i++) {
    const diff = valid[i - 1].free - valid[i].free;
    if (valid[i].capacity !== capacity || valid[i].time - valid[i - 1].time !== 86400000 || diff < 0)
      return null;
    deltas.push(diff);
  }
  const growth = deltas.reduce((n, v) => n + v, 0) / deltas.length;
  if (growth < capacity * 0.0001 || deltas.some((v) => Math.abs(v - growth) > growth * 0.6)) return null;
  const free = valid.at(-1).free;
  return { growth, free, days: Math.ceil(free / growth), span: days.length };
}
export function analyze(server, minutes, inventory, now, window = 15) {
  const result = { score: null, version: 1, state: "Insufficient data", advice: [], trend: [] };
  const advise = (key, severity, evidence, action, href = "/servers/" + server.id) =>
    result.advice.push({ key, severity, evidence, action, href });
  if (server.status === "revoked") return { ...result, state: "Monitoring unavailable" };
  if (!server.lastSeenAt) return { ...result, state: "Pending setup" };
  if (server.status === "offline") {
    advise(
      "Offline",
      "Critical",
      "Last reading " + server.lastSeenAt.toISOString(),
      "Check connectivity and the agent service.",
      "/incidents",
    );
    return { ...result, state: "Offline" };
  }
  if (now - server.lastSeenAt > 180000 || !minutes.length || now - minutes.at(-1).time > 240000) {
    advise(
      "Stale telemetry",
      "Warning",
      "No recent measurements",
      "Check the reporting interval and agent logs.",
    );
    return { ...result, state: "Monitoring unavailable" };
  }
  const end = Math.floor(now / 60000) * 60000;
  const recent = minutes.filter((s) => s.time >= end - window * 60000 && s.time < end);
  const docker = inventory && now - inventory.time < 240000 ? inventory : null;
  Object.assign(result, score(recent, window, docker));
  for (let i = 24; i > 0; i--) {
    const time = end - i * 3600000;
    const block = minutes.filter((s) => s.time >= time && s.time < time + 3600000);
    result.trend.push({ time, score: score(block, 60).score });
  }
  if (result.score === null) {
    advise(
      "Missing samples",
      "Warning",
      recent.length + " of " + window + " minutes observed",
      "Check the reporting interval before interpreting utilization.",
    );
    return result;
  }
  if (result.coverage < 0.9)
    advise(
      "Coverage",
      "Warning",
      Math.round(100 * result.coverage) + "% minute coverage",
      "Check recent interruptions.",
      "/incidents",
    );
  for (const [field, value] of Object.entries(result.values)) {
    const prior = minutes.filter((s) => s.time < end - window * 60000 && s.time >= end - 2 * window * 60000);
    if (value >= 80)
      advise(
        field + " pressure",
        value >= 95 ? "Critical" : "Warning",
        value + "% mean over " + window + " min",
        field === "disk"
          ? "Inspect space consumers and retention policies."
          : "Review workload changes and process utilization.",
      );
    else if (prior.length >= window * 0.6 && value - mean(prior, field) > 15)
      advise(
        field + " increase",
        "Info",
        round(mean(prior, field)) + "% → " + value + "% across adjacent windows",
        "Compare workloads with earlier activity.",
      );
  }
  if (docker?.state === "ok") {
    for (const c of docker.items
      .filter((c) => c.health === "unhealthy" || c.state === "restarting" || c.percent >= 90)
      .slice(0, 5)) {
      advise(
        c.name,
        "Warning",
        c.health === "unhealthy"
          ? "Unhealthy"
          : c.state === "restarting"
            ? "Restarting"
            : round(c.percent) + "% of memory limit",
        "Review container health and resource history.",
        "/docker?server=" + server.id,
      );
    }
  }
  return result;
}
