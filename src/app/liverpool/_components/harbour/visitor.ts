import * as THREE from "three";

import { createAvatar } from "../lfc-gallery/avatar";
import { loadVisitorStyle, visitorKit } from "../lfc-gallery/visitor-style";
import type { VisitorStyle } from "../lfc-gallery/visitor-style";

/** Includes textures and bone textures owned by the downloaded character. */
const disposeResources = (root: THREE.Object3D) => {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const skeletons = new Set<THREE.Skeleton>();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    geometries.add(object.geometry);
    if (object instanceof THREE.SkinnedMesh) skeletons.add(object.skeleton);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
  });
  for (const material of materials) {
    for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    material.dispose();
  }
  geometries.forEach((geometry) => geometry.dispose());
  textures.forEach((texture) => texture.dispose());
  skeletons.forEach((skeleton) => skeleton.dispose());
};

export const createHarbourVisitor = () => {
  const style = loadVisitorStyle();
  const kit = visitorKit(style.kit);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is unavailable");
  const gradient = ctx.createRadialGradient(32, 32, 3, 32, 32, 31);
  gradient.addColorStop(0, "rgba(0,0,0,.65)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const shadowMap = new THREE.CanvasTexture(canvas);
  const avatar = createAvatar({
    shirt: kit.shirt, shorts: kit.shorts, socks: kit.socks,
    skin: "#c68d68", hair: "#1d1410", number: style.number,
  }, shadowMap);
  avatar.style(style);
  avatar.root.name = "harbour-visitor";
  let disposed = false;
  const loaded = new Set<VisitorStyle["gender"]>();
  const loading = new Set<VisitorStyle["gender"]>();
  const ensureModel = (gender: VisitorStyle["gender"]) => {
    if (loaded.has(gender) || loading.has(gender)) return;
    loading.add(gender);
    void import("../lfc-gallery/avatar-model").then(({ loadAvatarModel }) => loadAvatarModel(gender)).then((model) => {
      if (disposed) disposeResources(model.scene);
      else { avatar.useModel(model.create, gender); loaded.add(gender); }
    }).catch(() => { /* Retain the lightweight character if the download fails. */ }).finally(() => loading.delete(gender));
  };
  ensureModel(style.gender);
  return {
    avatar,
    shadowMap,
    initialStyle: style,
    style: (choice: VisitorStyle) => { avatar.style(choice); ensureModel(choice.gender); },
    dispose: () => { disposed = true; disposeResources(avatar.root); },
  };
};
