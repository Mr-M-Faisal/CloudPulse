function monotonic(current, previous) {
  return Number.isFinite(current) && Number.isFinite(previous) && current >= previous;
}

export function buildChartSeries({ from, to, bucketMinutes, points }) {
  const width = bucketMinutes * 60_000;
  const first = Math.floor(Date.parse(from) / width) * width;
  const last = Math.floor(Date.parse(to) / width) * width;
  const byBucket = new Map(points.map((point) => [Date.parse(point.timestamp), point]));
  const series = [];
  let previous;

  for (let time = first; time <= last; time += width) {
    const point = byBucket.get(time);
    const row = {
      time,
      cpuUsage: point?.cpuUsage ?? null,
      memoryUsage: point?.memoryUsage ?? null,
      diskUsage: point?.diskUsage ?? null,
      uptimeSeconds: point?.uptimeSeconds ?? null,
      transmitRate: null,
      receiveRate: null,
    };

    if (point && previous && monotonic(point.uptimeSeconds, previous.uptimeSeconds)) {
      const seconds = (Date.parse(point.sampleTime) - Date.parse(previous.sampleTime)) / 1000;
      if (seconds > 0) {
        if (monotonic(point.networkBytesSent, previous.networkBytesSent)) {
          row.transmitRate = (point.networkBytesSent - previous.networkBytesSent) / seconds;
        }
        if (monotonic(point.networkBytesReceived, previous.networkBytesReceived)) {
          row.receiveRate = (point.networkBytesReceived - previous.networkBytesReceived) / seconds;
        }
      }
    }

    series.push(row);
    previous = point;
  }

  return series;
}
