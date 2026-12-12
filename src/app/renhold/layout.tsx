import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Fjordly Renhold",
  robots: { index: false, follow: false },
  manifest: "/renhold/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Renhold", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#0f3d3e", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-sand-50 pb-[env(safe-area-inset-bottom)]">{children}</div>;
}
