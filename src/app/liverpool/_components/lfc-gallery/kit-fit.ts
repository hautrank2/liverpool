import * as THREE from "three";

/**
 * Tailors the visitor's loose tee and sneakers into a fitted match kit.
 *
 * The torso under the shirt was removed from the source mesh, so the shirt is
 * fitted around the skeleton instead of the skin: torso vertices move toward
 * the body's centre line and sleeve vertices toward the upper-arm bone, blended
 * by the skin weights so the seams between the two stay continuous.
 */

/**
 * The shorts waistband is the only measurement of the hidden torso. A match
 * shirt keeps a little ease over it at the waist and over a broader chest.
 */
const WAIST_EASE = 0.016;
const CHEST_EASE = 0.015;
const CHEST_SPREAD = { x: 1.18, z: 1.08 };
/** Loosest and tightest share of the tee's width a fitted shirt may keep. */
const FIT_LIMIT = { min: 0.6, max: 1 };
const SLEEVE_FIT = 0.68;
/**
 * A match shirt overlaps the waistband by a few centimetres. Ending lower puts
 * the hem over the wide hips of the shorts and squares off the waist.
 */
const HEM_OVERLAP = 0.05;
/** Only the top edge of the shorts measures the waist; below it they flare out. */
const WAISTBAND_DEPTH = 0.015;
const HEM_LIFT_LIMIT = { min: 0.3, max: 1 };
/** Side seam band where the shirt hands over from the torso to the sleeve. */
const SLEEVE_ROOT = { inside: 0.01, outside: 0.03 };
const CLEARANCE = 0.012;
const PRINT_CLEARANCE = 0.017;
/** Football boots sit on a thin soleplate rather than a trainer midsole. */
const SOLE_SCALE = 0.4;
const BIN = 0.03;
const ANGLES = 24;

const TORSO_BONES = new Set([
  "Hips",
  "Spine",
  "Spine1",
  "Spine2",
  "Neck",
  "LeftShoulder",
  "RightShoulder",
]);
const SLEEVE_BONES: Record<string, string> = {
  LeftArm: "LeftForeArm",
  RightArm: "RightForeArm",
};
const SHIRT = "Oversized tee";
const SHIRT_LAYERS = ["Tee rib", "Jersey print", "Jersey badge"];
const PRINTS = new Set(["Jersey print", "Jersey badge"]);
const SHORTS = "Match shorts";
const SOCKS = "Match socks";
const SKIN = "Skin";
const MIDSOLE = "Sneaker midsole";
const UPPER = "Sneaker leather";
const FOOTWEAR = [UPPER, MIDSOLE, "Sneaker outsole", "Sneaker laces"];

type Influence = { bone: string; weight: number };

type Sleeve = { start: THREE.Vector3; end: THREE.Vector3; minRadius: number };

type Torso = {
  /** Centre of the shirt's cross-section, sampled by height. */
  centreX: (y: number) => number;
  centreZ: (y: number) => number;
  /** The tee's own half-width, where its side seams run, by height. */
  halfWidth: (y: number) => number;
  /** Share of the shirt's half-width and half-depth to keep, by height. */
  fitX: (y: number) => number;
  fitZ: (y: number) => number;
  waistY: number;
  /** Below the waist, heights shrink by this factor to raise the hem. */
  hemLift: number;
  /** Lowest point the shirt reaches once its hem is raised. */
  hemY: number;
};

