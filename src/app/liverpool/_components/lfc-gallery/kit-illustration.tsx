import { visitorKit } from "./visitor-style";
import type { VisitorStyle } from "./visitor-style";

const SILHOUETTE = "M33 13 20 18 6 30l10 15 11-6v42h46V39l11 6 10-15-14-12-13-5c-5 10-29 10-34 0Z";

export const KitIllustration = ({ id }: { id: VisitorStyle["kit"] }) => {
  const kit = visitorKit(id);
  const clip = `lfc-kit-shape-${id}`;
  const pattern = `lfc-kit-pattern-${id}`;
  const badge = `lfc-kit-badge-${id}`;
  return (
    <svg aria-hidden="true" viewBox="0 0 100 92" className="size-16 max-w-full">
      <defs>
        <clipPath id={clip}><path d={SILHOUETTE} /></clipPath>
        <pattern id={pattern} width="12" height="10" patternUnits="userSpaceOnUse">
          {kit.pattern === "geometric" && <path d="m2 8 6-6-2 6-3 1Z" fill={kit.trim} opacity=".22" />}
          {kit.pattern === "tickets" && <rect x="2" y="2" width="8" height="6" fill="none" stroke={kit.trim} opacity=".14" />}
          {kit.pattern === "pinstripes" && <path d="M5 0v10" stroke={kit.trim} strokeWidth=".7" opacity=".7" />}
          {kit.pattern === "waves" && <path d="M0 6Q6 1 12 6" fill="none" stroke="#9e3452" opacity=".65" />}
        </pattern>
        <mask id={badge}>
          <image href="/images/liverpool/liver-bird.svg" x="58" y="28" width="9" height="12" />
        </mask>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect width="100" height="92" fill={kit.shirt} />
        {kit.pattern === "halves" && <rect width="50" height="92" fill={kit.trim} />}
        <rect width="100" height="92" fill={`url(#${pattern})`} />
        {kit.stripes && <path d="m7 26 27-13m-24 16 27-13m-24 16 27-13m53 7L66 13m24 16L63 16m24 16L60 19" stroke={kit.trim} strokeWidth="1.5" />}
        <path d="M30 13q20 19 40 0M9 36l8 9m74-9-8 9" fill="none" stroke={kit.trim} strokeWidth="3.2" />
        <rect x="58" y="28" width="9" height="12" fill={kit.print} mask={`url(#${badge})`} />
      </g>
      <path d={SILHOUETTE} fill="none" stroke="#e7dfd3" strokeOpacity=".22" />
    </svg>
  );
};
