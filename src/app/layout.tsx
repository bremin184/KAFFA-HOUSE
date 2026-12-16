import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kaffa House",
  description:
    "A fictional café experience and loyalty platform demonstration.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
