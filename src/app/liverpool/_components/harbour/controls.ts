import type { CameraRig } from "../lfc-gallery/camera-rig";
import type { Player } from "../lfc-gallery/player";
import type { createShotController } from "../lfc-gallery/shot";
import type { MoveKey } from "../lfc-gallery/type";

const KEYS: Partial<Record<string, MoveKey>> = {
  KeyW: "forward", ArrowUp: "forward", KeyS: "back", ArrowDown: "back", KeyA: "left", KeyD: "right",
  KeyQ: "turnLeft", ArrowLeft: "turnLeft", KeyE: "turnRight", ArrowRight: "turnRight",
};

export const bindHarbourControls = (stage: HTMLElement, canvas: HTMLCanvasElement, player: Player, rig: CameraRig,
  shot: ReturnType<typeof createShotController>, enabled: () => boolean, onLockChange: (locked: boolean) => void,
  canLook = enabled) => {
  let locked = false;
  let drag: { id: number; x: number; y: number; startX: number; startY: number; moved: number } | null = null;
  const release = () => { player.release(); shot.charge(false, true); drag = null; };
  const lock = () => {
    if (!enabled()) return;
    stage.focus({ preventScroll: true });
    if (!locked && canvas.requestPointerLock) Promise.resolve(canvas.requestPointerLock()).catch(() => undefined);
  };
  const onLock = () => {
    locked = document.pointerLockElement === canvas;
    if (locked) stage.focus({ preventScroll: true });
    else release();
    canvas.style.cursor = locked ? "" : "crosshair";
    onLockChange(locked);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.code === "Escape") shot.charge(false, true);
    if (!enabled() || event.altKey || event.ctrlKey || event.metaKey) return;
    if (!locked && event.target !== stage && event.target !== canvas && event.target !== document.body) return;
    if (event.code === "Space") { event.preventDefault(); if (!event.repeat) player.jump(); return; }
    if (event.code === "KeyK") { event.preventDefault(); if (!event.repeat) shot.charge(true, false, "key"); return; }
    if (event.code === "KeyV") { event.preventDefault(); if (!event.repeat) shot.toggle(); return; }
    player.setRun(event.shiftKey);
    const move = KEYS[event.code];
    if (move) { event.preventDefault(); player.hold(move, true); }
  };
  const onKeyUp = (event: KeyboardEvent) => {
    if (event.code === "KeyK") shot.charge(false, false, "key");
    player.setRun(event.shiftKey);
    const move = KEYS[event.code];
    if (move) player.hold(move, false);
  };
  const onMouseMove = (event: MouseEvent) => { if (locked && enabled()) rig.look(event.movementX, event.movementY); };
  const onMouseDown = (event: MouseEvent) => {
    if (!enabled()) return;
    if (event.button === 2 && (locked || event.target === canvas)) {
      event.preventDefault(); stage.focus({ preventScroll: true }); shot.charge(true, false, "mouse");
    }
    if (locked && event.button === 0) player.punch(rig.yaw());
  };
  const onMouseUp = (event: MouseEvent) => { if (event.button === 2) shot.charge(false, false, "mouse"); };
  const onPointerDown = (event: PointerEvent) => {
    if (!canLook() || locked || drag || event.button !== 0) return;
    stage.focus({ preventScroll: true });
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: 0 };
    canvas.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!canLook() || !drag || drag.id !== event.pointerId || locked) return;
    drag.moved = Math.max(drag.moved, Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY));
    if (drag.moved > 6) {
      rig.look((drag.x - event.clientX) * 1.2, (drag.y - event.clientY) * 1.2);
      drag.x = event.clientX; drag.y = event.clientY;
    }
  };
  const onPointerUp = (event: PointerEvent) => {
    if (!drag || drag.id !== event.pointerId || locked) return;
    const clicked = drag.moved <= 6 && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) <= 6;
    drag = null;
    if (!clicked || !enabled()) return;
    if (event.pointerType === "mouse" && typeof canvas.requestPointerLock === "function") lock();
    else player.punch(rig.yaw());
  };
  const onCancel = () => { drag = null; };
  const onWheel = (event: WheelEvent) => { if (enabled()) { event.preventDefault(); rig.zoom(Math.sign(event.deltaY) * 0.4); } };
  const onContext = (event: Event) => event.preventDefault();
  const onVisibility = () => { if (document.hidden) release(); };
  canvas.style.cursor = "crosshair";
  window.addEventListener("keydown", onKeyDown); window.addEventListener("keyup", onKeyUp); window.addEventListener("blur", release);
  stage.addEventListener("blur", release);
  document.addEventListener("pointerlockchange", onLock); document.addEventListener("mousemove", onMouseMove);
  document.addEventListener("mousedown", onMouseDown); document.addEventListener("mouseup", onMouseUp);
  document.addEventListener("visibilitychange", onVisibility);
  canvas.addEventListener("pointerdown", onPointerDown); canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp); canvas.addEventListener("pointercancel", onCancel);
  canvas.addEventListener("lostpointercapture", onCancel); canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("contextmenu", onContext);
  return {
    lock, release,
    dispose: () => {
      release();
      window.removeEventListener("keydown", onKeyDown); window.removeEventListener("keyup", onKeyUp); window.removeEventListener("blur", release);
      stage.removeEventListener("blur", release);
      document.removeEventListener("pointerlockchange", onLock); document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mousedown", onMouseDown); document.removeEventListener("mouseup", onMouseUp);
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointerdown", onPointerDown); canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp); canvas.removeEventListener("pointercancel", onCancel);
      canvas.removeEventListener("lostpointercapture", onCancel); canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("contextmenu", onContext);
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    },
  };
};
