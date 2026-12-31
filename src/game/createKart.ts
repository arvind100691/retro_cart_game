import * as THREE from "three";

export interface Kart {
  root: THREE.Group;
  wheels: THREE.Mesh[];
  frontWheelPivots: THREE.Group[];
  steeringWheel: THREE.Group;
  driver: THREE.Group;
}

export interface KartAppearance {
  bodyColor?: string;
  accentColor?: string;
}

export function createKart(appearance: KartAppearance = {}): Kart {
  const root = new THREE.Group();
  const wheels: THREE.Mesh[] = [];
  const frontWheelPivots: THREE.Group[] = [];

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
  const chromeMaterial = new THREE.MeshStandardMaterial({
    color: "#d9d9c8",
    metalness: 0.65,
    roughness: 0.35,
  });
  const headlightMaterial = new THREE.MeshStandardMaterial({
    color: "#fff2ad",
    emissive: "#d7a84c",
    emissiveIntensity: 0.5,
    roughness: 0.3,
  });
  const tailLightMaterial = new THREE.MeshStandardMaterial({
    color: "#e64c3c",
    emissive: "#8b211d",
    emissiveIntensity: 0.4,
  });

  addBox(root, [1.45, 0.38, 2.05], [0, 0.52, 0], bodyMaterial);
  addBox(root, [1.22, 0.28, 0.82], [0, 0.79, -0.47], accentMaterial);
  addBox(root, [0.92, 0.42, 0.68], [0, 0.88, 0.38], darkMaterial);
  addBox(root, [0.74, 0.32, 0.08], [0, 1.08, 0.04], glassMaterial);
  addBox(root, [1.64, 0.16, 0.18], [0, 0.43, -1.02], accentMaterial);
  addBox(root, [1.58, 0.13, 0.16], [0, 0.43, 1.02], darkMaterial);
  addBox(root, [0.22, 0.24, 0.78], [-0.77, 0.48, 0], accentMaterial);
  addBox(root, [0.22, 0.24, 0.78], [0.77, 0.48, 0], accentMaterial);
  addBox(root, [1.22, 0.1, 0.2], [0, 0.9, 1.04], accentMaterial);
  addBox(root, [0.12, 0.3, 0.12], [-0.42, 0.72, 0.96], darkMaterial);
  addBox(root, [0.12, 0.3, 0.12], [0.42, 0.72, 0.96], darkMaterial);
  addBox(root, [0.26, 0.12, 0.08], [-0.48, 0.58, -1.08], headlightMaterial);
  addBox(root, [0.26, 0.12, 0.08], [0.48, 0.58, -1.08], headlightMaterial);
  addBox(root, [0.24, 0.1, 0.08], [-0.5, 0.57, 1.1], tailLightMaterial);
  addBox(root, [0.24, 0.1, 0.08], [0.5, 0.57, 1.1], tailLightMaterial);

  const driver = new THREE.Group();
  root.add(driver);
  addBox(driver, [0.56, 0.42, 0.34], [0, 0.98, 0.25], bodyMaterial);

  const driverHelmet = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.3, 1),
    accentMaterial,
  );
  driverHelmet.position.set(0, 1.28, 0.25);
  driverHelmet.castShadow = true;
  driver.add(driverHelmet);
  addBox(driver, [0.38, 0.13, 0.08], [0, 1.23, -0.02], darkMaterial);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, 1.12, -0.06);
  root.add(steeringWheel);
  const steeringWheelMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.19, 0.03, 8, 16),
    darkMaterial,
  );
  steeringWheel.add(steeringWheelMesh);
  addBox(steeringWheel, [0.045, 0.26, 0.045], [0, -0.045, 0], chromeMaterial);
  addBox(steeringWheel, [0.19, 0.035, 0.04], [0, 0.015, 0], chromeMaterial);
  const steeringHub = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 8, 6),
    accentMaterial,
  );
  steeringWheel.add(steeringHub);
  for (const side of [-1, 1]) {
    addCylinderBetween(
      steeringWheel,
      new THREE.Vector3(side * 0.24, -0.14, 0.19),
      new THREE.Vector3(side * 0.13, -0.01, 0),
      0.055,
      accentMaterial,
    );
    const hand = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 8, 6),
      accentMaterial,
    );
    hand.position.set(side * 0.13, -0.01, 0);
    steeringWheel.add(hand);
  }

  const wheelGeometry = new THREE.CylinderGeometry(0.31, 0.31, 0.22, 10);
  const wheelMaterial = new THREE.MeshStandardMaterial({
    color: "#25282a",
    roughness: 1,
  });

  for (const x of [-0.78, 0.78]) {
    for (const z of [-0.69, 0.69]) {
      const wheelMount = new THREE.Group();
      wheelMount.position.set(x, 0.34, z);
      root.add(wheelMount);
      if (z < 0) frontWheelPivots.push(wheelMount);

      const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
      wheel.rotation.z = Math.PI / 2;
      wheel.castShadow = true;
      wheelMount.add(wheel);
      wheels.push(wheel);

      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.115, 0.115, 0.235, 8),
        chromeMaterial,
      );
      hub.rotation.z = Math.PI / 2;
      hub.castShadow = true;
      wheelMount.add(hub);
    }
  }

  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });

  return { root, wheels, frontWheelPivots, steeringWheel, driver };
}

function addCylinderBetween(
  parent: THREE.Group,
  start: THREE.Vector3,
  end: THREE.Vector3,
  radius: number,
  material: THREE.Material,
): void {
  const direction = end.clone().sub(start);
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.8, radius, direction.length(), 8),
    material,
  );
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direction.normalize(),
  );
  parent.add(mesh);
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
