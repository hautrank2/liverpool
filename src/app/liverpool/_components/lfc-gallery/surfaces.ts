import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

type Surface = "concrete" | "wood" | "tile" | "plaster" | "turf" | "leather" | "rubber";

/** Shared 1K scans, tiled in metres instead of stretched over an entire room. */
export const createSurfaces = (anisotropy: number) => {
  const loader = new THREE.TextureLoader();
  const requests: Promise<void>[] = [];
  const textures = new Map<string, THREE.Texture>();
  const materials: THREE.MeshStandardMaterial[] = [];
  let disposed = false;
  const load = (name: Surface, channel: "color" | "normal" | "arm") => {
    const key = `${name}-${channel}`;
    const cached = textures.get(key);
    if (cached) return cached;
    let complete: () => void = () => undefined;
    requests.push(new Promise<void>((resolve) => { complete = resolve; }));
    const texture = loader.load(`/models/liverpool/materials/${key}.jpg`, (map) => {
      if (disposed) map.dispose();
      complete();
    }, undefined, () => {
      for (const material of materials) {
        for (const field of ["map", "normalMap", "aoMap", "roughnessMap"] as const) {
          if (material[field] === texture) material[field] = null;
        }
        material.needsUpdate = true;
      }
      complete();
    });
    texture.colorSpace = channel === "color" ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = Math.min(8, anisotropy);
    textures.set(key, texture);
    return texture;
  };

  return {
    material: (name: Surface, color = "#ffffff", metres = 2, parameters: THREE.MeshStandardMaterialParameters = {}) => {
      const packed = load(name, "arm");
      const material = new THREE.MeshStandardMaterial({
        color,
        map: load(name, "color"),
        normalMap: load(name, "normal"),
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughnessMap: packed,
        aoMap: packed,
        aoMapIntensity: 0.65,
        roughness: 1,
        ...parameters,
      });
      material.userData.metres = metres;
      materials.push(material);
      return material;
    },
    ready: () => Promise.all(requests),
    dispose: () => {
      disposed = true;
      textures.forEach((texture) => texture.dispose());
    },
  };
};

export type Surfaces = ReturnType<typeof createSurfaces>;

export const roundedBox = (width: number, height: number, depth: number, radius = 0.025) =>
  new RoundedBoxGeometry(width, height, depth, 2, Math.min(radius, width / 3, height / 3, depth / 3));

/** Apply physical texture scale before the shared geometry is uploaded to the GPU. */
export const prepareSurfaces = (root: THREE.Object3D) => {
  const prepared = new Set<THREE.BufferGeometry>();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || object instanceof THREE.SkinnedMesh) return;
    const material = Array.isArray(object.material) ? object.material[0] : object.material;
    const opaque = material instanceof THREE.MeshStandardMaterial && !material.transparent;
    object.receiveShadow = opaque;
    // Thousands of distant chairs share one draw call but need no shadow-map pass.
    object.castShadow = opaque && !(object instanceof THREE.InstancedMesh);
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
