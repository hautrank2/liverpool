import { PALETTE } from "./palette";
import type { Exhibit, Photo, PortraitPose } from "./type";

type Context = CanvasRenderingContext2D;

type Point = [number, number];

export type Rect = { x: number; y: number; width: number; height: number };

type FontFn = (weight: number, size: number, family?: "display" | "body") => string;

// Elbow and hand of the left arm, mirrored for the right unless overridden.
// Units are figure units: shoulders sit at (±120, -300), the waist at y = 0.
const ARMS: Record<PortraitPose, { left: [Point, Point]; right?: [Point, Point] }> = {
  "arms-up": { left: [[-205, -425], [-250, -545]] },
  "one-arm": {
    left: [[-150, -170], [-150, -45]],
    right: [[175, -440], [195, -570]],
  },
  "arms-down": { left: [[-150, -170], [-146, -42]] },
  salute: { left: [[-245, -390], [-345, -470]] },
  cap: { left: [[-158, -170], [-150, -40]] },
};

/** Deterministic noise so a portrait looks the same on every visit. */
const seeded = (text: string) => {
  let seed = 0;
  for (const char of text) seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const stadium = (ctx: Context, rect: Rect, random: () => number) => {
  const { x, y, width, height } = rect;
  const sky = ctx.createLinearGradient(0, y, 0, y + height);
  sky.addColorStop(0, PALETTE.sky);
  sky.addColorStop(0.5, "#1c0c11");
  sky.addColorStop(1, PALETTE.redDeep);
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, width, height);

  for (const across of [0.14, 0.86]) {
    const cx = x + width * across;
    const cy = y + height * 0.13;
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, width * 0.42);
    glow.addColorStop(0, "rgba(255, 244, 220, 0.5)");
    glow.addColorStop(1, "rgba(255, 244, 220, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = "#fff6e4";
    for (let row = 0; row < 2; row += 1) {
      for (let column = 0; column < 4; column += 1) {
        ctx.fillRect(cx - 22 + column * 12, cy - 8 + row * 10, 8, 6);
      }
    }
  }

  ctx.fillStyle = "rgba(8, 6, 8, 0.9)";
  ctx.fillRect(x, y + height * 0.35, width, 12);

  for (let index = 0; index < 1500; index += 1) {
    const alpha = 0.3 + random() * 0.5;
    ctx.fillStyle = random() < 0.78
      ? `rgba(220, 30, 60, ${alpha})`
      : `rgba(255, 244, 230, ${alpha})`;
    ctx.fillRect(
      x + random() * width,
      y + height * 0.37 + random() * height * 0.5,
      3 + random() * 2,
      3 + random() * 2,
    );
  }

  const haze = ctx.createLinearGradient(0, y + height * 0.55, 0, y + height);
  haze.addColorStop(0, "rgba(0, 0, 0, 0)");
  haze.addColorStop(1, "rgba(0, 0, 0, 0.6)");
  ctx.fillStyle = haze;
  ctx.fillRect(x, y, width, height);
};

const limb = (ctx: Context, from: Point, to: Point, width: number, colour: string) => {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(...from);
  ctx.lineTo(...to);
  ctx.stroke();
};

const torsoPath = (ctx: Context, halfWidth: number) => {
  ctx.beginPath();
  ctx.moveTo(-55, -338);
  ctx.lineTo(-halfWidth - 10, -306);
  ctx.lineTo(-halfWidth, -150);
  ctx.lineTo(-halfWidth + 8, 0);
  ctx.lineTo(halfWidth - 8, 0);
  ctx.lineTo(halfWidth, -150);
  ctx.lineTo(halfWidth + 10, -306);
  ctx.lineTo(55, -338);
  ctx.quadraticCurveTo(0, -326, -55, -338);
  ctx.closePath();
};

