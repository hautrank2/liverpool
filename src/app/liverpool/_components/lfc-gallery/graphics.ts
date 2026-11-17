export const GRAPHICS_OPTIONS = {
  auto: "Tự động",
  smooth: "Mượt",
  low: "Thấp",
  medium: "Trung bình",
  high: "Cao",
  ultra: "Cực cao",
} as const;

export type GraphicsQuality = keyof typeof GRAPHICS_OPTIONS;
export type GraphicsPreset = Exclude<GraphicsQuality, "auto">;

export const DEFAULT_GRAPHICS: GraphicsQuality = "smooth";

export const GRAPHICS_PRESETS = {
  low: { density: 0.8, pixels: 700_000, shadows: false, shadowHz: 0, seatRange: 0 },
  medium: { density: 1, pixels: 1_250_000, shadows: false, shadowHz: 0, seatRange: 10 },
  smooth: { density: 1.25, pixels: 1_800_000, shadows: false, shadowHz: 0, seatRange: 8 },
  high: { density: 1.5, pixels: 2_000_000, shadows: true, shadowHz: 16, seatRange: 21 },
  ultra: { density: 2, pixels: 3_500_000, shadows: true, shadowHz: 20, seatRange: 40 },
} satisfies Record<GraphicsPreset, object>;

const STORAGE_KEY = "lfc-graphics-quality-v2";

export const readGraphics = (): GraphicsQuality => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && Object.hasOwn(GRAPHICS_OPTIONS, saved)) return saved as GraphicsQuality;
  } catch {
    // The app still works with browser storage disabled.
  }
  return DEFAULT_GRAPHICS;
};

export const saveGraphics = (quality: GraphicsQuality) => {
  try {
    localStorage.setItem(STORAGE_KEY, quality);
  } catch {
    // Apply the setting for this visit even if it cannot be saved.
  }
};

export const automaticGraphics = (): GraphicsPreset => {
  const cpu = navigator.hardwareConcurrency || 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  if (cpu <= 4 || memory <= 4) return "low";
  return "medium";
};
