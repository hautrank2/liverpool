import { X } from "lucide-react";

import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";

import { DATA_AS_OF, EXHIBITS, ZONES } from "./exhibits";
import type { Exhibit, ExhibitListProps } from "./type";

const badge = (exhibit: Exhibit) => {
  if (exhibit.count !== undefined) return `×${exhibit.count}`;
  if (exhibit.kind === "timeline") return exhibit.kicker;
  if (exhibit.kind === "legend") return exhibit.shirt ? `#${exhibit.shirt}` : "HLV";
  if (exhibit.kind === "player") return `#${exhibit.shirt}`;
  return "";
};

export const ExhibitList = ({
  open,
  selectedId,
  listRef,
  onSelect,
  onClose,
}: ExhibitListProps) => (
  <aside
    id="lfc-exhibit-list"
    ref={listRef}
    aria-label="Danh sách hiện vật"
    className={cn(
      "lfc-exhibit-list absolute inset-0 z-30 flex-col bg-card/95 backdrop-blur-md md:static md:z-auto md:flex md:w-72 md:shrink-0 md:border-l md:border-border md:bg-card md:backdrop-blur-none",
      open ? "flex" : "hidden",
    )}
  >
    <div className="lfc-list-header flex shrink-0 items-center gap-2 border-b border-border px-4 py-3">
      <div className="min-w-0 flex-1">
        <h2 className="font-(family-name:--font-lfc-display) text-sm font-semibold uppercase tracking-[0.2em]">
          Lối tham quan
        </h2>
        <p className="text-[11px] text-muted-foreground">
          {EXHIBITS.length} hiện vật · {ZONES.length} khu
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="size-8 md:hidden"
        onClick={onClose}
        aria-label="Đóng danh sách hiện vật"
      >
        <X />
      </Button>
    </div>

    <nav
      aria-label="Các khu trưng bày"
      className="lfc-list-zones min-h-0 flex-1 overflow-y-auto p-2"
    >
      {ZONES.map((zone) => (
        <section
          key={zone.id}
          data-zone-id={zone.id}
          aria-labelledby={`lfc-zone-${zone.id}`}
          className="lfc-zone mb-2"
        >
          <h3
            id={`lfc-zone-${zone.id}`}
            className="px-2 pt-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-(--lfc-gold)"
          >
            {zone.name}
          </h3>
          <p className="px-2 pb-1 text-[11px] text-muted-foreground">{zone.hint}</p>
          <ul className="space-y-0.5">
            {EXHIBITS.filter((exhibit) => exhibit.zone === zone.id).map((exhibit) => {
              const active = exhibit.id === selectedId;
              return (
                <li key={exhibit.id}>
                  <Button
                    variant="ghost"
                    size="sm"
                    data-exhibit-id={exhibit.id}
                    aria-current={active ? "true" : undefined}
                    onClick={() => onSelect(exhibit.id)}
                    className={cn(
                      "lfc-list-item h-auto w-full justify-start gap-2 px-2 py-1.5 text-left font-normal",
                      active && "bg-primary/25 text-foreground hover:bg-primary/30",
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">{exhibit.title}</span>
                    <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
                      {badge(exhibit)}
                    </span>
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </nav>

    <p className="lfc-list-note shrink-0 border-t border-border px-4 py-2 text-[10px] leading-relaxed text-muted-foreground">
      {DATA_AS_OF}. Trang do người hâm mộ dựng, không liên kết chính thức với
      Liverpool FC.
    </p>
  </aside>
);
