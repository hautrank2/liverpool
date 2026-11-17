import { Footprints, RotateCcw } from "lucide-react";

import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";

import { KitIllustration } from "./kit-illustration";
import type { AvatarCustomizerProps } from "./type";
import {
  BEARDS,
  BODY_TYPES,
  HAIRSTYLES,
  JERSEY_NAME_LIMIT,
  jerseyNumber,
  PREFERRED_FEET,
  VISITOR_KITS,
  visitorKit,
} from "./visitor-style";
import type { VisitorStyle } from "./visitor-style";

type ChoicesProps<T extends string> = {
  label: string;
  labels: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
};

const Choices = <T extends string,>({ label, labels, value, onChange }: ChoicesProps<T>) => (
  <fieldset>
    <legend className="mb-1.5 text-xs font-semibold">{label}</legend>
    <div className="grid grid-cols-2 gap-1.5">
      {(Object.keys(labels) as T[]).map((id) => (
        <Button key={id} type="button" variant={value === id ? "default" : "outline"} size="sm"
          aria-pressed={value === id} onClick={() => onChange(id)}>
          {labels[id]}
        </Button>
      ))}
    </div>
  </fieldset>
);

export const AvatarCustomizer = ({
  choice,
  welcome,
  preparingTour,
  onChange,
  onReset,
  onDone,
  onTryKick,
}: AvatarCustomizerProps) => (
  <aside
    id="lfc-avatar-customizer"
    aria-labelledby="lfc-customizer-title"
    className="lfc-avatar-customizer flex max-h-[57%] shrink-0 flex-col border-t border-border bg-card md:max-h-none md:w-[360px] md:border-l md:border-t-0"
  >
    {welcome ? (
      <div className="lfc-welcome shrink-0 px-4 pt-3 md:px-5 md:pt-5">
        <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-(--lfc-gold)">
          Phòng triển lãm 3D
        </p>
        <h2
          id="lfc-customizer-title"
          className="font-(family-name:--font-lfc-display) text-2xl font-bold uppercase tracking-wide md:mt-1 md:text-3xl"
        >
          Liverpool FC
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Đặt tên, số và chọn mẫu áo cho nhân vật trước khi vào tham quan.
          <span className="hidden md:inline">
            {" "}Bạn có thể đổi lại bất cứ lúc nào bằng nút “Nhân vật”.
          </span>
        </p>
      </div>
    ) : (
      <h2 id="lfc-customizer-title" className="shrink-0 px-4 pt-3 font-(family-name:--font-lfc-display) text-xl font-semibold tracking-wide md:px-5 md:pt-5">
        Tùy chỉnh nhân vật
      </h2>
    )}
    <Tabs
      defaultValue={welcome ? "kit" : "look"}
      className="mt-2 flex min-h-0 flex-1 flex-col px-4 md:px-5"
    >
      <TabsList className="grid w-full shrink-0 grid-cols-3">
        <TabsTrigger value="look" className="px-2 text-xs">Ngoại hình</TabsTrigger>
        <TabsTrigger value="kit" className="px-2 text-xs">Áo đấu</TabsTrigger>
        <TabsTrigger value="foot" className="px-2 text-xs">Chân thuận</TabsTrigger>
      </TabsList>
      <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-3">
        <TabsContent value="look" className="space-y-4 pt-1">
          <Choices label="Giới tính" labels={BODY_TYPES} value={choice.gender} onChange={(id) => onChange("gender", id)} />
          <Choices label="Kiểu tóc" labels={HAIRSTYLES} value={choice.hair} onChange={(id) => onChange("hair", id)} />
          <Choices label="Kiểu râu" labels={BEARDS} value={choice.beard} onChange={(id) => onChange("beard", id)} />
        </TabsContent>
        <TabsContent value="kit" className="space-y-3 pt-1">
          <div className="grid grid-cols-[minmax(0,1fr)_5.25rem] gap-2">
            <div>
              <label htmlFor="lfc-jersey-name" className="mb-1.5 block text-xs font-semibold">Tên in trên áo</label>
              <Input id="lfc-jersey-name" value={choice.name} maxLength={JERSEY_NAME_LIMIT} autoComplete="off"
                placeholder="Ví dụ: HẢI" onChange={(event) => onChange("name", event.target.value)} />
            </div>
            <div>
              <label htmlFor="lfc-jersey-number" className="mb-1.5 block text-xs font-semibold">Số áo</label>
              <Input id="lfc-jersey-number" value={choice.number} inputMode="numeric" autoComplete="off"
                aria-description="Nhập một số từ 1 đến 99"
                onChange={(event) => onChange("number", event.target.value.replace(/\D/g, "").slice(0, 2))}
                onBlur={() => {
                  const number = jerseyNumber(choice.number);
                  if (number !== choice.number) onChange("number", number);
                }} />
            </div>
          </div>
          <fieldset>
            <legend className="mb-1.5 text-xs font-semibold">Mẫu áo theo mùa</legend>
            <div className="grid grid-cols-3 gap-1.5">
              {(Object.keys(VISITOR_KITS) as VisitorStyle["kit"][]).map((id) => (
                <Button key={id} type="button" variant={choice.kit === id ? "secondary" : "outline"}
                  aria-pressed={choice.kit === id} onClick={() => onChange("kit", id)}
                  className="h-auto min-w-0 flex-col gap-1 whitespace-normal px-1 py-2 text-center text-[10px] leading-tight aria-pressed:border-(--lfc-gold)">
                  <KitIllustration id={id} />
                  {VISITOR_KITS[id].name}
                </Button>
              ))}
            </div>
          </fieldset>
          <p className="text-[11px] text-muted-foreground">
            Hình minh họa áo trong gallery.{" "}
            <a href={visitorKit(choice.kit).source} target="_blank" rel="noreferrer" className="underline underline-offset-2">Xem mẫu gốc</a>
          </p>
        </TabsContent>
        <TabsContent value="foot" className="space-y-3 pt-1">
          <Choices label="Chân dùng để sút bóng" labels={PREFERRED_FEET} value={choice.foot} onChange={(id) => onChange("foot", id)} />
          <Button type="button" variant="outline" size="sm" onClick={onTryKick}><Footprints /> Thử sút</Button>
        </TabsContent>
      </div>
    </Tabs>
    <div className="lfc-customizer-actions flex shrink-0 justify-between gap-2 border-t border-border px-4 py-2 md:px-5">
      <Button type="button" variant="ghost" size="sm" onClick={onReset}>
        <RotateCcw />
        Mặc định
      </Button>
      <Button
        type="button"
        size={welcome ? "lg" : "sm"}
        disabled={preparingTour}
        className={welcome ? "h-12 flex-1 bg-[#b31130] px-5 text-base font-bold text-white shadow-lg shadow-black/30 hover:bg-[#cb1437] sm:h-14 sm:text-lg" : undefined}
        onClick={(event) => onDone(event.nativeEvent)}
      >
        {preparingTour ? "Đang chuẩn bị…" : welcome ? "Bắt đầu tham quan" : "Xong"}
      </Button>
    </div>
  </aside>
);