const smoothstep = (value: number, edge0: number, edge1: number) => {
  const t = THREE.MathUtils.clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

const positionsOf = (mesh: THREE.SkinnedMesh) => {
  const attribute = mesh.geometry.getAttribute("position");
  return Array.from({ length: attribute.count }, (_, index) =>
    new THREE.Vector3().fromBufferAttribute(attribute, index));
};

const influencesOf = (mesh: THREE.SkinnedMesh) => {
  const joints = mesh.geometry.getAttribute("skinIndex");
  const weights = mesh.geometry.getAttribute("skinWeight");
  const { bones } = mesh.skeleton;
  return Array.from({ length: joints.count }, (_, index) => {
    const list: Influence[] = [];
    for (let slot = 0; slot < 4; slot += 1) {
      const weight = weights.getComponent(index, slot);
      const bone = bones[joints.getComponent(index, slot)]?.name;
      if (weight > 1e-4 && bone) list.push({ bone, weight });
    }
    return list;
  });
};

const dominant = (influences: Influence[]) =>
  influences.reduce<Influence | null>(
    (best, entry) => (!best || entry.weight > best.weight ? entry : best),
    null,
  )?.bone ?? "";

/** Bone origins in the meshes' bind space. */
const bindPositions = (mesh: THREE.SkinnedMesh) => {
  const positions = new Map<string, THREE.Vector3>();
  const matrix = new THREE.Matrix4();
  mesh.skeleton.bones.forEach((bone, index) => {
    const inverse = mesh.skeleton.boneInverses[index];
    if (!inverse) return;
    matrix.copy(inverse).invert().premultiply(mesh.bindMatrixInverse);
    positions.set(bone.name, new THREE.Vector3().setFromMatrixPosition(matrix));
  });
  return positions;
};

/** Values gathered into height bins, gaps filled and lightly smoothed. */
const heightCurve = (samples: { y: number; value: number }[], fallback: number) => {
  if (!samples.length) return () => fallback;
  const minY = Math.min(...samples.map(({ y }) => y));
  const maxY = Math.max(...samples.map(({ y }) => y));
  const count = Math.max(1, Math.ceil((maxY - minY) / BIN) + 1);
  const sums = new Array<number>(count).fill(0);
  const counts = new Array<number>(count).fill(0);
  for (const { y, value } of samples) {
    const bin = Math.min(count - 1, Math.round((y - minY) / BIN));
    sums[bin] += value;
    counts[bin] += 1;
  }
  const raw = sums.map((sum, bin) => (counts[bin] ? sum / counts[bin] : Number.NaN));
  const known = (value: number | undefined): value is number =>
    value !== undefined && !Number.isNaN(value);
  const filled = raw.map((value, bin) => {
    if (known(value)) return value;
    for (let step = 1; step < count; step += 1) {
      const before = raw[bin - step];
      if (known(before)) return before;
      const after = raw[bin + step];
      if (known(after)) return after;
    }
    return fallback;
  });
  const smooth = filled.map((value, bin) =>
    (filled[Math.max(0, bin - 1)] + value * 2 + filled[Math.min(count - 1, bin + 1)]) / 4);
  return (y: number) => {
    const position = THREE.MathUtils.clamp((y - minY) / BIN, 0, count - 1);
    const low = Math.floor(position);
    const high = Math.min(count - 1, low + 1);
    return THREE.MathUtils.lerp(smooth[low], smooth[high], position - low);
  };
};

const measureTorso = (
  shirt: THREE.SkinnedMesh,
  shorts: THREE.SkinnedMesh | undefined,
  bones: Map<string, THREE.Vector3>,
): Torso | null => {
  const shoulder = bones.get("LeftArm");
  const waist = bones.get("Spine1");
  const band = shorts ? positionsOf(shorts) : [];
  if (!shoulder || !waist || !band.length) return null;
  const positions = positionsOf(shirt);
  const influences = influencesOf(shirt);
  const bins = new Map<number, { minX: number; maxX: number; minZ: number; maxZ: number }>();
  let hem = Infinity;
  positions.forEach((point, index) => {
    if (!TORSO_BONES.has(dominant(influences[index]))) return;
    hem = Math.min(hem, point.y);
    const key = Math.round(point.y / BIN);
    const bin = bins.get(key) ?? { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
    bin.minX = Math.min(bin.minX, point.x);
    bin.maxX = Math.max(bin.maxX, point.x);
    bin.minZ = Math.min(bin.minZ, point.z);
    bin.maxZ = Math.max(bin.maxZ, point.z);
    bins.set(key, bin);
  });
  const rows = [...bins].map(([key, bin]) => ({ y: key * BIN, ...bin }));
  const halfWidth = heightCurve(rows.map(({ y, minX, maxX }) => ({ y, value: (maxX - minX) / 2 })), 1);
  const halfDepth = heightCurve(rows.map(({ y, minZ, maxZ }) => ({ y, value: (maxZ - minZ) / 2 })), 1);

  // The waistband ring stands in for the body's waist; the chest is broader.
  const bandY = Math.max(...band.map(({ y }) => y));
  const ring = band.filter(({ y }) => y > bandY - WAISTBAND_DEPTH);
  const waistX = (Math.max(...ring.map(({ x }) => x)) - Math.min(...ring.map(({ x }) => x))) / 2;
  const waistZ = (Math.max(...ring.map(({ z }) => z)) - Math.min(...ring.map(({ z }) => z))) / 2;
  const chestY = THREE.MathUtils.lerp(bandY, shoulder.y, 0.62);
  const share = (target: number, current: number) =>
    THREE.MathUtils.clamp(target / Math.max(current, 1e-6), FIT_LIMIT.min, FIT_LIMIT.max);
  const curve = (atWaist: number, atChest: number) => (y: number) => {
    const fit = THREE.MathUtils.lerp(atWaist, atChest, smoothstep(y, bandY, chestY));
    // Leave the shoulders and collar where the sleeves and neck meet them.
    return THREE.MathUtils.lerp(fit, 1, smoothstep(y, shoulder.y - 0.06, shoulder.y + 0.05));
  };
  // Raise the hem until it only just covers the waistband.
  const hemTarget = bandY - HEM_OVERLAP;
  const hemLift = waist.y > hem
    ? THREE.MathUtils.clamp(
      (waist.y - Math.max(hemTarget, hem)) / (waist.y - hem),
      HEM_LIFT_LIMIT.min,
      HEM_LIFT_LIMIT.max,
    )
    : 1;

  return {
    centreX: heightCurve(rows.map(({ y, minX, maxX }) => ({ y, value: (minX + maxX) / 2 })), 0),
    centreZ: heightCurve(rows.map(({ y, minZ, maxZ }) => ({ y, value: (minZ + maxZ) / 2 })), waist.z),
    halfWidth,
    fitX: curve(
      share(waistX + WAIST_EASE, halfWidth(bandY)),
      share(waistX * CHEST_SPREAD.x + CHEST_EASE, halfWidth(chestY)),
    ),
    fitZ: curve(
      share(waistZ + WAIST_EASE, halfDepth(bandY)),
      share(waistZ * CHEST_SPREAD.z + CHEST_EASE, halfDepth(chestY)),
    ),
    waistY: waist.y,
    hemLift,
    hemY: waist.y - (waist.y - hem) * hemLift,
  };
};

const closestOnSegment = (point: THREE.Vector3, start: THREE.Vector3, end: THREE.Vector3) => {
  const axis = new THREE.Vector3().subVectors(end, start);
  const t = THREE.MathUtils.clamp(
    new THREE.Vector3().subVectors(point, start).dot(axis) / Math.max(axis.lengthSq(), 1e-9),
    0,
    1,
  );
  return start.clone().addScaledVector(axis, t);
};

/** Upper-arm radius from the skin left visible below the sleeve. */
const measureSleeves = (skin: THREE.SkinnedMesh | undefined, bones: Map<string, THREE.Vector3>) => {
  const sleeves = new Map<string, Sleeve>();
  const positions = skin ? positionsOf(skin) : [];
  const influences = skin ? influencesOf(skin) : [];
  for (const [bone, child] of Object.entries(SLEEVE_BONES)) {
    const start = bones.get(bone);
    const end = bones.get(child);
    if (!start || !end) continue;
    const radii = positions
      .filter((_, index) => dominant(influences[index]) === bone)
      .map((point) => point.distanceTo(closestOnSegment(point, start, end)))
      .sort((a, b) => a - b);
    // A high percentile ignores the odd deltoid vertex weighted to the arm.
    const radius = radii[Math.floor((radii.length - 1) * 0.95)] ?? 0;
    sleeves.set(bone, { start, end, minRadius: radius + CLEARANCE });
  }
  return sleeves;
};

/** Radial extent of the shorts around the torso centre, by height and angle. */
const measureShorts = (shorts: THREE.SkinnedMesh | undefined, torso: Torso, fromY: number) => {
  if (!shorts) return () => 0;
  const rows = new Map<number, number[]>();
  for (const point of positionsOf(shorts)) {
    if (point.y < fromY) continue;
    const dx = point.x - torso.centreX(point.y);
    const dz = point.z - torso.centreZ(point.y);
    const angle = Math.floor(((Math.atan2(dz, dx) / (Math.PI * 2)) + 1) % 1 * ANGLES);
    const key = Math.round(point.y / BIN);
    const row = rows.get(key) ?? new Array<number>(ANGLES).fill(0);
    row[angle] = Math.max(row[angle], Math.hypot(dx, dz));
    rows.set(key, row);
  }
  // Sparse bins borrow the larger of their neighbours so the shirt never cuts a corner.
  for (const row of rows.values()) {
    const source = [...row];
    row.forEach((value, angle) => {
      row[angle] = Math.max(
        value,
        source[(angle + 1) % ANGLES] * 0.97,
        source[(angle + ANGLES - 1) % ANGLES] * 0.97,
      );
    });
  }
  // Blend between neighbouring rows; taking their maximum flared the hem.
  return (y: number, angle: number) => {
    const slot = Math.floor(((angle / (Math.PI * 2)) + 1) % 1 * ANGLES);
    const position = y / BIN;
    const low = Math.floor(position);
    const t = position - low;
    const below = rows.get(low)?.[slot];
    const above = rows.get(low + 1)?.[slot];
    if (below === undefined && above === undefined) return 0;
    if (below === undefined) return t > 0.5 ? above ?? 0 : 0;
    if (above === undefined) return t < 0.5 ? below : 0;
    return THREE.MathUtils.lerp(below, above, t);
  };
};

const tailorShirt = (
  layers: THREE.SkinnedMesh[],
  torso: Torso,
  sleeves: Map<string, Sleeve>,
  shorts: THREE.SkinnedMesh | undefined,
) => {
  const target = new THREE.Vector3();
  const moved = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const blendedNormal = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const offset = new THREE.Vector3();
  // Only the hip tube of the shorts can meet the hem; skip the leg openings.
  const shortsAt = measureShorts(shorts, torso, torso.hemY - BIN * 2);

  /** Takes in the chest and waist around the centre line and raises the hem. */
  const fitTorso = (point: THREE.Vector3) => {
    const kx = torso.fitX(point.y);
    const kz = torso.fitZ(point.y);
    const cx = torso.centreX(point.y);
    const cz = torso.centreZ(point.y);
    const below = point.y < torso.waistY;
    target.set(
      cx + (point.x - cx) * kx,
      below ? torso.waistY - (torso.waistY - point.y) * torso.hemLift : point.y,
      cz + (point.z - cz) * kz,
    );
    offset.set(normal.x / kx, normal.y / (below ? torso.hemLift : 1), normal.z / kz);
  };

  /** Pulls a sleeve toward its upper-arm bone, never inside the arm. */
  const fitSleeve = (point: THREE.Vector3, sleeve: Sleeve) => {
    const centre = closestOnSegment(point, sleeve.start, sleeve.end);
    offset.subVectors(point, centre);
    const radius = offset.length();
    const fitted = radius <= sleeve.minRadius
      ? radius
      : Math.max(radius * SLEEVE_FIT, sleeve.minRadius);
    const scale = radius > 1e-6 ? fitted / radius : 1;
    target.copy(centre).addScaledVector(offset, scale);
    // Squeezing a tube radially tilts its normals outward from the bone.
    axis.subVectors(sleeve.end, sleeve.start).normalize();
    const along = normal.dot(axis);
    offset.copy(normal).addScaledVector(axis, -along)
      .multiplyScalar(1 / scale)
      .addScaledVector(axis, along);
  };

  const add = (weight: number) => {
    if (weight <= 0) return;
    moved.addScaledVector(target, weight);
    blendedNormal.addScaledVector(offset.normalize(), weight);
  };

  for (const layer of layers) {
    const name = layer.material instanceof THREE.Material ? layer.material.name : "";
    const clearance = PRINTS.has(name) ? PRINT_CLEARANCE : CLEARANCE;
    const position = layer.geometry.getAttribute("position");
    const normals = layer.geometry.getAttribute("normal");
    const points = positionsOf(layer);
    const influences = influencesOf(layer);

    points.forEach((point, index) => {
      moved.set(0, 0, 0);
      blendedNormal.set(0, 0, 0);
      normal.fromBufferAttribute(normals, index);
      let total = 0;
      // The sides of the torso carry some arm weight. Inside the side seam
      // that weight must follow the torso, or the sleeve fit drags it outward.
      const side = torso.halfWidth(point.y);
      const sleeveShare = smoothstep(
        Math.abs(point.x - torso.centreX(point.y)),
        side - SLEEVE_ROOT.inside,
        side + SLEEVE_ROOT.outside,
      );

      for (const { bone, weight } of influences[index]) {
        const sleeve = sleeves.get(bone);
        if (sleeve) {
          fitSleeve(point, sleeve);
          add(weight * sleeveShare);
          fitTorso(point);
          add(weight * (1 - sleeveShare));
        } else {
          // Everything else on a shirt is torso, including the hem weighted to
          // the thighs; the fit eases back to 1 at the collar on its own.
          fitTorso(point);
          add(weight);
        }
        total += weight;
      }
      if (total <= 0) return;
      moved.divideScalar(total);

      // Drape the hem over the shorts instead of cutting into them.
      const cx = torso.centreX(moved.y);
      const cz = torso.centreZ(moved.y);
      const dx = moved.x - cx;
      const dz = moved.z - cz;
      const reach = shortsAt(moved.y, Math.atan2(dz, dx));
      const radius = Math.hypot(dx, dz);
      if (reach > 0 && radius > 1e-6 && radius < reach + clearance) {
        const scale = (reach + clearance) / radius;
        moved.x = cx + dx * scale;
        moved.z = cz + dz * scale;
      }

      position.setXYZ(index, moved.x, moved.y, moved.z);
      if (blendedNormal.lengthSq() > 1e-9) {
        blendedNormal.normalize();
        normals.setXYZ(index, blendedNormal.x, blendedNormal.y, blendedNormal.z);
      }
    });
    position.needsUpdate = true;
    normals.needsUpdate = true;
    layer.geometry.computeBoundingBox();
    layer.geometry.computeBoundingSphere();
  }
};

/** Thins the trainer midsole into a boot soleplate, lowering the upper with it. */
const tailorFootwear = (parts: THREE.SkinnedMesh[], socks: THREE.SkinnedMesh[]) => {
  const midsoles = parts.filter((part) => part.material instanceof THREE.Material &&
    part.material.name === MIDSOLE);
  const uppers = parts.filter((part) => part.material instanceof THREE.Material &&
    part.material.name === UPPER);
  if (!midsoles.length || !uppers.length) return;
  const all = parts.flatMap(positionsOf);
  const floor = Math.min(...all.map(({ y }) => y));
  const soleTop = Math.max(...midsoles.flatMap(positionsOf).map(({ y }) => y));
  const collar = Math.max(...uppers.flatMap(positionsOf).map(({ y }) => y));
  const sockBottom = socks.length
    ? Math.min(...socks.flatMap(positionsOf).map(({ y }) => y))
    : collar;
  // Never lower the collar so far that skin shows between boot and sock.
  const drop = Math.min((soleTop - floor) * (1 - SOLE_SCALE), collar - sockBottom - CLEARANCE);
  if (!(drop > 0) || soleTop - floor <= 1e-6) return;
  const scale = 1 - drop / (soleTop - floor);
  const normal = new THREE.Vector3();

  for (const part of parts) {
    const position = part.geometry.getAttribute("position");
    const normals = part.geometry.getAttribute("normal");
    for (let index = 0; index < position.count; index += 1) {
      const y = position.getY(index);
      if (y < soleTop) {
        position.setY(index, floor + (y - floor) * scale);
        normal.fromBufferAttribute(normals, index);
        normal.y /= scale;
        normal.normalize();
        normals.setXYZ(index, normal.x, normal.y, normal.z);
      } else {
        position.setY(index, y - drop);
      }
    }
    position.needsUpdate = true;
    normals.needsUpdate = true;
    part.geometry.computeBoundingBox();
    part.geometry.computeBoundingSphere();
  }
};

/** Distance of the turnover stripe below the top of the socks, in model units. */
const SOCK_BAND = { from: 0.05, to: 0.017 };

/**
 * Paints the contrast stripe that match socks carry under the turnover. The
 * stripe follows the bind-pose height, so it stays put while the legs move.
 */
export const addSockBand = (
  material: THREE.MeshStandardMaterial,
  geometry: THREE.BufferGeometry,
  color: THREE.ColorRepresentation,
) => {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const top = geometry.boundingBox?.max.y ?? 0;
  const tint = { value: new THREE.Color(color) };
  const range = { value: new THREE.Vector2(top - SOCK_BAND.from, top - SOCK_BAND.to) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.lfcBandColor = tint;
    shader.uniforms.lfcBandRange = range;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vLfcBindY;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLfcBindY = position.y;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        [
          "#include <common>",
          "uniform vec3 lfcBandColor;",
          "uniform vec2 lfcBandRange;",
          "varying float vLfcBindY;",
        ].join("\n"),
      )
      .replace(
        "#include <map_fragment>",
        [
          "#include <map_fragment>",
          "#ifdef USE_MAP",
          "  float lfcEdge = fwidth(vLfcBindY);",
          "  float lfcBand = smoothstep(lfcBandRange.x - lfcEdge, lfcBandRange.x + lfcEdge, vLfcBindY)",
          "    * (1.0 - smoothstep(lfcBandRange.y - lfcEdge, lfcBandRange.y + lfcEdge, vLfcBindY));",
          "  diffuseColor.rgb = mix(diffuseColor.rgb, lfcBandColor * sampledDiffuseColor.rgb, lfcBand);",
          "#endif",
        ].join("\n"),
      );
  };
  material.customProgramCacheKey = () => "lfc-sock-band";
  return tint.value;
};

/**
 * Projects the squad number onto the front of the left leg of the shorts, in
 * bind space so the print rides with the cloth as the leg swings.
 */
export const addShortsNumber = (
  material: THREE.MeshStandardMaterial,
  geometry: THREE.BufferGeometry,
  numberMap: THREE.Texture,
) => {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const box = geometry.boundingBox ?? new THREE.Box3();
  const height = (box.max.y - box.min.y) * 0.17;
  // The wearer's left leg is +X; the asset faces +Z.
  const rect = new THREE.Vector4(
    box.max.x * 0.5,
    box.min.y + (box.max.y - box.min.y) * 0.22,
    height * 1.05,
    height,
  );
  const ink = { value: new THREE.Color("#ffffff") };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.lfcNumberMap = { value: numberMap };
    shader.uniforms.lfcNumberRect = { value: rect };
    shader.uniforms.lfcNumberInk = ink;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vLfcBind;\nvarying vec3 vLfcBindNormal;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvLfcBind = position;\nvLfcBindNormal = normal;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        [
          "#include <common>",
          "uniform sampler2D lfcNumberMap;",
          "uniform vec4 lfcNumberRect;",
          "uniform vec3 lfcNumberInk;",
          "varying vec3 vLfcBind;",
          "varying vec3 vLfcBindNormal;",
        ].join("\n"),
      )
      .replace(
        "#include <map_fragment>",
        [
          "#include <map_fragment>",
          "vec2 lfcNumberUv = (vLfcBind.xy - lfcNumberRect.xy) / lfcNumberRect.zw + 0.5;",
          "float lfcFront = smoothstep(0.35, 0.6, normalize(vLfcBindNormal).z);",
          "float lfcInside = step(0.0, lfcNumberUv.x) * step(lfcNumberUv.x, 1.0)",
          "  * step(0.0, lfcNumberUv.y) * step(lfcNumberUv.y, 1.0);",
          "float lfcInk = texture2D(lfcNumberMap, lfcNumberUv).a * lfcInside * lfcFront;",
          "diffuseColor.rgb = mix(diffuseColor.rgb, lfcNumberInk, lfcInk);",
        ].join("\n"),
      );
  };
  material.customProgramCacheKey = () => "lfc-shorts-number";
  // The map lives in a uniform, so the scene's material sweep would miss it.
  material.addEventListener("dispose", () => numberMap.dispose());
  return ink.value;
};

/** Mutates the loaded avatar once; clones share the tailored geometry. */
export const tailorKit = (root: THREE.Object3D) => {
  const parts = new Map<string, THREE.SkinnedMesh[]>();
  root.traverse((object) => {
    if (!(object instanceof THREE.SkinnedMesh) || !(object.material instanceof THREE.Material)) return;
    const list = parts.get(object.material.name) ?? [];
    list.push(object);
    parts.set(object.material.name, list);
  });

  const shirt = parts.get(SHIRT)?.[0];
  if (shirt) {
    const bones = bindPositions(shirt);
    const torso = measureTorso(shirt, parts.get(SHORTS)?.[0], bones);
    if (torso) {
      const layers = [shirt, ...SHIRT_LAYERS.flatMap((name) => parts.get(name) ?? [])];
      tailorShirt(layers, torso, measureSleeves(parts.get(SKIN)?.[0], bones), parts.get(SHORTS)?.[0]);
    }
  }

  tailorFootwear(FOOTWEAR.flatMap((name) => parts.get(name) ?? []), parts.get(SOCKS) ?? []);
};
