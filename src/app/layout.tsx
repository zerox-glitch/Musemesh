import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "./globals.css";
import { AuroraBackground } from "@/components/aurora-background";

export const metadata: Metadata = {
  title: "MuseMesh — Mission Control",
  description: "Private coordination layer for multiple Muse agents.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#050607",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <AuroraBackground />
        {children}
      </body>
    </html>
  );
}
