"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiErrorMessage } from "@/lib/axios";

export function useReliabilityAction(fallback) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(action, onSuccess) {
    setBusy(true);
    setError("");
    try {
      await action();
      router.refresh();
      onSuccess?.();
    } catch (error) {
      setError(apiErrorMessage(error, fallback));
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, run };
}
