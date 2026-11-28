"use client";

import { ChevronDown, ChevronUp, ChevronsUp, FastForward, Footprints, RotateCcw, RotateCw, Zap } from "lucide-react";
import type { PointerEvent } from "react";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";
import type { MoveKey, ShotState } from "./type";

const MOVE_BUTTONS = [
  { key: "forward", label: "Đi tới", icon: ChevronUp, place: "col-start-2 row-start-2" },
  { key: "turnLeft", label: "Xoay trái", icon: RotateCcw, place: "col-start-1 row-start-3" },
  { key: "back", label: "Lùi lại", icon: ChevronDown, place: "col-start-2 row-start-3" },
  { key: "turnRight", label: "Xoay phải", icon: RotateCw, place: "col-start-3 row-start-3" },
] as const;

export const ShotControls = ({ shot, toggleLoft }: { shot: ShotState; toggleLoft: () => void }) => (
  <div className="lfc-shot-controls absolute bottom-3 left-3 z-10 w-[calc(100%-11rem)] max-w-52 rounded-xl border border-border bg-background/90 p-3 text-xs md:bottom-14 md:left-1/2 md:w-52 md:-translate-x-1/2">
    <div className="mb-2 flex items-center justify-between gap-2">
      <Button size="sm" variant="outline" aria-pressed={shot.lofted} onClick={toggleLoft} className="h-7 px-2 text-xs">
        {shot.lofted ? "Sút bổng" : "Sút sệt"}<span className="hidden text-muted-foreground md:inline"> · V</span>
      </Button>
      <span className="tabular-nums">{Math.round(shot.power * 100)}%</span>
    </div>
    <div role="progressbar" aria-label="Lực sút" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(shot.power * 100)} className="h-2 overflow-hidden rounded-full bg-muted">
      <div className="h-full origin-left rounded-full bg-(--lfc-gold)" style={{ transform: `scaleX(${shot.power})` }} />
    </div>
    <p className="mt-2 text-muted-foreground">{shot.charging ? "Thả để sút" : "Giữ chuột phải / K để lên lực"}</p>
  </div>
);

export const MoveControls = ({ hold, jump, punch, chargeKick }: {
  hold: (key: MoveKey, active: boolean) => void;
  jump: () => void; punch: () => void;
  chargeKick: (active: boolean, cancel?: boolean) => void;
}) => {
  const handlers = (key: MoveKey) => ({
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); hold(key, true);
    },
    onPointerUp: () => hold(key, false),
    onLostPointerCapture: () => hold(key, false),
    onPointerCancel: () => hold(key, false),
    onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
  });
  return (
    <div role="group" aria-label="Di chuyển" className="lfc-move-controls absolute bottom-3 right-3 z-10 grid grid-cols-3 gap-1.5 md:hidden">
      <Button variant="outline" size="sm" className="lfc-run-button col-span-3 row-start-1 touch-none select-none bg-background dark:bg-background dark:hover:bg-card" {...handlers("sprint")}>
        <FastForward className="-rotate-90" /> Giữ để chạy
      </Button>
      <Button variant="outline" size="icon" className="col-start-1 row-start-2 size-11 touch-none select-none bg-background dark:bg-background dark:hover:bg-card" aria-label="Nhảy" onClick={jump}><ChevronsUp /></Button>
      <Button variant="outline" size="icon" className="col-start-3 row-start-2 size-11 touch-none select-none bg-background dark:bg-background dark:hover:bg-card" aria-label="Đấm" onClick={punch}><Zap /></Button>
      {MOVE_BUTTONS.map(({ key, label, icon: Icon, place }) => (
        <Button key={key} variant="outline" size="icon" className={cn("size-11 touch-none select-none bg-background dark:bg-background dark:hover:bg-card", place)} aria-label={label} {...handlers(key)}><Icon /></Button>
      ))}
      <Button variant="outline" size="sm" className="col-span-3 row-start-4 touch-none select-none bg-background dark:bg-background dark:hover:bg-card" aria-label="Đá bóng"
        onPointerDown={(event) => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); chargeKick(true); }}
        onPointerUp={() => chargeKick(false)} onPointerCancel={() => chargeKick(false, true)} onLostPointerCapture={() => chargeKick(false, true)}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => { if ((event.key === " " || event.key === "Enter") && !event.repeat) { event.preventDefault(); chargeKick(true); } }}
        onKeyUp={(event) => { if (event.key === " " || event.key === "Enter") { event.preventDefault(); chargeKick(false); } }}>
        <Footprints /> Giữ để sút
      </Button>
    </div>
  );
};
