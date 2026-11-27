import * as THREE from "three";

import { matchSchedule } from "~/app/liverpool/_data/next-match";
import type { NextMatch } from "~/app/liverpool/_data/next-match";

/** Screen-space type stays sharp when the physical screen is only a few pixels tall. */
export const createNextGameBanner = (container: HTMLElement, screen: THREE.Mesh<THREE.PlaneGeometry>, onOpen?: () => void) => {
  const banner = document.createElement("button");
  banner.type = "button";
  banner.setAttribute("aria-label", "Phóng to bảng trận đấu");
  banner.className = "lfc-next-game-banner";
  banner.hidden = true;
  const heading = document.createElement("div");
  heading.className = "lfc-next-game-banner-heading";
  const teams = document.createElement("div");
  teams.className = "lfc-next-game-banner-teams";
  const home = document.createElement("strong");
  const versus = document.createElement("span");
  versus.textContent = "VS";
  const away = document.createElement("strong");
  teams.append(home, versus, away);
  const kickoff = document.createElement("div");
  kickoff.className = "lfc-next-game-banner-kickoff";
  const venue = document.createElement("div");
  venue.className = "lfc-next-game-banner-venue";
  banner.append(heading, teams, kickoff, venue);
  container.append(banner);

  const anchor = new THREE.Vector3();
  const left = new THREE.Vector3();
  const right = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const towardCamera = new THREE.Vector3();
  const { width: screenWidth, height: screenHeight } = screen.geometry.parameters;
  const hide = () => { banner.hidden = true; };
  let dialog: HTMLDialogElement | null = null;
  const refreshDialog = () => {
    if (!dialog) return;
    const content = document.createElement("div");
    content.className = "lfc-match-dialog-content";
    for (const child of banner.children) content.append(child.cloneNode(true));
    dialog.querySelector(".lfc-match-dialog-content")?.remove();
    dialog.append(content);
  };
  const open = () => {
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.className = "lfc-match-dialog";
      dialog.setAttribute("aria-label", "Chi tiết trận đấu");
      dialog.addEventListener("close", () => container.focus({ preventScroll: true }));
      const close = document.createElement("button");
      close.type = "button";
      close.className = "lfc-match-dialog-close";
      close.textContent = "Đóng ×";
      close.addEventListener("click", () => dialog?.close());
      dialog.append(close);
      dialog.addEventListener("click", (event) => {
        const current = dialog;
        if (!current || event.target !== current) return;
        const bounds = current.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) current.close();
      });
      container.append(dialog);
    }
    if (dialog.open) return;
    onOpen?.();
    if (document.pointerLockElement) document.exitPointerLock();
    refreshDialog();
    dialog.showModal();
  };
  banner.addEventListener("click", open);

  return {
    setMatch: (match: NextMatch, upcoming: boolean) => {
      const schedule = matchSchedule(match);
      heading.textContent = `${upcoming ? "Trận đấu sắp tới" : "Lịch đấu đã công bố"} · ${match.competition}`;
      home.textContent = match.home;
      away.textContent = match.away;
      kickoff.textContent = `${schedule.date} · ${schedule.vietnam} (giờ Việt Nam)`;
      venue.textContent = `${match.venue} · ${schedule.uk} giờ Anh`;
      if (dialog?.open) refreshDialog();
    },
    open,
    hide,
    update: (camera: THREE.Camera, visible: boolean) => {
      if (!visible) return hide();
      // Anchor the top edge under the stand's name, expanding downwards at distance.
      screen.updateWorldMatrix(true, false);
      screen.localToWorld(anchor.set(0, screenHeight / 2, 0.01));
      camera.getWorldPosition(towardCamera).sub(anchor);
      normal.set(0, 0, 1).transformDirection(screen.matrixWorld);
      if (normal.dot(towardCamera) <= 0) return hide();
      screen.localToWorld(left.set(-screenWidth / 2, screenHeight / 2, 0.01)).project(camera);
      screen.localToWorld(right.set(screenWidth / 2, screenHeight / 2, 0.01)).project(camera);
      anchor.project(camera);
      if (anchor.z < -1 || anchor.z > 1 || Math.abs(anchor.x) >= 1 || Math.abs(anchor.y) >= 1) return hide();
      const viewportWidth = container.clientWidth;
      const projectedWidth = Math.abs(right.x - left.x) * viewportWidth / 2;
      // Close up, the high-resolution physical screen is already readable.
      if (projectedWidth >= 480 || viewportWidth < 80) return hide();
      const width = Math.min(viewportWidth - 24, Math.max(320, projectedWidth));
      const x = THREE.MathUtils.clamp((anchor.x + 1) * viewportWidth / 2 - width / 2, 12, viewportWidth - width - 12);
      const y = (1 - anchor.y) * container.clientHeight / 2;
      banner.style.width = `${width}px`;
      banner.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      banner.hidden = false;
    },
    dispose: () => { dialog?.close(); dialog?.remove(); banner.remove(); },
  };
};
