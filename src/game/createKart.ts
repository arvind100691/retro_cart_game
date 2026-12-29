import * as THREE from "three";

export interface Kart {
  root: THREE.Group;
  wheels: THREE.Mesh[];
}

export interface KartAppearance {
  bodyColor?: string;
  accentColor?: string;
}

export function createKart(appearance: KartAppearance = {}): Kart {
  const root = new THREE.Group();
  const wheels: THREE.Mesh[] = [];

  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: appearance.bodyColor ?? "#e96543",
    roughness: 0.65,
  });
  const accentMaterial = new THREE.MeshStandardMaterial({
    color: appearance.accentColor ?? "#f6c64a",
    roughness: 0.65,
  });
  const darkMaterial = new THREE.MeshStandardMaterial({
    color: "#263238",
    roughness: 0.85,
  });
  const glassMaterial = new THREE.MeshStandardMaterial({
    color: "#8ed4d7",
    roughness: 0.35,
    metalness: 0.1,
  });

  addBox(root, [1.45, 0.38, 2.05], [0, 0.52, 0], bodyMaterial);
  addBox(root, [1.22, 0.28, 0.82], [0, 0.79, -0.47], accentMaterial);
  addBox(root, [0.92, 0.42, 0.68], [0, 0.88, 0.38], darkMaterial);
  addBox(root, [0.74, 0.32, 0.08], [0, 1.08, 0.04], glassMaterial);
  addBox(root, [1.64, 0.16, 0.18], [0, 0.43, -1.02], accentMaterial);
  addBox(root, [1.58, 0.13, 0.16], [0, 0.43, 1.02], darkMaterial);

  const wheelGeometry = new THREE.CylinderGeometry(0.31, 0.31, 0.22, 10);
  const wheelMaterial = new THREE.MeshStandardMaterial({
    color: "#25282a",
    roughness: 1,
  });

  for (const x of [-0.78, 0.78]) {
    for (const z of [-0.69, 0.69]) {
      const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.34, z);
      wheel.castShadow = true;
      root.add(wheel);
      wheels.push(wheel);
    }
  }

  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });

  return { root, wheels };
}

function addBox(
  parent: THREE.Group,
  size: [number, number, number],
  position: [number, number, number],
  material: THREE.Material,
): void {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  parent.add(mesh);
}
