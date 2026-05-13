import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "IBIZ Outreach Tracker",
  description: "Prospect pipeline and outreach tracker for IBIZ Digital Solutions",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
