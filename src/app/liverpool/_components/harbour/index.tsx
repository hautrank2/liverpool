"use client";

import { ArrowLeft, Crosshair, DoorOpen, HelpCircle, LoaderCircle, LocateFixed, Shirt } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "~/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "~/components/ui/dialog";
import { AvatarCustomizer } from "../lfc-gallery/avatar-customizer";
import { DEFAULT_GRAPHICS, GRAPHICS_OPTIONS, saveGraphics } from "../lfc-gallery/graphics";
import type { GraphicsPreset, GraphicsQuality } from "../lfc-gallery/graphics";
import { MoveControls, ShotControls } from "../lfc-gallery/play-controls";
import type { ShotState } from "../lfc-gallery/type";
import { DEFAULT_VISITOR_STYLE, saveVisitorStyle } from "../lfc-gallery/visitor-style";
import type { VisitorStyle } from "../lfc-gallery/visitor-style";
import type { mountHarbour } from "./scene";
import "~/styles/liverpool.css";

const GALLERY_URL = "/?scene=gallery&entry=harbour";
const CONTROLS = [
  ["Click vào khung 3D", "Bật chế độ ngắm trên máy tính"],
  ["Di chuột khi ngắm", "Xoay góc nhìn"],
  ["Click trái / chạm", "Đấm theo hướng nhìn"],
  ["Giữ chuột phải / K", "Nạp lực, thả để sút theo hướng đang nhìn"],
  ["V", "Đổi sút sệt / sút bổng"],
  ["Kéo / vuốt", "Xoay góc nhìn khi con trỏ tự do hoặc trên điện thoại"],
  ["W A S D / ↑ ↓", "Đi theo hướng camera"],
  ["Q / E hoặc ← / →", "Xoay camera bằng phím"],
  ["Giữ Shift + W A S D", "Chạy theo hướng đang đi"],
  ["Space", "Nhảy"],
  ["Cuộn chuột", "Đưa camera lại gần hoặc ra xa"],
  ["Esc", "Thoát chế độ ngắm hoặc đóng thông tin"],
] as const;

