"use client";

import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, DoorOpen } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Button } from "~/components/ui/button";
import type { HarbourMove, mountHarbour } from "./scene";

const GALLERY_URL = "/liverpool?scene=gallery&entry=harbour";
const CONTROLS = [
  ["turnLeft", "Xoay trái", ArrowLeft],
  ["forward", "Đi tới", ArrowUp],
  ["back", "Lùi lại", ArrowDown],
  ["turnRight", "Xoay phải", ArrowRight],
] as const;

export const Harbour = () => {
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const handle = useRef<ReturnType<typeof mountHarbour> | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "leaving" | "error">("loading");
  const leave = () => {
    setStatus("leaving");
    router.push(GALLERY_URL);
  };

  useEffect(() => {
    const stage = ref.current;
    if (!stage) return;
    let disposed = false;
    void import("./scene").then(({ mountHarbour }) => {
      if (disposed) return;
      handle.current = mountHarbour(stage, () => {
        setStatus("leaving");
        router.push(GALLERY_URL);
      });
      setStatus("ready");
    }).catch(() => { if (!disposed) setStatus("error"); });
    return () => {
      disposed = true;
      handle.current?.dispose();
      handle.current = null;
    };
  }, [router]);

  const hold = (move: HarbourMove, active: boolean) => handle.current?.hold(move, active);
  return (
    <main lang="vi" className="relative h-dvh overflow-hidden bg-[#101b27] font-(family-name:--font-lfc-body) text-white">
      <div ref={ref} className="absolute inset-0" aria-label="Thành phố cảng 3D" />
      <header className="absolute inset-x-0 top-0 flex items-start justify-between gap-4 bg-linear-to-b from-[#101b27]/95 to-transparent p-4 pb-12 sm:p-6 sm:pb-16">
        <div>
          <h1 className="font-(family-name:--font-lfc-display) text-2xl font-semibold sm:text-4xl">Bến cảng Liverpool</h1>
          <p className="mt-1 text-sm text-slate-200">Dạo dọc bờ sông Mersey</p>
        </div>
        <Button onClick={leave} disabled={status === "leaving"}><DoorOpen /> Về Anfield</Button>
      </header>
      {status !== "ready" && (
        <p role="status" className="absolute left-1/2 top-1/2 w-max max-w-[90%] -translate-x-1/2 rounded-md bg-[#101b27] px-4 py-3 text-center">
          {status === "error" ? "Trình duyệt không dựng được bến cảng 3D." : status === "leaving" ? "Đang về Anfield…" : "Đang tải bến cảng…"}
        </p>
      )}
      {status === "ready" && (
        <>
          <p className="absolute bottom-5 left-5 hidden rounded-md bg-[#101b27]/90 px-3 py-2 text-sm md:block">WASD để đi · Kéo để nhìn quanh</p>
          <div className="absolute bottom-5 right-4 flex gap-1.5 md:hidden">
            {CONTROLS.map(([move, label, Icon]) => (
              <Button
                key={move}
                size="icon"
                aria-label={label}
                className="size-11 touch-none bg-[#101b27]/90"
                onPointerDown={(event) => {
                  event.preventDefault();
                  event.currentTarget.setPointerCapture(event.pointerId);
                  hold(move, true);
                }}
                onLostPointerCapture={() => hold(move, false)}
              >
                <Icon />
              </Button>
            ))}
          </div>
        </>
      )}
    </main>
  );
};
