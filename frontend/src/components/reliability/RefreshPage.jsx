"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function RefreshPage() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 15_000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
