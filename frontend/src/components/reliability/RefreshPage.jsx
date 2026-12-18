"use client";

import { useWorkspace } from "../workspace/UI";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function RefreshPage() {
  const { prefs } = useWorkspace();
  const router = useRouter();
  useEffect(() => {
    const delay = prefs.refresh === "auto" ? 15000 : Number(prefs.refresh) * 1000;
    if (!delay) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, delay);
    return () => clearInterval(timer);
  }, [router, prefs.refresh]);
  return null;
}
