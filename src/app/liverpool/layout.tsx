import { Nunito, Oswald } from "next/font/google";
import type { ReactNode } from "react";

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

const LiverpoolLayout = ({ children }: { children: ReactNode }) => (
  <div className={`${display.variable} ${body.variable}`}>{children}</div>
);

export default LiverpoolLayout;