export const Harbour = () => {
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const handle = useRef<ReturnType<typeof mountHarbour> | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "leaving" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [locked, setLocked] = useState(false);
  const [help, setHelp] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [style, setStyle] = useState(DEFAULT_VISITOR_STYLE);
  const [graphics, setGraphics] = useState<GraphicsQuality>(DEFAULT_GRAPHICS);
  const [level, setLevel] = useState<GraphicsPreset | null>(null);
  const [shot, setShot] = useState<ShotState>({ charging: false, power: 0, lofted: false });
  const leave = () => {
    handle.current?.pause(true); setStatus("leaving"); router.push(GALLERY_URL);
  };
  useEffect(() => {
    const stage = ref.current;
    if (!stage) return;
    let disposed = false;
    void import("./scene").then(({ mountHarbour }) => {
      if (disposed) return;
      handle.current = mountHarbour(stage, {
        onExit: () => { setStatus("leaving"); router.push(GALLERY_URL); },
        onLockChange: setLocked, onShotChange: setShot, onGraphicsLevel: setLevel,
        onError: () => setStatus("error"),
      });
      setGraphics(handle.current.graphics); setStyle(handle.current.initialStyle); setStatus("ready");
      stage.focus({ preventScroll: true });
    }).catch(() => { if (!disposed) setStatus("error"); });
    return () => { disposed = true; handle.current?.dispose(); handle.current = null; };
  }, [router, attempt]);
  useEffect(() => { handle.current?.pause(help || customizing); }, [help, customizing]);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && customizing && !help) { setCustomizing(false); handle.current?.customize(false); }
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [customizing, help]);
  const customize = (active: boolean) => { setCustomizing(active); handle.current?.customize(active); };
  const changeGraphics = (choice: GraphicsQuality) => { setGraphics(choice); saveGraphics(choice); handle.current?.setGraphics(choice); };
  const changeStyle = <K extends keyof VisitorStyle>(key: K, value: VisitorStyle[K]) => {
    const next = { ...style, [key]: value }; setStyle(next); saveVisitorStyle(next);
    const frame = key === "name" || key === "number" ? "back" : key === "foot" ? "full" : key === "hair" || key === "beard" ? "face" : "kit";
    handle.current?.style(next, frame);
  };
  const ready = status === "ready";
  return (
    <Dialog open={help} onOpenChange={setHelp}>
      <div lang="vi" className="lfc-gallery flex h-dvh w-full flex-col overflow-hidden bg-background font-(family-name:--font-lfc-body) text-foreground selection:bg-primary/40">
        <header className="lfc-header flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border px-3 sm:px-4">
          <div className="flex min-w-0 items-center gap-3">
            <button onClick={leave} aria-label="Về sân Anfield" className="rounded-full border border-border p-1.5 text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" /></button>
            <h1 className="truncate font-(family-name:--font-lfc-display) text-sm font-semibold uppercase tracking-[0.2em] sm:text-base">Liverpool<span className="hidden px-1.5 text-(--lfc-gold) sm:inline">·</span><span className="hidden font-normal text-muted-foreground sm:inline">Bến cảng</span></h1>
          </div>
          <div className="lfc-header-actions flex items-center gap-1.5">
            <label className="flex items-center gap-1.5 text-xs"><span className="hidden lg:inline">Đồ họa</span>
              <select aria-label="Chất lượng đồ họa" value={graphics} onChange={(event) => changeGraphics(event.target.value as GraphicsQuality)} className="h-8 max-w-28 rounded-md border border-border bg-background px-1 text-foreground sm:max-w-none">
                {Object.entries(GRAPHICS_OPTIONS).map(([value, label]) => <option key={value} value={value}>{value === "auto" && level ? `${label} · ${GRAPHICS_OPTIONS[level]}` : label}</option>)}
              </select>
            </label>
            <Button variant={customizing ? "default" : "outline"} size="sm" disabled={!ready} onClick={() => customize(!customizing)} aria-label="Tùy chỉnh nhân vật" aria-expanded={customizing}><Shirt /><span className="hidden sm:inline">Nhân vật</span></Button>
            <DialogTrigger asChild><Button variant="outline" size="sm" aria-label="Hướng dẫn điều khiển"><HelpCircle /><span className="hidden sm:inline">Hướng dẫn</span></Button></DialogTrigger>
          </div>
        </header>
        <main className="lfc-main relative flex min-h-0 flex-1 overflow-hidden flex-col md:flex-row">
          <section className="lfc-stage relative min-w-0 flex-1 overflow-hidden" aria-label="Bến cảng Liverpool 3D">
            <div ref={ref} tabIndex={0} role="application" aria-label="Bến cảng Liverpool 3D. Click vào khung để ngắm, click trái để đấm, giữ chuột phải hoặc K để sút, V đổi sút bổng, Space để nhảy, W A S D để đi, Shift để chạy."
              className="lfc-viewport absolute inset-0 touch-none outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring" />
            {ready && !customizing && <>
              <div className="lfc-view-actions absolute right-2 top-2 z-10 flex max-w-[calc(100%-1rem)] flex-wrap justify-end gap-1.5">
                {!locked && <><Button variant="outline" size="sm" onClick={() => handle.current?.lock()} aria-label="Bật chế độ ngắm" className="lfc-lock-view hidden bg-background dark:bg-background dark:hover:bg-card md:inline-flex"><Crosshair /><span className="hidden lg:inline">Ngắm</span></Button>
                  <Button variant="outline" size="sm" onClick={leave} className="bg-background dark:bg-background dark:hover:bg-card"><DoorOpen /> Về Anfield</Button></>}
                <Button variant="outline" size="sm" onClick={() => handle.current?.reset()} aria-label="Về lối vào" className="lfc-reset-view bg-background dark:bg-background dark:hover:bg-card"><LocateFixed /><span className="hidden lg:inline">Lối vào</span></Button>
              </div>
              {locked && <Crosshair aria-hidden className="lfc-reticle pointer-events-none absolute left-1/2 top-1/2 size-5 -translate-1/2 text-foreground drop-shadow-md" />}
              <ShotControls shot={shot} toggleLoft={() => handle.current?.toggleLoft()} />
              <p className="lfc-control-hint pointer-events-none absolute bottom-3 left-1/2 z-10 hidden max-w-[calc(100%-1.5rem)] -translate-x-1/2 truncate rounded-full border border-border bg-background/90 px-3 py-1.5 text-xs text-muted-foreground md:block">
                {locked ? "Giữ Shift để chạy · Click trái để đấm · Giữ chuột phải để sút · Esc thoát ngắm" : "WASD để đi · Giữ Shift để chạy · Giữ K để sút · V đổi sút bổng"}
              </p>
              <MoveControls hold={(key, active) => handle.current?.hold(key, active)} jump={() => handle.current?.jump()} punch={() => handle.current?.punch()} chargeKick={(active, cancel) => handle.current?.chargeKick(active, cancel)} />
            </>}
            {status !== "ready" && <div role="status" className="lfc-loading absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-gradient-to-b from-[#35101b] to-background p-8 text-center">
              {status === "loading" && <LoaderCircle aria-hidden className="mb-1 size-9 text-(--lfc-gold) motion-safe:animate-spin" />}
              <h2 className="font-(family-name:--font-lfc-display) text-3xl font-bold tracking-wide">Liverpool FC</h2>
              <p className="max-w-sm text-sm text-muted-foreground">{status === "error" ? "Trình duyệt không dựng được bến cảng 3D." : status === "leaving" ? "Đang về Anfield…" : "Đang chuẩn bị bến cảng 3D…"}</p>
              {status === "error" && <Button onClick={() => { saveGraphics("low"); setStatus("loading"); setAttempt((value) => value + 1); }}>Thử lại ở mức Thấp</Button>}
            </div>}
          </section>
          {customizing && <AvatarCustomizer choice={style} welcome={false} preparingTour={false} onChange={changeStyle} onReset={() => { setStyle(DEFAULT_VISITOR_STYLE); saveVisitorStyle(DEFAULT_VISITOR_STYLE); handle.current?.style(DEFAULT_VISITOR_STYLE); }} onDone={() => customize(false)} onTryKick={() => handle.current?.tryKick()} />}
        </main>
      </div>
      <DialogContent className="lfc-help sm:max-w-md">
        <DialogHeader><DialogTitle>Cách tham quan</DialogTitle><DialogDescription>Đi dạo bến cảng và đá bóng với cùng thao tác như trong sân vận động.</DialogDescription></DialogHeader>
        <dl className="lfc-help-controls grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">{CONTROLS.map(([keys, action]) => <div key={keys} className="contents"><dt className="font-mono text-xs text-muted-foreground">{keys}</dt><dd>{action}</dd></div>)}</dl>
        <p className="text-xs text-muted-foreground">Trên điện thoại: vuốt để nhìn, dùng các nút góc phải để đi, giữ nút trên cùng để chạy tới; giữ rồi thả nút sút để đá bóng.</p>
      </DialogContent>
    </Dialog>
  );
};
