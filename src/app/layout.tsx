import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MuseMesh — Control Room",
  description: "Private coordination layer for multiple Muse agents.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-zinc-950">{children}</body>
    </html>
  );
}
