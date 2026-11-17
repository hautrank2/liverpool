import * as THREE from "three";

import { matchSchedule } from "~/app/liverpool/_data/next-match";
import type { NextMatch } from "~/app/liverpool/_data/next-match";

import { PALETTE } from "./palette";
import { paintMatch, paintPhoto, paintPortrait } from "./portraits";
import { playerSeasonStats, SEASON_STATS } from "./season-stats";
import type {
  Exhibit,
  GalleryFonts,
  Honour,
  MemorialEntry,
  Player,
} from "./type";

type Context = CanvasRenderingContext2D;

const canvasOf = (width: number, height: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Trình duyệt không hỗ trợ canvas 2D.");
  return { canvas, ctx };
};

const wrap = (ctx: Context, text: string, maxWidth: number) => {
  const lines: string[] = [];
  let line = "";

  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }

  if (line) lines.push(line);
  return lines;
};

/** Draws wrapped text and returns the baseline after the last line. */
const paragraph = (
  ctx: Context,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = Number.POSITIVE_INFINITY,
) => {
  const all = wrap(ctx, text, maxWidth);
  const lines = all.slice(0, maxLines);
  if (all.length > lines.length) lines[lines.length - 1] += "…";
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
  return y + lines.length * lineHeight;
};

const spaced = (ctx: Context, text: string, x: number, y: number, gap: number) => {
  const width = [...text].reduce(
    (sum, char) => sum + ctx.measureText(char).width + gap,
    -gap,
  );
  let cursor = x - width / 2;

  ctx.textAlign = "left";
  for (const char of text) {
    ctx.fillText(char, cursor, y);
    cursor += ctx.measureText(char).width + gap;
  }
  ctx.textAlign = "center";
};

const frame = (ctx: Context, width: number, height: number, inset: number) => {
  ctx.strokeStyle = PALETTE.goldSoft;
  ctx.lineWidth = 3;
  ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
};

const shirtPath = (ctx: Context, cx: number, top: number, scale: number) => {
  const p = (x: number, y: number) => [cx + x * scale, top + y * scale] as const;
  ctx.beginPath();
  ctx.moveTo(...p(-60, 0));
  ctx.lineTo(...p(-150, 36));
  ctx.lineTo(...p(-196, 128));
  ctx.lineTo(...p(-132, 162));
  ctx.lineTo(...p(-110, 124));
  ctx.lineTo(...p(-110, 300));
  ctx.lineTo(...p(110, 300));
  ctx.lineTo(...p(110, 124));
  ctx.lineTo(...p(132, 162));
  ctx.lineTo(...p(196, 128));
  ctx.lineTo(...p(150, 36));
  ctx.lineTo(...p(60, 0));
  ctx.quadraticCurveTo(...p(0, 54), ...p(-60, 0));
  ctx.closePath();
};

export type Painter = ReturnType<typeof createPainter>;

