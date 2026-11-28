"use client";

import {
  ArrowLeft,
  ChevronDown,
  ChevronsUp,
  ChevronUp,
  Crosshair,
  DoorOpen,
  FastForward,
  Footprints,
  HelpCircle,
  List,
  LoaderCircle,
  LocateFixed,
  RotateCcw,
  RotateCw,
  Shirt,
  Zap,
} from "lucide-react";
import Link from "next/link";
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";

import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/components/ui/dialog";
import { cn } from "~/lib/utils";
import "~/styles/liverpool.css";

import { AvatarCustomizer } from "./avatar-customizer";
import { ChatPanel } from "./chat-panel";
import { ExhibitList } from "./exhibit-list";
import { FIXTURES_SOURCE } from "./fixtures";
import { GRAPHICS_OPTIONS } from "./graphics";
import type { GraphicsQuality } from "./graphics";
import { useLfcGallery } from "./hook";
import { InfoCard } from "./info-card";
import { isBelowGallery } from "./layout";
import type { MoveKey, RoomId } from "./type";

const STADIUM_DESTINATIONS = [
  ["vip", "VIP Anfield"],
  ["pitch", "Sân mini"],
  ["anfield", "Sân Anfield"],
  ["lower", "Tầng dưới"],
] as const;

const ROOM_NAMES: Partial<Record<RoomId, string>> = {
  pitch: "Sân bóng mini",
  anfield: "Sân Anfield",
  anfieldTunnel: "Đường ra sân Anfield",
  vip: "Phòng VIP Anfield",
  stairs: "Cầu thang",
  lower: "Hành lang tầng dưới",
  pitchTunnel: "Đường ra sân mini",
  pitchLanding: "Cửa sân mini",
  dining: "Phòng ăn",
  gym: "Phòng gym",
  recovery: "Phòng hồi phục",
};

// Run sits above a 3 × 2 pad: jump, forward, punch; turn, back, turn below.
const MOVE_BUTTONS: {
  key: MoveKey;
  label: string;
  icon: typeof ChevronUp;
  place: string;
}[] = [
  { key: "forward", label: "Đi tới", icon: ChevronUp, place: "col-start-2 row-start-2" },
  { key: "turnLeft", label: "Xoay trái", icon: RotateCcw, place: "col-start-1 row-start-3" },
  { key: "back", label: "Lùi lại", icon: ChevronDown, place: "col-start-2 row-start-3" },
  { key: "turnRight", label: "Xoay phải", icon: RotateCw, place: "col-start-3 row-start-3" },
];

const CONTROLS = [
  ["Click vào khung 3D", "Bật chế độ ngắm trên máy tính"],
  ["Di chuột khi ngắm", "Xoay góc nhìn"],
  ["Click trái khi ngắm", "Đấm theo tâm ngắm và mở thông tin nếu có"],
  ["Giữ chuột phải / K", "Nạp lực, thả để sút theo hướng đang nhìn"],
  ["V", "Đổi sút sệt / sút bổng"],
  ["B / L", "Mở đóng cửa WC / khóa từ bên trong"],
  ["Kéo / vuốt", "Xoay góc nhìn khi con trỏ tự do hoặc trên điện thoại"],
  ["Chạm hiện vật", "Đấm về phía đã chạm và mở thông tin nếu có"],
  ["W A S D / ↑ ↓", "Đi theo hướng camera"],
  ["Q / E hoặc ← / →", "Xoay camera bằng phím"],
  ["Giữ Shift + W A S D", "Chạy theo hướng đang đi"],
  ["Space + W A S D", "Nhảy từ sân lên khán đài hoặc qua các hàng ghế"],
  ["F hoặc Enter", "Xem hiện vật, ngồi ghế hoặc sử dụng bồn cầu, đứng dậy"],
  ["R", "Nhảy lên bàn hoặc ghế ở gần"],
  ["Cuộn chuột", "Đưa camera lại gần hoặc ra xa"],
  ["Esc", "Thoát chế độ ngắm hoặc đóng thông tin"],
] as const;

