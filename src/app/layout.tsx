import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "./globals.css";
import { ServiceWorker } from "@/components/ServiceWorker";

export const metadata: Metadata = {
  title: { default: "cidb LMS - Learner Management System", template: "%s | cidb LMS" },
  description: "Mobile-first cidb Learner Management System prototype: registration, verified digital logbooks and PoE, vacancy matching, BUILD compliance and CBE BNL integration. Team MHILE, TUT.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#0b1f3a",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const c = await cookies();
  const cls = [c.get("lite")?.value === "1" ? "lite" : "", c.get("bigtext")?.value === "1" ? "text-lg-mode" : ""].join(" ").trim();
  return (
    <html lang="en-ZA" className={cls || undefined}>
      <body className="min-h-dvh">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
