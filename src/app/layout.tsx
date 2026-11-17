import { Nunito, Oswald } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

// Both faces ship a Vietnamese subset; the 3D plaques are painted with them.
const display = Oswald({
  subsets: ["latin", "vietnamese"],
  variable: "--font-lfc-display",
  display: "swap",
});

const body = Nunito({
  subsets: ["latin", "vietnamese"],
  variable: "--font-lfc-body",
  display: "swap",
});

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body className={`dark antialiased ${display.variable} ${body.variable}`}>{children}</body>
    </html>
  );
}
