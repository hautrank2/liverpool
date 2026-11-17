import * as THREE from "three";

import { visitorKit } from "./visitor-style";
import type { VisitorStyle } from "./visitor-style";

export const kitTexture = (key: VisitorStyle["kit"]) => {
  const kit = visitorKit(key);
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.scale(512, 512);
    ctx.fillStyle = kit.shirt;
    ctx.fillRect(0, 0, 1, 1);
    ctx.fillStyle = kit.trim;
    ctx.strokeStyle = kit.trim;
    switch (kit.pattern) {
      case "halves":
        ctx.fillRect(0, 0, 0.5, 1);
        break;
      case "pinstripes":
        ctx.globalAlpha = 0.7;
        for (let x = 0.2; x < 0.82; x += 0.059) ctx.fillRect(x, 0, 0.0025, 1);
        break;
      case "geometric":
        ctx.globalAlpha = key === "2026-home" ? 0.085 : 0.26;
        for (let row = 0; row < 11; row += 1) {
          for (let col = -1; col < 11; col += 1) {
            const x = col / 10 + (row % 2) * 0.05;
            const y = row / 10;
            ctx.beginPath();
            ctx.moveTo(x, y + 0.058);
            ctx.lineTo(x + 0.056, y + 0.013);
            ctx.lineTo(x + 0.034, y + 0.071);
            ctx.lineTo(x + 0.009, y + 0.084);
            ctx.fill();
          }
        }
        break;
      case "tickets":
        ctx.globalAlpha = 0.08;
        ctx.lineWidth = 0.0018;
        for (let y = 0.05; y < 1; y += 0.073) {
          for (let x = 0.05; x < 1; x += 0.105) ctx.strokeRect(x, y, 0.08, 0.046);
        }
        break;
      case "waves":
        ctx.strokeStyle = "#8b2c47";
        ctx.globalAlpha = 0.39;
        ctx.lineWidth = 0.02;
        for (let y = -0.1; y < 1.2; y += 0.078) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.bezierCurveTo(0.35, y - 0.16, 0.57, y + 0.16, 1, y - 0.08);
          ctx.stroke();
        }
        break;
      case "plain":
        break;
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = kit.trim;
    if (kit.stripes) {
      ctx.lineWidth = 0.011;
      for (let i = 0; i < 3; i += 1) {
        const offset = i * 0.021;
        ctx.beginPath();
        ctx.moveTo(0.12, 0.095 + offset);
        ctx.lineTo(0.386, 0.005 + offset);
        ctx.moveTo(0.88, 0.095 + offset);
        ctx.lineTo(0.614, 0.005 + offset);
        ctx.stroke();
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.channel = 2; // The jersey's projected UV. Normal maps still use the original knit UV.
  texture.anisotropy = 4;
  return texture;
};

/** The squad number printed on the front of the left leg of the shorts. */
export const createShortsNumber = (number: string) => {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  const write = (printedNumber: string) => {
    if (!ctx) return;
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 112px system-ui, sans-serif";
    ctx.fillText(printedNumber, 64, 68, 124);
    texture.needsUpdate = true;
  };
  write(number);
  return { texture, write };
};

const luminance = (color: string) => {
  const { r, g, b } = new THREE.Color(color);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** First colour that stands out against the cloth, e.g. no red number on red shorts. */
export const contrastingInk = (cloth: string, candidates: string[]) => {
  const base = luminance(cloth);
  return candidates.find((color) => Math.abs(luminance(color) - base) > 0.3) ??
    (base > 0.4 ? "#141414" : "#ffffff");
};

export const createJerseyPrint = (number: string) => {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false; // The decal UV runs from the shoulders down.
  const write = (name: string, printedNumber = number) => {
    if (!ctx) return;
    const text = name.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleUpperCase("vi");
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 32px system-ui, sans-serif";
    ctx.fillText(text, 128, 39, 223);
    ctx.font = "900 130px system-ui, sans-serif";
    ctx.fillText(printedNumber, 128, text ? 138 : 115, 170);
    texture.needsUpdate = true;
  };
  write("");
  return { texture, write };
};
