import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tracelight — Distributed Trace Viewer",
  description:
    "Ingest OpenTelemetry spans and explore them as waterfall traces with a service map and latency percentiles.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
