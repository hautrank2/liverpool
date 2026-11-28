export const HAIRSTYLES = {
  short02: "Tóc rẽ ngôi",
  short01: "Tóc chải gọn",
  short03: "Tóc ngắn",
  short04: "Tóc vuốt cao",
  afro01: "Tóc xoăn phồng",
  cornrows: "Tóc tết sát",
  bob01: "Tóc bob",
  braid01: "Tóc thắt bím",
  ponytail01: "Tóc đuôi ngựa",
  long01: "Tóc dài",
  shaved: "Cạo đầu",
};

export const BEARDS = {
  none: "Cạo sạch",
  stubble: "Râu lún phún",
  mustache: "Ria mép",
  goatee: "Râu dê",
  short_beard: "Râu ngắn",
  full_beard: "Râu dài",
};

export const BODY_TYPES = {
  male: "Nam",
  female: "Nữ",
};

export const PREFERRED_FEET = {
  right: "Phải",
  left: "Trái",
};

type KitPattern = "geometric" | "tickets" | "waves" | "pinstripes" | "plain" | "halves";

type Kit = {
  name: string;
  source: string;
  shirt: string;
  shorts: string;
  socks: string;
  trim: string;
  print: string;
  pattern: KitPattern;
  stripes?: boolean;
};

const archive = (slug: string) => `https://www.footballkitarchive.com/liverpool-fc-${slug}/`;

// Selected designs and reference links from “Danh mục ảnh” in Liverpool-Kits-Theo-Mua.xlsx.
export const VISITOR_KITS = {
  "2026-home": {
    name: "2026–27 · Sân nhà",
    source: archive("2026-27-home-kit-448385"),
    shirt: "#a71732", shorts: "#a71732", socks: "#a71732", trim: "#f1ece7", print: "#ffffff",
    pattern: "geometric", stripes: true,
  },
  "2026-away": {
    name: "2026–27 · Sân khách",
    source: archive("2026-27-away-kit-449840"),
    shirt: "#f2ede4", shorts: "#a71930", socks: "#f2ede4", trim: "#ae1a36", print: "#aa1632",
    pattern: "tickets", stripes: true,
  },
  "2026-third": {
    name: "2026–27 · Mẫu thứ ba",
    source: archive("2026-27-third-kit-450647"),
    shirt: "#222125", shorts: "#222125", socks: "#222125", trim: "#bfbcc1", print: "#d8d4dc",
    pattern: "waves", stripes: true,
  },
  "2025-third": {
    name: "2025–26 · Mẫu thứ ba",
    source: archive("2025-26-third-kit-374742"),
    shirt: "#3c8b79", shorts: "#f3f1e9", socks: "#3c8b79", trim: "#f4f2e9", print: "#ffffff",
    pattern: "plain", stripes: true,
  },
  "2019-home": {
    name: "2019–20 · Sân nhà",
    source: archive("2019-20-home-kit-2399"),
    shirt: "#a3152b", shorts: "#a3152b", socks: "#a3152b", trim: "#f8f4eb", print: "#ffffff",
    pattern: "pinstripes",
  },
  "2004-home": {
    name: "2004–05 · Sân nhà",
    source: archive("2004-05-home-kit-800"),
    shirt: "#c51526", shorts: "#c51526", socks: "#c51526", trim: "#f4efe5", print: "#ffffff",
    pattern: "plain",
  },
  "1989-home": {
    name: "1989–90 · Sân nhà",
    source: archive("1989-90-home-kit-859"),
    shirt: "#d32232", shorts: "#ca162b", socks: "#ca162b", trim: "#fcf8ef", print: "#ffffff",
    pattern: "geometric", stripes: true,
  },
  "1989-away": {
    name: "1989–90 · Sân khách",
    source: archive("1989-90-away-kit-860"),
    shirt: "#a4a4a9", shorts: "#a4a4a9", socks: "#a4a4a9", trim: "#be1e32", print: "#ac192e",
    pattern: "geometric", stripes: true,
  },
  "1892-home": {
    name: "1892–93 · Sân nhà",
    source: archive("1892-93-home-kit-8896"),
    shirt: "#e9e6d7", shorts: "#eeeadc", socks: "#222a33", trim: "#407db5", print: "#30354a",
    pattern: "halves",
  },
} satisfies Record<string, Kit>;

export type VisitorStyle = {
  gender: keyof typeof BODY_TYPES;
  hair: keyof typeof HAIRSTYLES;
  beard: keyof typeof BEARDS;
  foot: keyof typeof PREFERRED_FEET;
  kit: keyof typeof VISITOR_KITS;
  name: string;
  number: string;
};

export type VisitorPreview = "face" | "kit" | "back" | "full";
export const JERSEY_NAME_LIMIT = 20;
export const DEFAULT_JERSEY_NUMBER = "12";

export const jerseyNumber = (value: string) =>
  /^\d{1,2}$/.test(value) && Number(value) >= 1 ? String(Number(value)) : DEFAULT_JERSEY_NUMBER;

export const DEFAULT_VISITOR_STYLE: VisitorStyle = {
  gender: "male",
  hair: "short02",
  beard: "none",
  foot: "right",
  kit: "2026-home",
  name: "",
  number: DEFAULT_JERSEY_NUMBER,
};

const STORAGE_KEY = "lfc-visitor-style-v1";

const readOption = <T extends Record<string, unknown>>(options: T, value: unknown, fallback: keyof T): keyof T =>
  typeof value === "string" && Object.hasOwn(options, value) ? value as keyof T : fallback;

export const validateVisitorStyle = (value: unknown): VisitorStyle => {
  const defaults = DEFAULT_VISITOR_STYLE;
  if (typeof value !== "object" || value === null || Array.isArray(value)) return defaults;
  const data = value as Record<string, unknown>;
  return {
    gender: readOption(BODY_TYPES, data.gender, defaults.gender),
    hair: readOption(HAIRSTYLES, data.hair, defaults.hair),
    beard: readOption(BEARDS, data.beard, defaults.beard),
    foot: readOption(PREFERRED_FEET, data.foot, defaults.foot),
    kit: readOption(VISITOR_KITS, data.kit, defaults.kit),
    name: typeof data.name === "string" ? data.name.replace(/[\p{Cc}\p{Cf}]/gu, "").slice(0, JERSEY_NAME_LIMIT) : defaults.name,
    number: typeof data.number === "string" ? jerseyNumber(data.number) : defaults.number,
  };
};

export const loadVisitorStyle = (): VisitorStyle => {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved ? validateVisitorStyle(JSON.parse(saved)) : DEFAULT_VISITOR_STYLE;
  } catch {
    return DEFAULT_VISITOR_STYLE;
  }
};

export const saveVisitorStyle = (value: VisitorStyle) => {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(validateVisitorStyle(value)));
  } catch {
    // Private browsing and blocked storage still allow editing for the current visit.
  }
};

export const visitorKit = (key: VisitorStyle["kit"]): Kit => VISITOR_KITS[key];
