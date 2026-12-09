import "./globals.css";

export const metadata = {
  title: "CloudPulse",
  description: "Infrastructure monitoring and alerting.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
