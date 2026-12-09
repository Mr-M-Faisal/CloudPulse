const decimal = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
const units = ["B", "KiB", "MiB", "GiB", "TiB", "PiB"];
const timeOfDay = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });
const day = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const fullDate = new Intl.DateTimeFormat(undefined, {
  month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short",
});

export function formatPercent(value) {
  return `${decimal.format(value)}%`;
}

export function formatDuration(seconds) {
  const wholeMinutes = Math.floor(seconds / 60);
  const days = Math.floor(wholeMinutes / 1440);
  const hours = Math.floor(wholeMinutes / 60) % 24;
  const minutes = wholeMinutes % 60;

  if (days) return `${days}d ${hours}h`;
  if (hours) return `${hours}h ${minutes}m`;
  if (minutes) return `${minutes}m`;
  return `${Math.floor(seconds)}s`;
}

export function formatByteRate(value) {
  const magnitude = value < 1 ? 0 : Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  return `${decimal.format(value / (1024 ** magnitude))} ${units[magnitude]}/s`;
}

export function formatChartTick(value, range) {
  return (range === "7d" ? day : timeOfDay).format(value);
}

export function formatMetricTime(value) {
  return fullDate.format(new Date(value));
}
