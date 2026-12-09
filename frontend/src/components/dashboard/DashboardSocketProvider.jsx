"use client";

import { createContext, useContext } from "react";
import { useSocket } from "@/hooks/useSocket";

const DashboardSocketContext = createContext(null);

export function DashboardSocketProvider({ children }) {
  const stream = useSocket();
  return <DashboardSocketContext.Provider value={stream}>{children}</DashboardSocketContext.Provider>;
}

export function useDashboardSocket() {
  return useContext(DashboardSocketContext);
}
