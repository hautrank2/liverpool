import * as THREE from "three";
import { createAvatar, createNameTag } from "./avatar";
import type { Avatar } from "./avatar";
import { shortestTurn } from "./navigation";
import { EMPTY_SOCIAL } from "./social-types";
import type { OnlineVisitor, SocialState, VisitorPresence } from "./social-types";
import { visitorKit } from "./visitor-style";

export const createSocial = (scene: THREE.Scene, font: string, shadow: THREE.Texture, onChange: (state: SocialState) => void) => {
  const peers = new Map<string, { avatar: Avatar; tag: THREE.Sprite; label: string; style: string; target: OnlineVisitor; received: number }>();
  let latest: VisitorPresence | null = null;
  let token: string | undefined;
  let disposed = false;
  let busy = false;
  let timer: ReturnType<typeof setTimeout>;
  let state = EMPTY_SOCIAL;
  const release = (object: THREE.Object3D) => {
    object.removeFromParent();
    object.traverse((child) => {
      if (child instanceof THREE.Mesh) child.geometry.dispose();
      if (child instanceof THREE.Mesh || child instanceof THREE.Sprite) {
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((material: THREE.Material & { map?: THREE.Texture }) => {
          if (material.map && material.map !== shadow) material.map.dispose();
          material.dispose();
        });
      }
    });
  };
  const exchange = async (extra: { message?: string; greet?: boolean } = {}) => {
    if (!latest || disposed) throw new Error("Hãy vào phòng tham quan trước.");
    if (busy) throw new Error("Đang đồng bộ, hãy thử lại sau một chút.");
    busy = true;
    let connectionFailed = true;
    try {
      const response = await fetch("/api/gallery", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, presence: latest, ...extra }), signal: AbortSignal.timeout(6000) });
      const data = await response.json();
      connectionFailed = response.status >= 500;
      if (!response.ok) {
        throw new Error(data.error || "Không gửi được tin nhắn.");
      }
      if (disposed) return;
      token = data.token;
      const visitors = data.visitors as OnlineVisitor[];
      const ids = new Set(visitors.filter((peer) => peer.id !== data.selfId).map((peer) => peer.id));
      for (const [id, peer] of peers) if (!ids.has(id)) { release(peer.avatar.root); peers.delete(id); }
      for (const target of visitors) {
        if (target.id === data.selfId) continue;
        const label = `${Date.now() - target.greeting < 2500 ? "👋 " : ""}${target.name}`;
        let peer = peers.get(target.id);
        if (!peer) {
          const kit = visitorKit(target.style.kit);
          const avatar = createAvatar({ ...kit, skin: "#c68d68", hair: "#1d1410", number: target.style.number }, shadow);
          avatar.root.position.set(target.x, target.y, target.z);
          const tag = createNameTag(label, font);
          tag.position.y = 2.2;
          avatar.root.add(tag);
          scene.add(avatar.root);
          peer = { avatar, tag, label, style: "", target, received: performance.now() };
          peers.set(target.id, peer);
        }
        if (peer.label !== label) {
          release(peer.tag);
          peer.tag = createNameTag(label, font);
          peer.tag.position.y = 2.2;
          peer.avatar.root.add(peer.tag);
          peer.label = label;
        }
        const styleKey = JSON.stringify(target.style);
        if (styleKey !== peer.style) { peer.avatar.style(target.style); peer.style = styleKey; }
        peer.target = target;
        peer.received = performance.now();
      }
      state = { connected: true, visitors, messages: data.messages };
      onChange(state);
    } catch (error) {
      if (!disposed && connectionFailed) { state = { ...state, connected: false, visitors: [] }; onChange(state); }
      throw error;
    } finally { busy = false; }
  };
  const poll = async () => {
    if (disposed) return;
    if (latest && !busy) { try { await exchange(); } catch { /* Retry after temporary network failures. */ } }
    if (!disposed) timer = setTimeout(poll, state.connected ? 140 : 1500);
  };
  timer = setTimeout(poll, 0);
  const leave = () => {
    if (token && latest) navigator.sendBeacon("/api/gallery", new Blob([JSON.stringify({ token, presence: latest, leave: true })], { type: "application/json" }));
  };
  window.addEventListener("pagehide", leave);
  return {
    pause: () => {
      if (latest) latest = { ...latest, motion: { ...latest.motion, speed: 0, punch: null, kick: null } };
    },
    update: (presence: VisitorPresence, dt: number) => {
      latest = presence;
      for (const peer of peers.values()) {
        const { target, avatar } = peer;
        const age = (performance.now() - peer.received) / 1000;
        avatar.root.visible = age < 8;
        const goal = new THREE.Vector3(target.x, target.y, target.z);
        const blend = avatar.root.position.distanceTo(goal) > 8 ? 1 : 1 - Math.exp(-dt * 14);
        avatar.root.position.lerp(goal, blend);
        avatar.body.rotation.y += shortestTurn(target.yaw - avatar.body.rotation.y) * blend;
        const greetingAge = Date.now() - target.greeting;
        avatar.pose({ ...target.motion, wave: greetingAge >= 0 && greetingAge < 2500 ? greetingAge / 2500 : undefined,
          speed: age > 0.5 ? 0 : target.motion.speed,
          phase: target.motion.phase + Math.min(age, 0.5) * target.motion.speed * 2.2,
          punch: target.motion.punch === null ? null : Math.min(1, target.motion.punch + age / 0.42),
          kick: target.motion.kick == null ? null : Math.min(1, target.motion.kick + age / 0.5) }, dt);
      }
    },
    send: async (text: string) => {
      // Let an in-flight heartbeat finish before sending a user action.
      while (busy && !disposed) await new Promise((resolve) => setTimeout(resolve, 30));
      await exchange({ message: text });
    },
    greet: async () => {
      while (busy && !disposed) await new Promise((resolve) => setTimeout(resolve, 30));
      await exchange({ greet: true });
    },
    dispose: () => {
      disposed = true;
      clearTimeout(timer);
      window.removeEventListener("pagehide", leave);
      leave();
      for (const peer of peers.values()) release(peer.avatar.root);
      peers.clear();
    },
  };
};
