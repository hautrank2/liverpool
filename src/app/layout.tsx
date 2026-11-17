import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Liverpool FC",
  description: "Phòng triển lãm 3D về Liverpool FC.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body className="dark antialiased">{children}</body>
    </html>
  );
}
