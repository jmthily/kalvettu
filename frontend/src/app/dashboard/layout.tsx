import { AuthGuard } from "@/components/AuthGuard";
import { DashboardNav } from "@/components/Navbar";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard>
      <div className="flex min-h-screen flex-col bg-cream-50 lg:flex-row">
        <DashboardNav />
        <main className="min-w-0 flex-1 overflow-x-hidden">{children}</main>
      </div>
    </AuthGuard>
  );
}
