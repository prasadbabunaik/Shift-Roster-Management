import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: `${process.env.NEXT_PUBLIC_ORG_NAME ?? "WRLDC"} Shift Roster`,
  description: "Employee leave, shift roster and automated shift replacement management",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-100 text-slate-800 antialiased">{children}</body>
    </html>
  );
}
