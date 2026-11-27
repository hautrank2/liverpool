import type { ShotState } from "./type";

type Source = "mouse" | "key" | "touch";

/** One charge curve and input ownership rule for both the pitch and waterfront. */
export const createShotController = (options: {
  allowed: () => boolean;
  onStart: () => void;
  onChange: (state: ShotState) => void;
  onKick: (power: number, lofted: boolean) => void;
  now?: () => number;
}) => {
  const now = options.now ?? (() => performance.now());
  let start: number | null = null;
  let source: Source | null = null;
  let power = 0;
  let lofted = false;
  const emit = () => options.onChange({ charging: start !== null, power, lofted });
  return {
    lofted: () => lofted,
    charge: (active: boolean, cancel = false, owner: Source = "touch") => {
      if (active) {
        if (start !== null || !options.allowed()) return;
        start = now(); source = owner; power = 0; options.onStart(); emit();
        return;
      }
      if (start === null || (!cancel && owner !== source)) return;
      const strength = Math.min(1, (now() - start) / 1250);
      start = null; source = null; power = 0; emit();
      if (!cancel) options.onKick(strength, lofted);
    },
    toggle: () => { lofted = !lofted; emit(); },
    update: () => {
      if (start === null) return;
      const next = Math.min(1, Math.floor((now() - start) / 12.5) / 100);
      if (next !== power) { power = next; emit(); }
    },
  };
};
