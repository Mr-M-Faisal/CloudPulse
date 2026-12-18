import "./globals.css";
import "./appearance.css";
import { beforePaint } from "@/components/workspace/appearance.mjs";

export const metadata = {
  title: "CloudPulse",
  description: "Infrastructure monitoring and alerting.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" data-theme="dark" data-accent="mint" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: beforePaint }} /></head>
      <body>{children}</body>
    </html>
  );
}