export const LfcGallery = ({ fromHarbour }: { fromHarbour: boolean }) => {
  const {
    social,
    sendChat,
    greet,
    graphics,
    graphicsLevel,
    changeGraphics,
    retryScene,
    leaving,
    walkToHarbour,
    rootRef,
    containerRef,
    listRef,
    ready,
    error,
    selected,
    selectedId,
    selectedIndex,
    nearby,
    locked,
    room,
    furniture,
    restroom,
    shot,
    goalScored,
    welcome,
    listOpen,
    help,
    setHelp,
    setListOpen,
    customizing,
    previewing,
    avatarStatus,
    customize,
    style,
    changeStyle,
    resetStyle,
    tryKick,
    explore,
    lock,
    jump,
    interactFurniture,
    punch,
    chargeKick,
    toggleLoft,
    interactRestroom,
    select,
    next,
    previous,
    close,
    resetView,
    walkToStadium,
    hold,
  } = useLfcGallery(fromHarbour);

  const onPitch = room === "pitch" || room === "anfield";
  const inVip = room === "vip";
  const downstairs = isBelowGallery(room);
  const stageName = ROOM_NAMES[room] ?? "Phòng triển lãm 3D";

  // Touch buttons keep moving while pressed and stop when the finger lifts or slides off.
  const holdHandlers = (key: MoveKey) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      hold(key, true);
    },
    onPointerUp: () => hold(key, false),
    onPointerLeave: () => hold(key, false),
    onPointerCancel: () => hold(key, false),
    onContextMenu: (event: ReactMouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
    },
  });

  return (
    <Dialog open={help} onOpenChange={setHelp}>
      <div
        ref={rootRef}
        lang="vi"
        className="lfc-gallery flex h-dvh w-full flex-col overflow-hidden bg-background font-(family-name:--font-lfc-body) text-foreground selection:bg-primary/40"
      >
        <header className="lfc-header flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border px-3 sm:px-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/?scene=harbour"
              aria-label="Về bến cảng"
              className="rounded-full border border-border p-1.5 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <ArrowLeft className="size-3.5" />
            </Link>
            <h1 className="truncate font-(family-name:--font-lfc-display) text-sm font-semibold uppercase tracking-[0.2em] sm:text-base">
              Liverpool
              <span className="hidden px-1.5 text-(--lfc-gold) sm:inline">·</span>
              <span className="hidden font-normal text-muted-foreground sm:inline">
                Phòng triển lãm
              </span>
            </h1>
          </div>
          <div className="lfc-header-actions flex items-center gap-1.5">
            <label className="flex items-center gap-1.5 text-xs">
              <span className="hidden lg:inline">Đồ họa</span>
              <select
                aria-label="Chất lượng đồ họa"
                value={graphics}
                onChange={(event) => changeGraphics(event.target.value as GraphicsQuality)}
                className="h-8 max-w-28 rounded-md border border-border bg-background px-1 text-foreground sm:max-w-none"
              >
                {Object.entries(GRAPHICS_OPTIONS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {value === "auto" && graphicsLevel ? `${label} · ${GRAPHICS_OPTIONS[graphicsLevel]}` : label}
                  </option>
                ))}
              </select>
            </label>
            <Button
              variant={customizing ? "default" : "outline"}
              size="sm"
              disabled={!ready || welcome}
              onClick={() => customize(!customizing)}
              aria-label="Tùy chỉnh nhân vật"
              aria-expanded={customizing}
              aria-controls="lfc-avatar-customizer"
              title="Tùy chỉnh nhân vật"
            >
              <Shirt />
              <span className="hidden sm:inline">Nhân vật</span>
            </Button>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" aria-label="Hướng dẫn điều khiển">
                <HelpCircle />
                <span className="hidden sm:inline">Hướng dẫn</span>
              </Button>
            </DialogTrigger>
            <Button
              variant="outline"
              size="sm"
              className={cn("md:hidden", previewing && "hidden")}
              onClick={() => setListOpen(!listOpen)}
              aria-expanded={listOpen}
              aria-controls="lfc-exhibit-list"
            >
              <List />
              Hiện vật
            </Button>
          </div>
        </header>

        <main className={cn("lfc-main relative flex min-h-0 flex-1 overflow-hidden", previewing && "flex-col md:flex-row")}>
          <section
            className="lfc-stage relative min-w-0 flex-1 overflow-hidden"
            aria-label={stageName}
          >
            <div
              ref={containerRef}
              tabIndex={0}
              role="application"
              aria-roledescription={stageName}
              aria-label={previewing
                ? "Xem trước nhân vật 3D. Kéo để xoay mẫu."
                : `${stageName}. Click vào khung để ngắm, click trái để đấm, click phải hoặc K để đá bóng, Esc để hiện con trỏ. W A S D để đi, giữ Shift để chạy, Space để nhảy, F hoặc Enter để xem hiện vật.`}
              className="lfc-viewport absolute inset-0 touch-none outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            />

            {previewing && (
              <p className="pointer-events-none absolute left-3 top-3 rounded-full border border-border bg-background/70 px-3 py-1.5 text-xs text-muted-foreground">
                Xem trước 3D · Kéo để xoay
              </p>
            )}

            {ready && !previewing && <ChatPanel social={social} send={sendChat} greet={greet} />}
            {previewing && avatarStatus && (
              <p role="status" className="pointer-events-none absolute inset-x-3 bottom-3 mx-auto w-fit rounded-lg border border-border bg-background/85 px-3 py-2 text-xs">
                {avatarStatus === "loading" ? "Đang tải mẫu nhân vật…" : "Chưa tải được mẫu 3D. Chọn lại mẫu để thử lại."}
              </p>
            )}

            {ready && nearby && !onPitch && !selected && !previewing && (
              <p
                className={cn(
                  "lfc-nearby-hint pointer-events-none absolute left-1/2 z-10 max-w-[calc(100%-6rem)] -translate-x-1/2 truncate rounded-full border border-border bg-background/90 px-3 py-1.5 text-xs",
                  locked ? "top-3" : "top-12",
                )}
              >
                <span className="text-muted-foreground">Trước mặt: </span>
                <strong>{nearby.title}</strong>
                <span className="hidden text-muted-foreground sm:inline">
                  {locked ? " · Click hoặc F để xem" : " · F để xem"}
                </span>
              </p>
            )}

            {ready && !previewing && (
              <div className="lfc-view-actions absolute right-2 top-2 z-10 flex max-w-[calc(100%-1rem)] flex-wrap justify-end gap-1.5">
                {!locked && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="lfc-lock-view hidden bg-background dark:bg-background dark:hover:bg-card md:inline-flex"
                    onClick={lock}
                    aria-label="Bật chế độ ngắm"
                    title="Bật chế độ ngắm"
                  >
                    <Crosshair />
                    <span className="hidden lg:inline">Ngắm</span>
                  </Button>
                )}
                {!locked && STADIUM_DESTINATIONS.map(([destination, label]) => {
                  if (destination === "lower" && room === "anfield") return null;
                  const inside = destination === "lower" ? downstairs
                    : room === destination || (destination === "anfield" && room === "anfieldTunnel");
                  const returnLabel = destination === "anfield" ? "Tầng dưới" : "Hành lang";
                  return (
                    <Button
                      key={destination}
                      variant="outline"
                      size="sm"
                      className="bg-background dark:bg-background dark:hover:bg-card"
                      onClick={() => walkToStadium(destination)}
                      aria-label={inside ? `Về ${returnLabel.toLowerCase()}` : `Đi đến ${label}`}
                    >
                      <DoorOpen />
                      {inside ? returnLabel : label}
                    </Button>
                  );
                })}
                {!locked && (
                  <Button variant="outline" size="sm" onClick={walkToHarbour} className="bg-background dark:bg-background dark:hover:bg-card">
                    <DoorOpen /> Bến cảng
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="lfc-reset-view bg-background dark:bg-background dark:hover:bg-card"
                  onClick={resetView}
                  aria-label="Về lối vào"
                  title="Về lối vào"
                >
                  <LocateFixed />
                  <span className="hidden lg:inline">Lối vào</span>
                </Button>
              </div>
            )}

            {locked && !previewing && (
              <Crosshair aria-hidden className="lfc-reticle pointer-events-none absolute left-1/2 top-1/2 size-5 -translate-1/2 text-foreground drop-shadow-md" />
            )}

            {inVip && !locked && !previewing && (
              <a
                href={FIXTURES_SOURCE}
                target="_blank"
                rel="noreferrer"
                className="absolute bottom-24 left-3 z-10 rounded-full border border-border bg-background dark:bg-background dark:hover:bg-card px-3 py-1.5 text-xs underline underline-offset-2"
              >
                Lịch đấu Liverpool FC
              </a>
            )}

            {downstairs && !previewing && (
              <p className="pointer-events-none absolute bottom-14 left-3 z-10 rounded-full border border-border bg-background/85 px-3 py-1.5 text-xs">
                {stageName}
              </p>
            )}

            {(inVip || (room === "anfield" && furniture)) && !previewing && !selected && (
              <div className="absolute bottom-12 left-3 z-10 max-w-[calc(100%-10rem)] rounded-lg border border-border bg-background/85 px-2.5 py-2 text-xs">
                {furniture ? (
                  <>
                    <p className="pb-1.5 text-muted-foreground">{furniture.label}</p>
                    {locked ? (
                      <p>{furniture.seated ? "F · Đứng dậy" : `F · Ngồi${furniture.canJump ? "  ·  R · Nhảy lên" : ""}`}</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        <Button size="sm" variant="outline" disabled={!furniture.seated && !furniture.canSit} onClick={() => interactFurniture("sit")}>
                          {furniture.seated ? "Đứng dậy" : "Ngồi"}
                        </Button>
                        {!furniture.seated && inVip && furniture.canJump && (
                          <Button size="sm" variant="outline" disabled={!furniture.canJump} onClick={() => interactFurniture("jump")}>
                            Nhảy lên
                          </Button>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-muted-foreground">Đến gần bàn, ghế hoặc bồn cầu để tương tác.</p>
                )}
              </div>
            )}

            {ready && restroom && !previewing && !selected && (
              <div className="lfc-restroom-controls absolute left-3 top-14 z-10 max-w-[calc(100%-1.5rem)] rounded-lg border border-border bg-background/90 p-3 text-xs">
                <p role="status" className="mb-2 font-medium">
                  WC riêng · {restroom.locked ? "Đã khóa" : restroom.moving ? "Cửa đang di chuyển" : restroom.open ? "Cửa mở" : "Cửa đóng"}
                </p>
                {locked ? (
                  <p className="text-muted-foreground">B · Mở / đóng{restroom.inside ? " · L · Khóa / mở khóa" : ""}</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" disabled={restroom.locked} onClick={() => interactRestroom("door")}>
                      {restroom.open ? "Đóng cửa" : "Mở cửa"}
                    </Button>
                    {restroom.inside && (
                      <Button size="sm" variant="outline" disabled={!restroom.canLock} onClick={() => interactRestroom("lock")}>
                        {restroom.locked ? "Mở khóa" : "Khóa cửa"}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}

            {ready && !previewing && !selected && (onPitch || shot.charging) && (
              <div className="lfc-shot-controls absolute bottom-14 left-3 z-10 w-[calc(100%-11rem)] max-w-52 rounded-xl border border-border bg-background/90 p-3 text-xs md:left-1/2 md:w-52 md:-translate-x-1/2">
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
            )}

            {onPitch && !previewing && (
              <div role="status" className="pointer-events-none absolute left-1/2 top-14 z-10 -translate-x-1/2">
                {goalScored && (
                  <p className="rounded-full border border-amber-300 bg-background/90 px-5 py-2 text-center font-(family-name:--font-lfc-display) text-2xl font-bold tracking-wider text-amber-300 shadow-lg">
                    VÀO!
                  </p>
                )}
              </div>
            )}

            {selected && !previewing && (
              <InfoCard
                exhibit={selected}
                index={selectedIndex}
                locked={locked}
                onClose={close}
                onNext={next}
                onPrevious={previous}
              />
            )}

            {ready && !error && !selected && !previewing && (
              <p
                aria-live="polite"
                className="lfc-control-hint pointer-events-none absolute bottom-3 left-1/2 z-10 hidden max-w-[calc(100%-1.5rem)] -translate-x-1/2 truncate rounded-full border border-border bg-background/90 px-3 py-1.5 text-xs text-muted-foreground md:block"
              >
                {locked
                  ? "Giữ Shift để chạy · Click trái để đấm · Giữ chuột phải để sút · Esc thoát ngắm"
                  : onPitch
                    ? "WASD để đi · Giữ Shift để chạy · Giữ K để sút · V đổi sút bổng"
                    : "WASD để đi · Giữ Shift để chạy · Click vào khung 3D để ngắm"}
              </p>
            )}

            {ready && !selected && !previewing && (
              <div
                role="group"
                aria-label="Di chuyển"
                className="lfc-move-controls absolute bottom-3 right-3 z-10 grid grid-cols-3 gap-1.5 md:hidden"
              >
                <Button
                  variant="outline"
                  size="sm"
                  className="lfc-run-button col-span-3 row-start-1 touch-none select-none bg-background dark:bg-background dark:hover:bg-card"
                  {...holdHandlers("sprint")}
                >
                  <FastForward className="-rotate-90" />
                  Giữ để chạy
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="col-start-1 row-start-2 size-11 touch-none select-none bg-background dark:bg-background dark:hover:bg-card"
                  aria-label="Nhảy"
                  onClick={jump}
                >
                  <ChevronsUp />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="col-start-3 row-start-2 size-11 touch-none select-none bg-background dark:bg-background dark:hover:bg-card"
                  aria-label="Đấm"
                  onClick={punch}
                >
                  <Zap />
                </Button>
                {MOVE_BUTTONS.map(({ key, label, icon: Icon, place }) => (
                  <Button
                    key={key}
                    variant="outline"
                    size="icon"
                    className={cn(
                      "size-11 touch-none select-none bg-background dark:bg-background dark:hover:bg-card",
                      place,
                    )}
                    aria-label={label}
                    {...holdHandlers(key)}
                  >
                    <Icon />
                  </Button>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  className="col-span-3 row-start-4 touch-none select-none bg-background dark:bg-background dark:hover:bg-card"
                  aria-label="Đá bóng"
                  onPointerDown={(event) => {
                    event.preventDefault();
                    event.currentTarget.setPointerCapture(event.pointerId);
                    chargeKick(true);
                  }}
                  onPointerUp={() => chargeKick(false)}
                  onPointerCancel={() => chargeKick(false, true)}
                  onLostPointerCapture={() => chargeKick(false, true)}
                  onContextMenu={(event) => event.preventDefault()}
                  onKeyDown={(event) => {
                    if ((event.key === " " || event.key === "Enter") && !event.repeat) {
                      event.preventDefault();
                      chargeKick(true);
                    }
                  }}
                  onKeyUp={(event) => {
                    if (event.key === " " || event.key === "Enter") { event.preventDefault(); chargeKick(false); }
                  }}
                >
                  <Footprints /> Giữ để sút
                </Button>
              </div>
            )}

            {leaving && (
              <div role="status" className="absolute inset-0 z-40 grid place-items-center bg-background text-lg">
                Đang ra bến cảng…
              </div>
            )}

            {((!ready && !previewing) || error) && (
              <div
                role="status"
                className="lfc-loading absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-gradient-to-b from-[#35101b] to-background p-8 text-center"
              >
                {!error && (
                  <>
                    <LoaderCircle aria-hidden className="mb-1 size-9 text-(--lfc-gold) motion-safe:animate-spin" />
                    <h2 className="font-(family-name:--font-lfc-display) text-3xl font-bold tracking-wide sm:text-4xl">Liverpool FC</h2>
                  </>
                )}
                <p className="max-w-sm text-sm text-muted-foreground">
                  {error ?? (avatarStatus === "loading" ? "Đang tải mô hình nhân vật 3D…" : "Đang chuẩn bị phòng triển lãm 3D…")}
                </p>
                {error && <Button onClick={retryScene}>Thử lại ở mức Thấp</Button>}
                {error && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="md:hidden"
                    onClick={() => setListOpen(true)}
                  >
                    <List />
                    Mở danh sách hiện vật
                  </Button>
                )}
              </div>
            )}
          </section>

          {previewing ? (
            <AvatarCustomizer
              choice={style}
              welcome={!customizing}
              preparingTour={!ready && !customizing}
              onChange={changeStyle}
              onReset={resetStyle}
              onDone={customizing ? () => customize(false) : explore}
              onTryKick={tryKick}
            />
          ) : (
            <ExhibitList
              open={listOpen}
              selectedId={selectedId}
              listRef={listRef}
              onSelect={select}
              onClose={() => setListOpen(false)}
            />
          )}
        </main>
      </div>

      <DialogContent className="lfc-help sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cách tham quan</DialogTitle>
          <DialogDescription>
            Tự đi dạo hoặc chọn một hiện vật trong danh sách để nhân vật dẫn đường.
          </DialogDescription>
        </DialogHeader>
        <dl className="lfc-help-controls grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          {CONTROLS.map(([keys, action]) => (
            <div key={keys} className="contents">
              <dt className="font-mono text-xs text-muted-foreground">{keys}</dt>
              <dd>{action}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-muted-foreground">
          Trên điện thoại: vuốt để nhìn, dùng các nút góc phải để đi, giữ nút
          trên cùng để chạy tới, hoặc mở “Hiện vật” để chọn nhanh.
        </p>
      </DialogContent>
    </Dialog>
  );
};
