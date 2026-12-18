"use client";

import { useWorkspace } from "@/components/workspace/UI";
import { useState } from "react";
import { apiErrorMessage } from "@/lib/axios";

export function useReliabilityAction(fallback) {
  const { reload, toast } = useWorkspace();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(action, onSuccess) {
    setBusy(true);
    setError("");
    try {
      await action();
      reload();
      toast("Changes saved.");
      onSuccess?.();
    } catch (error) {
      setError(apiErrorMessage(error, fallback));
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, run };
}
