import * as THREE from "three";

const ARENA_SIZE = 28;
const ARENA_EDGE = ARENA_SIZE / 2;

export function createTestArea(): THREE.Group {
  const area = new THREE.Group();
  const grassMaterial = new THREE.MeshStandardMaterial({
    color: "#7fb46a",
    roughness: 1,
  });
  const asphaltMaterial = new THREE.MeshStandardMaterial({
    color: "#687478",
    roughness: 1,
  });
  const markingMaterial = new THREE.MeshStandardMaterial({
    color: "#f5edcf",
    roughness: 1,
  });
  const curbMaterials = [
    new THREE.MeshStandardMaterial({ color: "#ed684c", roughness: 1 }),
    markingMaterial,
  ];

  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    grassMaterial,
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.06;
  grass.receiveShadow = true;
  area.add(grass);

  const asphalt = new THREE.Mesh(
    new THREE.PlaneGeometry(ARENA_SIZE, ARENA_SIZE),
    asphaltMaterial,
  );
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.position.y = -0.015;
  asphalt.receiveShadow = true;
  area.add(asphalt);

  addBox(area, [0.12, 0.012, ARENA_SIZE - 1], [0, 0.002, 0], markingMaterial);
  addBox(area, [ARENA_SIZE - 1, 0.012, 0.12], [0, 0.002, 0], markingMaterial);

  const curbCount = 14;
  const curbLength = (ARENA_SIZE - 0.35) / curbCount;
  for (let index = 0; index < curbCount; index += 1) {
    const material = curbMaterials[index % curbMaterials.length];
    const offset = -ARENA_EDGE + curbLength * (index + 0.5);
    const curbOffset = ARENA_EDGE - 0.15;

    addBox(
      area,
      [curbLength, 0.08, 0.3],
      [offset, 0.04, -curbOffset],
      material,
    );
    addBox(
      area,
      [curbLength, 0.08, 0.3],
      [offset, 0.04, curbOffset],
      material,
    );
    addBox(
      area,
      [0.3, 0.08, curbLength],
      [-curbOffset, 0.04, offset],
      material,
    );
    addBox(
      area,
      [0.3, 0.08, curbLength],
      [curbOffset, 0.04, offset],
      material,
    );
  }

  return area;
}

function addBox(
  parent: THREE.Group,
  size: [number, number, number],
  position: [number, number, number],
  material: THREE.Material,
): void {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.receiveShadow = true;
  parent.add(mesh);
}
