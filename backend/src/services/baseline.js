const minute = 60000;
function percentile(values, fraction) {
  return values[Math.floor((values.length - 1) * fraction)];
}

// Use completed minute buckets only. A gap in the observation window invalidates
// the entire comparison. Never carry forward a measurement into a missing minute.
export function unusualLoad(minutes, periods, now, serverId) {
  const end = Math.floor(+now / minute) * minute;
  const split = end - 15 * minute;
  const eligible = minutes.filter(row => +row.time >= split - 120 * minute && +row.time < end &&
    !periods.some(p => +row.time < +p.resolvedAt && +row.time + minute > +p.openedAt));
  const recent = eligible.filter(row => +row.time >= split);
  const prior = eligible.filter(row => +row.time < split);
  if (prior.length < 90 || recent.length !== 15 ||
      recent.some((row, i) => +row.time !== split + i * minute)) return [];
  const advice = [];
  for (const [key, label] of [["cpu", "CPU"], ["memory", "Memory"]]) {
    const valid = n => Number.isFinite(n) && n >= 0 && n <= 100;
    const values = prior.map(row => row[key]).filter(valid).sort((a, b) => a - b);
    const latest = recent.map(row => row[key]);
    if (values.length < 90 || !latest.every(valid)) continue;
    const low = percentile(values, 0.1);
    const high = percentile(values, 0.9);
    const current = percentile(latest.sort((a, b) => a - b), 0.5);
    if (latest[0] < high + 15) continue;
    advice.push({
      key: label + " above recent baseline", severity: "Warning",
      evidence: label + " usual p10–p90 " + low.toFixed(1) + "–" + high.toFixed(1) +
        "% (" + values.length + "/120 prior minutes). Median " + current.toFixed(1) +
        "% over 15/15 minutes, " + (current - high).toFixed(1) + " points above p90.",
      action: "Compare workload and recent deployments before changing alert thresholds.",
      confidence: "Short-term comparison only. Daily patterns may differ.",
      generatedAt: now, evaluatedAt: now, href: "/servers/" + serverId,
    });
  }
  return advice;
}
