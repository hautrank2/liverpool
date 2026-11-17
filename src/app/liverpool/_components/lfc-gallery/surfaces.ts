import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

type Surface = "concrete" | "wood" | "tile" | "plaster" | "turf" | "leather" | "rubber";
type Pattern = "tile" | "wood";

/** Retain the patterns that identify each floor; broad surfaces only need diffuse lighting. */
export const createSurfaces = (anisotropy: number) => {
  const loader = new THREE.TextureLoader();
  const textures = new Map<Pattern, THREE.Texture>();
  const patterned: (THREE.MeshStandardMaterial | THREE.MeshLambertMaterial)[] = [];
  const failed = new Set<Pattern>();
  let disposed = false;
  const loadPattern = (name: Pattern) => {
    const cached = textures.get(name);
    if (cached) return cached;
    const texture = loader.load(`/models/liverpool/materials/${name}-color.jpg`, (map) => {
      if (disposed) map.dispose();
    }, undefined, () => {
      if (disposed) return;
      // Keep a color-only fallback for materials using this pattern, including later rooms.
      for (const material of patterned) {
        if (material.map !== texture) continue;
        material.map = null;
        material.needsUpdate = true;
      }
      failed.add(name);
    });
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = Math.min(4, anisotropy);
    textures.set(name, texture);
    return texture;
  };
  return {
    material: (name: Surface, color = "#ffffff", metres = 2, { roughness = 1 } = {}) => {
      const map = (name === "tile" || name === "wood") && !failed.has(name) ? loadPattern(name) : null;
      if (name === "turf") return new THREE.MeshBasicMaterial({ color });
      const material = name === "wood" || name === "leather"
        ? new THREE.MeshStandardMaterial({ color, map, roughness })
        : new THREE.MeshLambertMaterial({ color, map });
      if (map) {
        material.userData.metres = metres;
        patterned.push(material);
      }
      return material;
    },
    dispose: () => {
      disposed = true;
      textures.forEach((texture) => texture.dispose());
    },
  };
};

export type Surfaces = ReturnType<typeof createSurfaces>;

export const roundedBox = (width: number, height: number, depth: number, radius = 0.025) =>
  new RoundedBoxGeometry(width, height, depth, 1, Math.min(radius, width / 3, height / 3, depth / 3));

/** Apply physical texture scale before the shared geometry is uploaded to the GPU. */
export const prepareSurfaces = (root: THREE.Object3D) => {
  const prepared = new Set<THREE.BufferGeometry>();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || object instanceof THREE.SkinnedMesh) return;
    const material = Array.isArray(object.material) ? object.material[0] : object.material;
    const standard = material instanceof THREE.MeshStandardMaterial;
    object.receiveShadow = (standard || material instanceof THREE.MeshLambertMaterial) && !material.transparent;
    // Broad diffuse surfaces and large instance batches do not need a shadow-map pass.
    object.castShadow = standard && !material.transparent && !(object instanceof THREE.InstancedMesh);
    const metres = material.userData.metres as number | undefined;
    const geometry = object.geometry;
    if (!metres || prepared.has(geometry)) return;
    prepared.add(geometry);
    const { position, normal, uv } = geometry.attributes;
    if (!position || !normal || !uv) return;
    for (let i = 0; i < position.count; i += 1) {
      const nx = Math.abs(normal.getX(i));
      const ny = Math.abs(normal.getY(i));
      const nz = Math.abs(normal.getZ(i));
      const u = nx > nz ? position.getZ(i) : position.getX(i);
      const v = ny > Math.max(nx, nz) ? position.getZ(i) : position.getY(i);
      uv.setXY(i, u / metres, v / metres);
    }
    uv.needsUpdate = true;
  });
};
