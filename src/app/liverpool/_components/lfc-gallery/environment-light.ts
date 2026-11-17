import * as THREE from "three";

import type { Vec3 } from "./type";

/** Two fixed light slots avoid shader recompilation when crossing a doorway. */
export const createEnvironmentLight = (scene: THREE.Scene) => {
  const sun = new THREE.DirectionalLight("#fff2df", 0);
  const indoor = new THREE.SpotLight("#fff1da", 26, 13, 1.2, 0.85, 2);
  for (const light of [sun, indoor]) {
    light.castShadow = true;
    light.shadow.bias = -0.00025;
    light.shadow.normalBias = 0.035;
    light.shadow.radius = 3;
    light.shadow.autoUpdate = false;
    scene.add(light, light.target);
  }
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 90 });
  sun.shadow.camera.updateProjectionMatrix();
  indoor.shadow.mapSize.set(1024, 1024);
  indoor.shadow.camera.near = 0.1;
  indoor.shadow.camera.far = 14;
  indoor.shadow.camera.updateProjectionMatrix();
  let clock = 0;
  return {
    setShadows: (enabled: boolean) => {
      sun.castShadow = enabled;
      indoor.castShadow = enabled;
    },
    update: (dt: number, point: Vec3, outdoors: boolean, daylight: number, shadowHz: number) => {
      clock += dt;
      sun.intensity = outdoors ? THREE.MathUtils.lerp(0.9, 2.2, daylight) : 0;
      sun.color.set(daylight < 0.25 ? "#dceaff" : "#fff2df");
      indoor.intensity = outdoors ? 0 : 23;
      if (clock < (shadowHz ? 1 / shadowHz : 0.07)) return;
      clock = 0;
      sun.position.set(point.x - 12, point.y + 30, point.z - 18);
      sun.target.position.set(point.x, point.y, point.z);
      indoor.position.set(point.x - 0.65, point.y + 2.65, point.z - 0.6);
      indoor.target.position.set(point.x, point.y, point.z);
      sun.shadow.needsUpdate = outdoors;
      indoor.shadow.needsUpdate = !outdoors;
    },
    dispose: () => {
      sun.shadow.dispose();
      indoor.shadow.dispose();
    },
  };
};