/** A visitor's-eye view from behind: the legend facing the Kop. */
const figure = (ctx: Context, exhibit: Exhibit, font: FontFn) => {
  const pose = exhibit.pose ?? "arms-down";
  const manager = pose === "salute" || pose === "cap";
  const cloth = manager ? PALETTE.coat : PALETTE.red;
  const arms = ARMS[pose];
  const right = arms.right ?? arms.left.map(([px, py]) => [-px, py] as Point);
  const sides: [Point, [Point, Point]][] = [
    [[-120, -296], arms.left],
    [[120, -296], right as [Point, Point]],
  ];

  for (const [shoulder, [elbow, hand]] of sides) {
    limb(ctx, shoulder, elbow, manager ? 66 : 62, cloth);
    limb(ctx, elbow, hand, manager ? 58 : 42, manager ? cloth : PALETTE.skin);
    ctx.fillStyle = PALETTE.skin;
    ctx.beginPath();
    ctx.arc(hand[0], hand[1], 25, 0, Math.PI * 2);
    ctx.fill();
  }

  const body = ctx.createLinearGradient(-130, 0, 130, 0);
  body.addColorStop(0, manager ? "#141314" : PALETTE.redDeep);
  body.addColorStop(0.5, cloth);
  body.addColorStop(1, manager ? "#141314" : PALETTE.redDeep);
  torsoPath(ctx, manager ? 138 : 122);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 226, 190, 0.35)";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = PALETTE.skin;
  ctx.fillRect(-30, -372, 60, 44);
  ctx.beginPath();
  ctx.arc(0, -408, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0a0708";
  ctx.beginPath();
  ctx.arc(0, -412, 54, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 226, 190, 0.4)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -408, 52, -Math.PI * 0.45, Math.PI * 0.2);
  ctx.stroke();

  if (pose === "cap") {
    ctx.fillStyle = "#3a3633";
    ctx.beginPath();
    ctx.ellipse(0, -440, 62, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -438, 50, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  if (pose === "salute") {
    ctx.fillStyle = PALETTE.red;
    ctx.fillRect(-52, -350, 104, 22);
    ctx.fillRect(18, -332, 30, 120);
    ctx.fillStyle = PALETTE.cream;
    ctx.fillRect(18, -250, 30, 10);
  }

  if (!manager) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = PALETTE.cream;
    ctx.font = font(600, 40, "display");
    ctx.fillText(exhibit.shirtName ?? "", 0, -252);
    ctx.font = font(700, 150, "display");
    ctx.fillText(exhibit.shirt ?? "", 0, -132);
  }
};

export const paintPortrait = (ctx: Context, exhibit: Exhibit, rect: Rect, font: FontFn) => {
  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.width, rect.height);
  ctx.clip();
  stadium(ctx, rect, seeded(exhibit.id));

  const scale = rect.height / 600;
  ctx.translate(rect.x + rect.width / 2, rect.y + rect.height + 4);
  ctx.scale(scale, scale);
  figure(ctx, exhibit, font);
  ctx.restore();
};

export const paintMatch = (ctx: Context, score: string, rect: Rect, font: FontFn) => {
  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.width, rect.height);
  ctx.clip();
  stadium(ctx, rect, seeded(score));

  const x = rect.x + rect.width / 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = PALETTE.cream;
  ctx.font = font(700, 184, "display");
  ctx.fillText(score, x, rect.y + rect.height * 0.49);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = font(600, 25, "display");
  ctx.fillText("LIVERPOOL FC", x, rect.y + rect.height * 0.8);
  ctx.restore();
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/**
 * Covers the rect with a photo like CSS object-fit, keeping the photo's focus
 * point centred, then prints the attribution the licence asks for.
 */
export const paintPhoto = (
  ctx: Context,
  image: HTMLImageElement,
  rect: Rect,
  photo: Photo,
  font: FontFn,
) => {
  const { focus } = photo;
  const scale = Math.max(rect.width / image.width, rect.height / image.height) * focus.zoom;
  const width = image.width * scale;
  const height = image.height * scale;
  const x = clamp(rect.x + rect.width / 2 - focus.x * width, rect.x + rect.width - width, rect.x);
  const y = clamp(rect.y + rect.height / 2 - focus.y * height, rect.y + rect.height - height, rect.y);

  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.width, rect.height);
  ctx.clip();
  ctx.drawImage(image, x, y, width, height);

  const strip = 34;
  ctx.fillStyle = "rgba(0, 0, 0, 0.62)";
  ctx.fillRect(rect.x, rect.y + rect.height - strip, rect.width, strip);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = font(500, 17);
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText(
    photo.license
      ? `Ảnh: ${photo.author} · ${photo.license.name} · ${photo.sourceLabel}`
      : `Ảnh: ${photo.author}`,
    rect.x + rect.width - 12,
    rect.y + rect.height - strip / 2,
  );
  ctx.restore();
};
