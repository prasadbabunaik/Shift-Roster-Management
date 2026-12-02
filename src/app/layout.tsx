import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: `${process.env.NEXT_PUBLIC_ORG_NAME ?? "WRLDC"} Shift Roster`,
  description: "Employee leave, shift roster and automated shift replacement management",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0b2a5b" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen antialiased" suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
