import * as THREE from "three";

import { NEXT_MATCH, nextMatchSchema } from "~/app/liverpool/_data/next-match";

import type { Painter } from "./textures";

export const createMatchBoard = (painter: Painter) => {
  const group = new THREE.Group();
  group.name = "lfc-dalglish-next-match";
  let match = NEXT_MATCH;
  let upcoming = Date.now() < Date.parse(match.kickoff);
  const screenMaterial = new THREE.MeshBasicMaterial({ map: painter.nextMatch(match, upcoming), toneMapped: false });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(20.4, 5.1, 0.3),
    new THREE.MeshStandardMaterial({ color: "#171b20", metalness: 0.7, roughness: 0.35 }));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(20, 4.6875), screenMaterial);
  screen.position.z = 0.16;
  group.add(frame, screen);
  const refresh = () => {
    upcoming = Date.now() < Date.parse(match.kickoff);
    const previous = screenMaterial.map;
    screenMaterial.map = painter.nextMatch(match, upcoming);
    previous?.dispose();
  };
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  void fetch("/api/liverpool/next-match", { signal: controller.signal })
    .then(async (response) => {
      if (!response.ok) return;
      const parsed = nextMatchSchema.safeParse(await response.json());
      if (controller.signal.aborted || !parsed.success) return;
      if (JSON.stringify(parsed.data) === JSON.stringify(match)) return;
      match = parsed.data;
      refresh();
    })
    .catch(() => { /* The verified local snapshot remains visible if the API is unavailable. */ })
    .finally(() => window.clearTimeout(timeout));
  return {
    group,
    update: () => {
      if (upcoming !== (Date.now() < Date.parse(match.kickoff))) refresh();
    },
    dispose: () => {
      controller.abort();
      window.clearTimeout(timeout);
    },
  };
};
