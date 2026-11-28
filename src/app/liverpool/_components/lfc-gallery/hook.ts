import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { EMPTY_SOCIAL } from "./social-types";

import { EXHIBITS, exhibitById } from "./exhibits";
import { DEFAULT_GRAPHICS, readGraphics, saveGraphics } from "./graphics";
import type { GraphicsPreset, GraphicsQuality } from "./graphics";
import type {
  FurniturePrompt,
  GalleryFonts,
  GalleryHandle,
  LfcGalleryState,
  MoveKey,
  RoomId,
  RestroomPrompt,
  ShotState,
  StadiumDestination,
} from "./type";
import { DEFAULT_VISITOR_STYLE, loadVisitorStyle, saveVisitorStyle } from "./visitor-style";
import type { VisitorStyle } from "./visitor-style";

const FONT_SAMPLE = "Liverpool Tưởng niệm Đêm Istanbul ×0123456789";
const FONT_TIMEOUT = 2500;

const readFonts = (root: HTMLElement): GalleryFonts => {
  const style = getComputedStyle(root);
  const read = (name: string) => style.getPropertyValue(name).trim() || "sans-serif";
  return { display: read("--font-lfc-display"), body: read("--font-lfc-body") };
};

// Canvas plaques are painted once, so the webfonts must be ready first.
const loadFonts = async ({ display, body }: GalleryFonts) => {
  const requests = [
    `700 64px ${display}`,
    `600 32px ${display}`,
    `500 32px ${body}`,
    `700 32px ${body}`,
  ].map((font) => document.fonts.load(font, FONT_SAMPLE));
  const timeout = new Promise((resolve) => setTimeout(resolve, FONT_TIMEOUT));
  await Promise.race([Promise.all(requests), timeout]).catch(() => undefined);
};

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const useLfcGallery = (fromHarbour: boolean) => {
  const [social, setSocial] = useState(EMPTY_SOCIAL);
  const router = useRouter();
  const [graphics, setGraphics] = useState<GraphicsQuality>(DEFAULT_GRAPHICS);
  const [graphicsLevel, setGraphicsLevel] = useState<GraphicsPreset | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [sceneAttempt, setSceneAttempt] = useState(0);
  const [previewReady, setPreviewReady] = useState(false);
  const graphicsRef = useRef<GraphicsQuality | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLElement>(null);
  const handleRef = useRef<GalleryHandle | null>(null);
  // Whether the scene is showing the avatar preview instead of the gallery.
  const previewRef = useRef(false);
  const [state, setState] = useState<LfcGalleryState>({
    ready: false,
    error: null,
    selectedId: null,
    nearbyId: null,
    locked: false,
    room: fromHarbour ? "corridor" : "gallery",
  });
  const [goalScored, setGoalScored] = useState(false);
  const [furniture, setFurniture] = useState<FurniturePrompt | null>(null);
  const [restroom, setRestroom] = useState<RestroomPrompt | null>(null);
  const [shot, setShot] = useState<ShotState>({ charging: false, power: 0, lofted: false });
  const [welcome, setWelcome] = useState(!fromHarbour);
  const [listOpen, setListOpen] = useState(false);
  const [help, setHelp] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [style, setStyle] = useState(DEFAULT_VISITOR_STYLE);
  const [avatarStatus, setAvatarStatus] = useState<"loading" | "error" | null>(null);

  const syncPreview = (active: boolean) => {
    if (previewRef.current === active) return;
    previewRef.current = active;
    handleRef.current?.customize(active);
  };

  const customize = (active: boolean) => {
    setCustomizing(active);
    if (active) setListOpen(false);
  };

  const changeStyle = <K extends keyof VisitorStyle>(key: K, value: VisitorStyle[K]) => {
    const next = { ...style, [key]: value };
    setStyle(next);
    saveVisitorStyle(next);
    const frame = key === "name" || key === "number" ? "back" : key === "foot" ? "full" :
      key === "hair" || key === "beard" ? "face" : "kit";
    handleRef.current?.style(next, frame);
  };

  const resetStyle = () => {
    setStyle(DEFAULT_VISITOR_STYLE);
    saveVisitorStyle(DEFAULT_VISITOR_STYLE);
    handleRef.current?.style(DEFAULT_VISITOR_STYLE, "kit");
  };

  const showDetails = (id: string) => {
    setState((current) => ({ ...current, selectedId: id }));
    setWelcome(false);
    setListOpen(false);
  };

  const select = (id: string) => {
    showDetails(id);
    if (state.ready) handleRef.current?.focus(id);
  };

  const step = (offset: number) => {
    const index = EXHIBITS.findIndex(({ id }) => id === state.selectedId);
    const next = (index + offset + EXHIBITS.length) % EXHIBITS.length;
    select(EXHIBITS[index < 0 ? 0 : next].id);
  };

  const close = () => {
    setState((current) => ({ ...current, selectedId: null }));
    handleRef.current?.dismiss();
    containerRef.current?.focus({ preventScroll: true });
  };

  const lock = () => handleRef.current?.lock();

  const explore = (event: MouseEvent) => {
    if (!state.ready) return;
    setWelcome(false);
    // Leave the preview within this click: pointer lock needs the user's gesture.
    syncPreview(false);
    const pointerType = "pointerType" in event ? event.pointerType : "";
    if (pointerType === "mouse" || (!pointerType && window.matchMedia("(any-pointer: fine)").matches)) {
      lock();
    } else {
      containerRef.current?.focus({ preventScroll: true });
    }
  };

  const resetView = () => {
    close();
    handleRef.current?.reset();
  };

  const walkToStadium = (destination: StadiumDestination) => {
    setWelcome(false);
    setListOpen(false);
    close();
    handleRef.current?.walkToStadium(destination);
  };

  const hold = (key: MoveKey, active: boolean) => {
    setWelcome(false);
    handleRef.current?.hold(key, active);
  };

  const changeGraphics = (choice: GraphicsQuality) => {
    graphicsRef.current = choice;
    setGraphics(choice);
    saveGraphics(choice);
    handleRef.current?.setGraphics(choice);
  };

  const onHarbourExit = useEffectEvent(() => {
    setLeaving(true);
    router.push("/?scene=harbour");
  });

  const onInitialPreview = useEffectEvent(() => syncPreview(customizing || (welcome && !state.selectedId)));

  const onInspect = useEffectEvent(showDetails);

  const onNearby = useEffectEvent((id: string | null) => {
    setState((current) => ({ ...current, nearbyId: id }));
  });

  const onLockChange = useEffectEvent((locked: boolean) => {
    if (locked) setWelcome(false);
    setState((current) => ({ ...current, locked }));
  });

  const onRoomChange = useEffectEvent((room: RoomId) => {
    setState((current) => ({ ...current, room }));
  });

  // Walking away from an exhibit puts its card away.
  const onUnfocus = useEffectEvent(() => {
    setState((current) => ({ ...current, selectedId: null }));
  });

  // A list pick made while the room was still loading flies there once ready.
  const onReady = useEffectEvent(() => {
    if (state.selectedId) handleRef.current?.focus(state.selectedId);
    setState((current) => ({ ...current, ready: true }));
  });

  useEffect(() => {
    const root = rootRef.current;
    const container = containerRef.current;
    if (!root || !container) return;

    let cancelled = false;
    let failed = false;
    let handle: GalleryHandle | null = null;

    const mount = async () => {
      try {
        const fonts = readFonts(root);
        const fontsReady = loadFonts(fonts);
        const { createGalleryScene } = await import("./scene");
        if (cancelled) return;
        const initialStyle = loadVisitorStyle();
        const initialGraphics = graphicsRef.current ?? readGraphics();
        setGraphics(initialGraphics);
        setStyle(initialStyle);
        handle = createGalleryScene({
          onSocialChange: setSocial,
          container,
          fonts,
          fontsReady,
          initialStyle,
          fromHarbour,
          graphics: initialGraphics,
          onGraphicsLevel: setGraphicsLevel,
          onHarbourExit: () => onHarbourExit(),
          onRenderError: () => {
            failed = true;
            if (cancelled) return;
            setPreviewReady(false);
            setLeaving(false);
            setState((current) => ({
              ...current,
              ready: false,
              error: "Cảnh 3D đã dừng. Hãy thử mở lại ở mức Thấp.",
            }));
          },
          reducedMotion: prefersReducedMotion,
          onInspect: (id) => onInspect(id),
          onNearby: (id) => onNearby(id),
          onLockChange: (locked) => onLockChange(locked),
          onRoomChange: (room) => onRoomChange(room),
          onFurnitureChange: setFurniture,
          onGoalChange: setGoalScored,
          onShotChange: setShot,
          onRestroomChange: setRestroom,
          onAvatarStatus: setAvatarStatus,
          onUnfocus: () => onUnfocus(),
        });
        handleRef.current = handle;
        onInitialPreview();
        await handle.previewReady;
        if (!cancelled && !failed) setPreviewReady(true);
        await handle.ready;
        if (!cancelled && !failed) onReady();
      } catch {
        if (cancelled) return;
        setState((current) => ({
          ...current,
          error: "Trình duyệt không dựng được phòng 3D (cần WebGL). Bạn vẫn xem được mọi hiện vật trong danh sách.",
        }));
      }
    };

    void mount();
    return () => {
      cancelled = true;
      handle?.dispose();
      handleRef.current = null;
      previewRef.current = false;
    };
  }, [fromHarbour, sceneAttempt]);

  const onEscape = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.repeat || help) return;
    if (customizing) {
      customize(false);
      return;
    }
    const captured = document.pointerLockElement;
    if (captured && containerRef.current?.contains(captured)) document.exitPointerLock();
    if (captured || state.locked) return;
    setListOpen(false);
    setWelcome(false);
    if (state.selectedId || listOpen || welcome) close();
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => onEscape(event);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Keep the highlighted list entry visible as the tour moves on.
  useEffect(() => {
    if (!state.selectedId) return;
    listRef.current
      ?.querySelector(`[data-exhibit-id="${state.selectedId}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [state.selectedId]);

  const selected = exhibitById(state.selectedId);
  // The first screen doubles as the kit editor, so the visitor sees their shirt.
  const setup = welcome && !selected;
  const previewing = previewReady && (customizing || setup);

  const onPreview = useEffectEvent(syncPreview);

  useEffect(() => onPreview(previewing), [previewing]);

  return {
    social,
    sendChat: async (text: string) => {
      if (!handleRef.current) throw new Error("Chưa sẵn sàng kết nối.");
      await handleRef.current.sendChat(text);
    },
    greet: async () => {
      if (!handleRef.current) throw new Error("Chưa sẵn sàng kết nối.");
      await handleRef.current.greet();
    },
    graphics,
    graphicsLevel,
    changeGraphics,
    retryScene: () => {
      graphicsRef.current = "low";
      setGraphics("low");
      saveGraphics("low");
      setPreviewReady(false);
      setState((current) => ({ ...current, error: null, ready: false, room: fromHarbour ? "corridor" : "gallery" }));
      setSceneAttempt((attempt) => attempt + 1);
    },
    leaving,
    walkToHarbour: () => {
      close();
      handleRef.current?.walkToHarbour();
    },
    rootRef,
    containerRef,
    listRef,
    ...state,
    goalScored,
    furniture,
    restroom,
    shot,
    selected,
    selectedIndex: selected ? EXHIBITS.indexOf(selected) : -1,
    nearby: exhibitById(state.nearbyId),
    welcome: setup,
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
    tryKick: () => handleRef.current?.tryKick(),
    explore,
    lock,
    jump: () => handleRef.current?.jump(),
    interactFurniture: (action: "sit" | "jump") => handleRef.current?.interactFurniture(action),
    punch: () => handleRef.current?.punch(),
    kick: () => handleRef.current?.kick(),
    chargeKick: (active: boolean, cancel = false) => handleRef.current?.chargeKick(active, cancel),
    toggleLoft: () => {
      handleRef.current?.toggleLoft();
      containerRef.current?.focus({ preventScroll: true });
    },
    interactRestroom: (action: "door" | "lock") => {
      handleRef.current?.interactRestroom(action);
      containerRef.current?.focus({ preventScroll: true });
    },
    select,
    next: () => step(1),
    previous: () => step(-1),
    close,
    resetView,
    walkToStadium,
    hold,
  };
};
