import type { ReactNode } from "react";

export function DashboardShell({ children }: { children: ReactNode }) {
  return <div className="w-full p-4 sm:p-6 lg:p-8">{children}</div>;
}
