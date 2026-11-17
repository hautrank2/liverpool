import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Image from "next/image";

import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";

import { EXHIBITS, zoneName } from "./exhibits";
import { playerSeasonStats, SEASON_STATS } from "./season-stats";
import type { InfoCardProps } from "./type";

const PlayerStats = ({ number }: { number: number }) => {
  const stats = playerSeasonStats(number);
  return (
    <section className="lfc-player-stats mt-3 rounded-lg border border-border/70 bg-background/50 p-3">
      <h3 className="text-xs font-semibold">{SEASON_STATS.competition} {SEASON_STATS.season}</h3>
      {stats ? (
        <dl className="mt-2 grid grid-cols-3 gap-2">
          {["Ra sân", "Bàn thắng", "Kiến tạo"].map((label, i) => (
            <div key={label} className="min-w-0">
              <dt className="text-[11px] text-muted-foreground">{label}</dt>
              <dd className="text-xl font-semibold tabular-nums text-(--lfc-gold)">{stats[i]}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">Chưa có số liệu đã đối chiếu.</p>
      )}
      <p className="mt-2 text-[11px] text-muted-foreground">
        Qua {SEASON_STATS.matches} trận đến {SEASON_STATS.through} · Đối chiếu {SEASON_STATS.verified} ·{" "}
        <a href={SEASON_STATS.source} target="_blank" rel="noreferrer" className="underline underline-offset-2">Thống kê</a>
        {" · "}
        <a href={SEASON_STATS.results} target="_blank" rel="noreferrer" className="underline underline-offset-2">Kết quả Liverpool FC</a>
        {" · "}
        <a href={SEASON_STATS.matchweekReport} target="_blank" rel="noreferrer" className="underline underline-offset-2">Premier League</a>
      </p>
    </section>
  );
};

export const InfoCard = ({
  exhibit,
  index,
  locked,
  onClose,
  onNext,
  onPrevious,
}: InfoCardProps) => (
  <article
    data-exhibit-id={exhibit.id}
    aria-labelledby="lfc-info-title"
    className="lfc-info-card absolute inset-x-2 bottom-2 z-20 flex max-h-[min(48dvh,440px)] flex-col overflow-hidden rounded-xl border border-border bg-card/90 shadow-2xl backdrop-blur-md md:inset-x-auto md:bottom-4 md:left-4 md:max-h-[calc(100%-2rem)] md:w-[380px]"
  >
    <header className="lfc-info-header flex shrink-0 items-start gap-3 border-b border-border/70 px-4 pb-3 pt-4">
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-(--lfc-gold)">
          {zoneName(exhibit)} · {exhibit.kicker}
        </p>
        <h2
          id="lfc-info-title"
          aria-live="polite"
          className="mt-1 font-(family-name:--font-lfc-display) text-2xl font-semibold uppercase leading-tight tracking-wide"
        >
          {exhibit.title}
        </h2>
        {exhibit.years && (
          <p className="mt-1 text-xs text-muted-foreground">{exhibit.years}</p>
        )}
      </div>
      {exhibit.count !== undefined && (
        <p
          className="lfc-info-count shrink-0 font-(family-name:--font-lfc-display) text-4xl font-bold leading-none text-(--lfc-gold)"
          aria-label={`${exhibit.count} lần`}
        >
          ×{exhibit.count}
        </p>
      )}
      <Button
        variant="ghost"
        size="icon"
        className="-mr-2 -mt-2 size-8 shrink-0"
        onClick={onClose}
        aria-label="Đóng thông tin hiện vật"
        aria-keyshortcuts="Escape"
      >
        <X />
      </Button>
    </header>

    <div
      role="region"
      aria-label="Nội dung hiện vật"
      tabIndex={0}
      className="lfc-info-body min-h-0 flex-1 overflow-y-auto px-4 py-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
    >
      <p className="text-sm leading-relaxed">{exhibit.summary}</p>
      {exhibit.playerNumber !== undefined && <PlayerStats number={exhibit.playerNumber} />}
      {exhibit.photo && (
        <figure className={cn(
          "lfc-info-photo mt-3 flex gap-3 rounded-lg border border-border/70 bg-background/40 p-2",
          exhibit.kind === "player" && "flex-col",
        )}>
          <Image
            src={exhibit.photo.src}
            unoptimized={exhibit.photo.src.startsWith("https://")}
            alt={exhibit.photo.caption}
            width={exhibit.kind === "player" ? 540 : 72}
            height={exhibit.kind === "player" ? 360 : 72}
            className={cn(
              "shrink-0 rounded-md object-cover",
              exhibit.kind === "player" ? "aspect-[3/2] w-full" : "size-18",
            )}
            style={{
              objectPosition: `${exhibit.photo.focus.x * 100}% ${exhibit.photo.focus.y * 100}%`,
            }}
          />
          <figcaption className="min-w-0 text-[11px] leading-relaxed text-muted-foreground">
            {exhibit.kind !== "player" && (
              <span className="block text-foreground/85">{exhibit.photo.caption}</span>
            )}
            Ảnh: {exhibit.photo.author} ·{" "}
            {exhibit.photo.license && (
              <>
                <a
                  href={exhibit.photo.license.url}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2 hover:text-foreground"
                >
                  {exhibit.photo.license.name}
                </a>{" "}
                ·{" "}
              </>
            )}
            <a
              href={exhibit.photo.source}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2 hover:text-foreground"
            >
              {exhibit.photo.sourceLabel}
            </a>
            {exhibit.photo.license && ", đã cắt khung"}
          </figcaption>
        </figure>
      )}
      <ul className="lfc-info-facts mt-3 space-y-2">
        {exhibit.facts.map((fact) => (
          <li
            key={fact}
            className="flex gap-2 text-[13px] leading-relaxed text-foreground/85"
          >
            <span
              aria-hidden
              className="mt-2 size-1.5 shrink-0 rounded-full bg-primary"
            />
            {fact}
          </li>
        ))}
      </ul>
      {exhibit.source && (
        <p className="lfc-info-source mt-3 text-[11px] text-muted-foreground">
          <a
            href={exhibit.source}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2 hover:text-foreground"
          >
            Nguồn tư liệu
          </a>
        </p>
      )}
    </div>

    <footer className="lfc-info-nav flex shrink-0 items-center justify-between gap-2 border-t border-border/70 px-3 py-2">
      <Button variant="outline" size="sm" onClick={onPrevious}>
        <ChevronLeft />
        Trước
      </Button>
      <span className="text-[11px] tabular-nums text-muted-foreground">
        {locked ? "Esc để hiện con trỏ" : `${index + 1} / ${EXHIBITS.length}`}
      </span>
      <Button size="sm" onClick={onNext}>
        Tiếp
        <ChevronRight />
      </Button>
    </footer>
  </article>
);
