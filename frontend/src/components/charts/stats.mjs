export function summarize(data, key) {
  let min = Infinity,
    max = -Infinity,
    total = 0,
    count = 0,
    last;
  for (const point of data) {
    const v = point[key];
    if (!Number.isFinite(v)) continue;
    min = Math.min(min, v);
    max = Math.max(max, v);
    total += v;
    count++;
    last = v;
  }
  return count ? { min, max, avg: total / count, last, count } : null;
}
export function trace(data, key) {
  let d = "",
    connected = false;
  data.forEach((p, i) => {
    if (!Number.isFinite(p[key])) {
      connected = false;
      return;
    }
    d +=
      (connected ? "L" : "M") +
      ((100 * i) / Math.max(1, data.length - 1)).toFixed(2) +
      " " +
      (100 - p[key]).toFixed(2);
    connected = true;
  });
  return d;
}