export const createPainter = (fonts: GalleryFonts, anisotropy: number) => {
  const font = (weight: number, size: number, family: keyof GalleryFonts = "body") =>
    `${weight} ${size}px ${fonts[family]}`;

  const texture = (canvas: HTMLCanvasElement, repeat?: [number, number]) => {
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    result.anisotropy = anisotropy;
    if (repeat) {
      result.wrapS = THREE.RepeatWrapping;
      result.wrapT = THREE.RepeatWrapping;
      result.repeat.set(...repeat);
    }
    return result;
  };

  const timeline = (exhibit: Exhibit) => {
    const width = 640;
    const height = 896;
    const { canvas, ctx } = canvasOf(width, height);
    const glow = ctx.createLinearGradient(0, 0, 0, height);
    glow.addColorStop(0, PALETTE.redDeep);
    glow.addColorStop(0.35, PALETTE.panel);
    glow.addColorStop(1, PALETTE.panelDeep);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = PALETTE.red;
    ctx.fillRect(0, 0, 16, height);
    frame(ctx, width, height, 22);

    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = PALETTE.gold;
    ctx.font = font(700, exhibit.kicker.length > 5 ? 120 : 150, "display");
    ctx.fillText(exhibit.kicker, 60, 200);
    ctx.fillStyle = PALETTE.cream;
    ctx.font = font(600, 52, "display");
    const afterTitle = paragraph(ctx, exhibit.title.toUpperCase(), 60, 290, 520, 62, 2);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(60, afterTitle - 14, 88, 5);
    ctx.fillStyle = PALETTE.cream;
    ctx.font = font(500, 31);
    paragraph(ctx, exhibit.summary, 60, afterTitle + 50, 520, 46, 9);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = font(500, 22, "display");
    ctx.fillText("LIVERPOOL FC  ·  DÒNG THỜI GIAN", 60, height - 56);
    return texture(canvas);
  };

  const illustratedPanel = (exhibit: Exhibit) => {
    const width = 640;
    const height = 896;
    const picture = { x: 40, y: 40, width: 560, height: 520 };
    const { canvas, ctx } = canvasOf(width, height);
    ctx.fillStyle = PALETTE.panelDeep;
    ctx.fillRect(0, 0, width, height);
    frame(ctx, width, height, 22);
    if (exhibit.matchScore) paintMatch(ctx, exhibit.matchScore, picture, font);
    else if (!exhibit.photo || exhibit.zone !== "corridor") paintPortrait(ctx, exhibit, picture, font);

    const outline = () => {
      ctx.strokeStyle = PALETTE.goldSoft;
      ctx.lineWidth = 4;
      ctx.strokeRect(picture.x, picture.y, picture.width, picture.height);
    };
    outline();

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = PALETTE.cream;
    ctx.font = font(700, 56, "display");
    ctx.fillText(exhibit.title.toUpperCase(), 320, 628, 540);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = font(500, 28, "display");
    const kicker = exhibit.photo && exhibit.matchScore
      ? `${exhibit.kicker} · ${exhibit.matchScore}`
      : exhibit.kicker;
    ctx.fillText(kicker.toUpperCase(), 320, 672, 540);
    ctx.fillStyle = PALETTE.cream;
    ctx.font = font(500, 28);
    paragraph(ctx, exhibit.summary, 320, 724, 520, 42, 3);

    const result = texture(canvas);
    const { photo } = exhibit;
    if (photo) {
      const image = new Image();
      if (photo.src.startsWith("https://")) image.crossOrigin = "anonymous";
      image.onload = () => {
        paintPhoto(ctx, image, picture, photo, font);
        outline();
        result.needsUpdate = true;
      };
      image.src = photo.src;
    }
    return result;
  };

  const board = (honours: Honour[], note: string) => {
    const width = 2048;
    const height = 768;
    const { canvas, ctx } = canvasOf(width, height);
    ctx.fillStyle = PALETTE.panelDeep;
    ctx.fillRect(0, 0, width, height);
    frame(ctx, width, height, 26);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = PALETTE.gold;
    ctx.font = font(600, 60, "display");
    spaced(ctx, "BẢNG DANH HIỆU", width / 2, 116, 10);

    const columns = Math.ceil(honours.length / 2);
    const cellWidth = (width - 160) / columns;
    honours.forEach(({ count, label }, index) => {
      const rowLength = index < columns ? columns : honours.length - columns;
      const x = width / 2 + cellWidth * (index % columns - (rowLength - 1) / 2);
      const y = index < columns ? 330 : 590;
      ctx.fillStyle = PALETTE.cream;
      ctx.font = font(700, 168, "display");
      ctx.fillText(String(count), x, y);
      ctx.fillStyle = PALETTE.gold;
      ctx.font = font(700, 36);
      ctx.fillText(label.toUpperCase(), x, y + 56, cellWidth - 24);
    });

    ctx.fillStyle = PALETTE.muted;
    ctx.font = font(500, 26);
    ctx.fillText(note, width / 2, height - 46);
    return texture(canvas);
  };

  const slogan = () => {
    const { canvas, ctx } = canvasOf(2048, 200);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = PALETTE.gold;
    ctx.font = font(600, 118, "display");
    spaced(ctx, "YOU'LL NEVER WALK ALONE", 1024, 104, 18);
    return texture(canvas);
  };

  const memorial = (entries: MemorialEntry[]) => {
    const width = 1024;
    const height = 866;
    const { canvas, ctx } = canvasOf(width, height);
    ctx.fillStyle = PALETTE.stone;
    ctx.fillRect(0, 0, width, height);
    frame(ctx, width, height, 24);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = PALETTE.cream;
    ctx.font = font(600, 58, "display");
    spaced(ctx, "TƯỞNG NIỆM", width / 2, 130, 12);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(width / 2 - 50, 162, 100, 4);

    const cell = (width - 120) / entries.length;
    entries.forEach((entry, index) => {
      const x = 60 + cell * index + cell / 2;
      ctx.fillStyle = PALETTE.gold;
      ctx.font = font(700, 170, "display");
      ctx.fillText(entry.mark, x, 420);
      ctx.fillStyle = PALETTE.cream;
      ctx.font = font(600, 44, "display");
      ctx.fillText(entry.title.toUpperCase(), x, 500);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = font(500, 26);
      ctx.fillText(entry.line, x, 546);
    });

    ctx.fillStyle = PALETTE.muted;
    ctx.font = font(500, 30);
    ctx.fillText("Ngọn lửa vĩnh cửu · Không ai phải bước đi một mình", width / 2, 720);
    return texture(canvas);
  };

  const about = (exhibit: Exhibit) => {
    const width = 1024;
    const height = 745;
    const { canvas, ctx } = canvasOf(width, height);
    ctx.fillStyle = PALETTE.panelDeep;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = PALETTE.red;
    ctx.fillRect(0, 0, width, 14);
    frame(ctx, width, height, 26);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = PALETTE.gold;
    ctx.font = font(600, 30, "display");
    ctx.fillText("PHÒNG TRIỂN LÃM", 72, 120);
    ctx.fillStyle = PALETTE.cream;
    ctx.font = font(700, 86, "display");
    ctx.fillText("LIVERPOOL FC", 72, 210);
    ctx.font = font(500, 32);
    const afterSummary = paragraph(ctx, exhibit.summary, 72, 284, 880, 46, 3);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = font(500, 27);
    exhibit.facts.reduce(
      (y, fact) => paragraph(ctx, `•  ${fact}`, 72, y, 880, 40, 2) + 10,
      afterSummary + 30,
    );
    return texture(canvas);
  };

  const plaque = (exhibit: Exhibit) => {
    const { canvas, ctx } = canvasOf(512, 256);
    ctx.fillStyle = PALETTE.ebony;
    ctx.fillRect(0, 0, 512, 256);
    frame(ctx, 512, 256, 12);
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.gold;
    ctx.font = font(700, 104, "display");
    ctx.fillText(`×${exhibit.count ?? 1}`, 118, 132);
    ctx.textAlign = "left";
    ctx.fillStyle = PALETTE.cream;
    ctx.font = font(600, 34, "display");
    const lines = wrap(ctx, exhibit.title.toUpperCase(), 270).slice(0, 2);
    lines.forEach((line, index) => {
      ctx.fillText(line, 222, 132 + (index - (lines.length - 1) / 2) * 42);
    });
    return texture(canvas);
  };

  const pitch = () => {
    const width = 1050;
    const height = 680;
    const scale = 10;
    const { canvas, ctx } = canvasOf(width, height);

    for (let stripe = 0; stripe < 14; stripe += 1) {
      ctx.fillStyle = stripe % 2 ? PALETTE.pitch : PALETTE.pitchStripe;
      ctx.fillRect((stripe * width) / 14, 0, width / 14 + 1, height);
    }

    ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
    ctx.lineWidth = 5;
    ctx.strokeRect(20, 20, width - 40, height - 40);
    ctx.beginPath();
    ctx.moveTo(width / 2, 20);
    ctx.lineTo(width / 2, height - 20);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, 9.15 * scale, 0, Math.PI * 2);
    ctx.stroke();

    for (const side of [0, 1]) {
      const box = (depth: number, span: number) => {
        const x = side ? width - 20 - depth * scale : 20;
        ctx.strokeRect(x, height / 2 - (span * scale) / 2, depth * scale, span * scale);
      };
      box(16.5, 40.3);
      box(5.5, 18.3);
    }

    return texture(canvas);
  };

  const floor = (repeat: [number, number]) => {
    const size = 512;
    const { canvas, ctx } = canvasOf(size, size);
    const tiles = 2;
    const tile = size / tiles;

    for (let row = 0; row < tiles; row += 1) {
      for (let column = 0; column < tiles; column += 1) {
        const shade = (row + column) % 2 ? 0 : 6;
        ctx.fillStyle = `rgb(${42 + shade}, ${36 + shade}, ${38 + shade})`;
        ctx.fillRect(column * tile, row * tile, tile, tile);
      }
    }

    ctx.strokeStyle = PALETTE.floorGrout;
    ctx.lineWidth = 4;
    for (let index = 0; index <= tiles; index += 1) {
      ctx.beginPath();
      ctx.moveTo(index * tile, 0);
      ctx.lineTo(index * tile, size);
      ctx.moveTo(0, index * tile);
      ctx.lineTo(size, index * tile);
      ctx.stroke();
    }

    return texture(canvas, repeat);
  };

  const runner = () => {
    const { canvas, ctx } = canvasOf(256, 1024);
    ctx.fillStyle = PALETTE.redDeep;
    ctx.fillRect(0, 0, 256, 1024);
    ctx.fillStyle = PALETTE.goldSoft;
    ctx.fillRect(14, 0, 8, 1024);
    ctx.fillRect(234, 0, 8, 1024);
    return texture(canvas);
  };

  const shadow = () => {
    const { canvas, ctx } = canvasOf(256, 256);
    const gradient = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
    gradient.addColorStop(0, "rgba(0, 0, 0, 0.7)");
    gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
    return texture(canvas);
  };

  /** Bright near the lamp, fading toward the floor; used as a cone alpha map. */
  const beam = () => {
    const { canvas, ctx } = canvasOf(8, 256);
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, "#ffffff");
    gradient.addColorStop(1, "#000000");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 8, 256);
    const result = texture(canvas);
    result.colorSpace = THREE.NoColorSpace;
    return result;
  };

  const banner = () => {
    const { canvas, ctx } = canvasOf(1024, 128);
    ctx.fillStyle = PALETTE.red;
    ctx.fillRect(0, 0, 1024, 128);
    ctx.fillStyle = PALETTE.cream;
    ctx.fillRect(0, 8, 1024, 6);
    ctx.fillRect(0, 114, 1024, 6);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = font(600, 52, "display");
    ["YNWA", "THE KOP", "ANFIELD", "1892"].forEach((word, index) => {
      ctx.fillText(word, 128 + index * 256, 66);
    });
    const result = texture(canvas);
    result.wrapS = THREE.RepeatWrapping;
    return result;
  };

  const shirtBack = (player: Player) => {
    const { canvas, ctx } = canvasOf(256, 300);
    shirtPath(ctx, 128, 20, 0.62);
    const cloth = ctx.createLinearGradient(0, 0, 256, 0);
    cloth.addColorStop(0, PALETTE.redDeep);
    cloth.addColorStop(0.5, PALETTE.red);
    cloth.addColorStop(1, PALETTE.redDeep);
    ctx.fillStyle = cloth;
    ctx.fill();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = PALETTE.cream;
    const name = player.shirtName;
    ctx.font = font(600, name.length > 10 ? 18 : 24, "display");
    ctx.fillText(name, 128, 82);
    ctx.font = font(700, 96, "display");
    ctx.fillText(String(player.number), 128, 160);
    return texture(canvas);
  };

  const namePlate = (player: Player) => {
    const { canvas, ctx } = canvasOf(512, 148);
    const stats = playerSeasonStats(player.number);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillRect(0, 0, 512, 148);
    ctx.fillStyle = PALETTE.red;
    ctx.fillRect(0, 0, 112, 148);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = PALETTE.cream;
    ctx.font = font(700, 62, "display");
    ctx.fillText(String(player.number), 56, 76);
    ctx.textAlign = "left";
    ctx.font = font(600, 34, "display");
    const lines = wrap(ctx, player.name.toUpperCase(), 370).slice(0, 2);
    lines.forEach((line, index) => {
      ctx.fillText(line, 132, 58 + (index - (lines.length - 1) / 2) * 38);
    });
    ctx.fillStyle = PALETTE.gold;
    ctx.font = font(700, 26);
    ctx.fillText(stats ? `${stats[1]} bàn  ·  ${stats[2]} kiến tạo` : "Chưa có số liệu", 132, 117);
    return texture(canvas);
  };

  const squadBoard = (
    groups: { title: string; players: Player[] }[],
    heading: string,
    subtitle: string,
    note: string,
  ) => {
    const width = 1600;
    const height = 1000;
    const { canvas, ctx } = canvasOf(width, height);
    ctx.fillStyle = PALETTE.panelDeep;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = PALETTE.red;
    ctx.fillRect(0, 0, width, 16);
    frame(ctx, width, height, 26);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = PALETTE.cream;
    ctx.font = font(700, 72, "display");
    spaced(ctx, heading.toUpperCase(), width / 2, 130, 8);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = font(600, 32);
    ctx.fillText(subtitle, width / 2, 186);

    const column = (width - 160) / groups.length;
    groups.forEach(({ title, players }, index) => {
      const x = 80 + column * index + 24;
      ctx.textAlign = "left";
      ctx.fillStyle = PALETTE.gold;
      ctx.font = font(600, 34, "display");
      ctx.fillText(title.toUpperCase(), x, 270);
      players.forEach((item, row) => {
        const y = 330 + row * 56;
        ctx.fillStyle = PALETTE.cream;
        ctx.font = font(700, 36, "display");
        ctx.fillText(String(item.number).padStart(2, " "), x, y);
        ctx.font = font(600, 28);
        ctx.fillText(item.name, x + 66, y);
      });
    });

    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.muted;
    ctx.font = font(500, 24);
    ctx.fillText(`${SEASON_STATS.competition} ${SEASON_STATS.season} · ${SEASON_STATS.verified}`, width / 2, height - 82);
    ctx.fillText(note, width / 2, height - 48);
    return texture(canvas);
  };

  const tactics = (coach: string) => {
    const width = 1200;
    const height = 800;
    const { canvas, ctx } = canvasOf(width, height);
    ctx.fillStyle = PALETTE.whiteboard;
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = PALETTE.marker;
    ctx.font = font(700, 44, "display");
    ctx.fillText(`HLV ${coach.toUpperCase()}`, 60, 80);
    ctx.font = font(500, 26);
    ctx.fillText("Bảng minh họa", 60, 118);

    const pitch = { x: 160, y: 150, width: 880, height: 600 };
    ctx.strokeStyle = PALETTE.marker;
    ctx.lineWidth = 4;
    ctx.strokeRect(pitch.x, pitch.y, pitch.width, pitch.height);
    ctx.beginPath();
    ctx.moveTo(pitch.x, pitch.y + pitch.height / 2);
    ctx.lineTo(pitch.x + pitch.width, pitch.y + pitch.height / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(pitch.x + pitch.width / 2, pitch.y + pitch.height / 2, 70, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeRect(pitch.x + pitch.width / 2 - 160, pitch.y + pitch.height - 110, 320, 110);

    // Generic markers and arrows: decoration, not a real line-up.
    const marks: [number, number][] = [
      [0.5, 0.92], [0.18, 0.75], [0.39, 0.78], [0.61, 0.78], [0.82, 0.75],
      [0.38, 0.6], [0.62, 0.6], [0.2, 0.42], [0.5, 0.45], [0.8, 0.42], [0.5, 0.28],
    ];
    ctx.fillStyle = PALETTE.red;
    for (const [mx, my] of marks) {
      ctx.beginPath();
      ctx.arc(pitch.x + mx * pitch.width, pitch.y + my * pitch.height, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "#1f5fbf";
    ctx.lineWidth = 5;
    const arrow = (from: [number, number], to: [number, number]) => {
      const [fx, fy] = [pitch.x + from[0] * pitch.width, pitch.y + from[1] * pitch.height];
      const [tx, ty] = [pitch.x + to[0] * pitch.width, pitch.y + to[1] * pitch.height];
      const angle = Math.atan2(ty - fy, tx - fx);
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.quadraticCurveTo((fx + tx) / 2 + 40, (fy + ty) / 2, tx, ty);
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - 22 * Math.cos(angle - 0.4), ty - 22 * Math.sin(angle - 0.4));
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - 22 * Math.cos(angle + 0.4), ty - 22 * Math.sin(angle + 0.4));
      ctx.stroke();
    };
    arrow([0.82, 0.72], [0.9, 0.3]);
    arrow([0.18, 0.72], [0.12, 0.32]);
    arrow([0.5, 0.42], [0.55, 0.12]);
    return texture(canvas);
  };

  const sign = (label = "THIS IS ANFIELD") => {
    const { canvas, ctx } = canvasOf(1024, 208);
    ctx.fillStyle = PALETTE.redDeep;
    ctx.fillRect(0, 0, 1024, 208);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, 996, 180);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = PALETTE.cream;
    ctx.font = font(700, 104, "display");
    spaced(ctx, label, 512, 110, 14);
    return texture(canvas);
  };

  const gates = () => {
    const width = 1400;
    const height = 1000;
    const { canvas, ctx } = canvasOf(width, height);
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#2a0c13");
    sky.addColorStop(1, PALETTE.panelDeep);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    frame(ctx, width, height, 24);

    const left = 250;
    const right = width - 250;
    const top = 330;
    const bottom = height - 90;
    ctx.fillStyle = PALETTE.iron;
    ctx.fillRect(left - 70, top - 120, 70, bottom - top + 120);
    ctx.fillRect(right, top - 120, 70, bottom - top + 120);
    ctx.strokeStyle = PALETTE.goldSoft;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.quadraticCurveTo(width / 2, top - 200, right, top);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.iron;
    ctx.lineWidth = 12;
    for (let x = left + 30; x < right; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x, bottom);
      ctx.lineTo(x, top + 40);
      ctx.stroke();
    }
    ctx.lineWidth = 14;
    for (const y of [top + 40, (top + bottom) / 2, bottom - 20]) {
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
      ctx.stroke();
    }
    ctx.strokeStyle = PALETTE.goldSoft;
    ctx.lineWidth = 6;
    for (let x = left + 80; x < right - 40; x += 160) {
      ctx.beginPath();
      ctx.arc(x, (top + bottom) / 2, 34, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = PALETTE.gold;
    ctx.font = font(600, 54, "display");
    spaced(ctx, "YOU'LL NEVER WALK ALONE", width / 2, top - 120, 8);
    ctx.fillStyle = PALETTE.cream;
    ctx.font = font(700, 40, "display");
    spaced(ctx, "SHANKLY GATES · 1982", width / 2, 110, 10);
    return texture(canvas);
  };

  const rug = () => {
    const { canvas, ctx } = canvasOf(512, 512);
    ctx.beginPath();
    ctx.arc(256, 256, 250, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.redDeep;
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(256, 256, 226, 0, Math.PI * 2);
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = PALETTE.cream;
    ctx.font = font(700, 120, "display");
    ctx.fillText("YNWA", 256, 262);
    return texture(canvas);
  };

  // Read across the pitch from the far stands: few lines, large bold type and a
  // flat dark field so mipmapped text keeps its contrast at a distance.
  const nextMatch = (match: NextMatch, upcoming: boolean) => {
    const width = 3072;
    const height = 720;
    const centre = width / 2;
    const { canvas, ctx } = canvasOf(width, height);
    const schedule = matchSchedule(match);

    ctx.fillStyle = "#12070a";
    ctx.fillRect(0, 0, width, height);
    const glow = ctx.createRadialGradient(centre, 330, 80, centre, 330, 1500);
    glow.addColorStop(0, "rgba(140, 18, 44, 0.55)");
    glow.addColorStop(1, "rgba(140, 18, 44, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 118, width, height - 118);

    // Header strip: dark type on gold reads even where the board is a few pixels tall.
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(0, 0, width, 118);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#12070a";
    ctx.font = font(700, 78, "display");
    ctx.fillText(
      `${upcoming ? "TRẬN ĐẤU SẮP TỚI" : "LỊCH ĐẤU ĐÃ CÔNG BỐ"}  ·  ${match.competition.toUpperCase()}`,
      centre,
      62,
      width - 160,
    );

    ctx.fillStyle = "#ffffff";
    ctx.font = font(700, 196, "display");
    ctx.fillText(match.home.toUpperCase(), 770, 300, 1240);
    ctx.fillText(match.away.toUpperCase(), width - 770, 300, 1240);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = font(700, 112, "display");
    ctx.fillText("VS", centre, 296);

    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(centre - 1300, 418, 2600, 5);
    ctx.font = font(700, 108, "display");
    ctx.fillText(`${schedule.date.toUpperCase()}  ·  ${schedule.vietnam} GIỜ VIỆT NAM`, centre, 506, width - 200);

    ctx.fillStyle = "#ffffff";
    ctx.font = font(600, 64, "display");
    ctx.fillText(`${match.venue.toUpperCase()}  ·  ${schedule.uk} GIỜ ANH`, centre, 603, width - 200);

    ctx.fillStyle = PALETTE.muted;
    ctx.font = font(500, 32);
    ctx.fillText(
      `Nguồn: Liverpool FC / Manchester United / Premier League  ·  Xác minh ${match.verifiedOn.split("-").reverse().join("/")}`,
      centre,
      680,
      width - 200,
    );
    return texture(canvas);
  };

  return {
    nextMatch,
    timeline,
    illustratedPanel,
    board,
    slogan,
    memorial,
    about,
    plaque,
    pitch,
    floor,
    runner,
    shadow,
    beam,
    banner,
    shirtBack,
    namePlate,
    squadBoard,
    tactics,
    sign,
    gates,
    rug,
  };
};
