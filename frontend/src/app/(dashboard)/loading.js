"use client";

import { useEffect, useState } from "react";

export default function Loading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 2500);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div role="status" className="grid gap-5">
      <span className={slow ? "text-muted" : "sr-only"}>
        {slow ? "Connecting to CloudPulse. This is taking longer than usual." : "Loading dashboard"}
      </span>
      <div className="h-9 w-1/2 rounded-lg bg-surface motion-safe:animate-pulse" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((key) => (
          <div key={key} className="panel h-28 motion-safe:animate-pulse" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2" aria-hidden="true">
        <div className="panel h-64 motion-safe:animate-pulse" />
        <div className="panel h-64 motion-safe:animate-pulse" />
      </div>
    </div>
  );
}
