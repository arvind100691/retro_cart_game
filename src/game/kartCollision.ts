import * as THREE from "three";

const KART_COLLISION_RADIUS = 1.05;
const COLLISION_SEPARATION = KART_COLLISION_RADIUS * 2;
const FRONTAL_ALIGNMENT = 0.65;
const SAME_DIRECTION_ALIGNMENT = 0.5;

export interface CollisionKart {
  root: THREE.Group;
  getSpeed: () => number;
  applyFrontImpact: (frontSpeed: number) => void;
  applySideImpact: (steeringDirection: -1 | 1) => void;
  applyDisplacement: (forward: number, lateral: number) => void;
}

export function resolveKartCollisions(karts: readonly CollisionKart[]): void {
  for (let firstIndex = 0; firstIndex < karts.length; firstIndex += 1) {
    const first = karts[firstIndex];
    for (let secondIndex = firstIndex + 1; secondIndex < karts.length; secondIndex += 1) {
      const second = karts[secondIndex];
      const offsetX = first.root.position.x - second.root.position.x;
      const offsetZ = first.root.position.z - second.root.position.z;
      const distance = Math.hypot(offsetX, offsetZ);
      if (distance >= COLLISION_SEPARATION) continue;

      const normal =
        distance > 0.001
          ? new THREE.Vector2(offsetX / distance, offsetZ / distance)
          : new THREE.Vector2(
              -Math.sin(first.root.rotation.y),
              -Math.cos(first.root.rotation.y),
            );
      const separation = COLLISION_SEPARATION - distance + 0.001;
      const firstPush = normal.clone().multiplyScalar(separation * 0.5);
      const secondPush = firstPush.clone().negate();
      first.root.position.x += firstPush.x;
      first.root.position.z += firstPush.y;
      second.root.position.x += secondPush.x;
      second.root.position.z += secondPush.y;

      applyDisplacement(first, firstPush);
      applyDisplacement(second, secondPush);

      const between = new THREE.Vector2(-normal.x, -normal.y);
      const firstForward = getForward(first.root);
      const secondForward = getForward(second.root);
      const sameDirection = firstForward.dot(secondForward) > SAME_DIRECTION_ALIGNMENT;
      const firstAlignment = Math.abs(firstForward.dot(between));
      const secondAlignment = Math.abs(secondForward.dot(between));

      if (
        sameDirection &&
        firstAlignment > FRONTAL_ALIGNMENT &&
        secondAlignment > FRONTAL_ALIGNMENT
      ) {
        const firstIsBehind = firstForward.dot(between) > 0;
        const rear = firstIsBehind ? first : second;
        const front = firstIsBehind ? second : first;
        const rearSpeed = rear.getSpeed();
        const frontSpeed = front.getSpeed();
        const sharedSpeed = Math.max(frontSpeed, (rearSpeed + frontSpeed) / 2);
        rear.applyFrontImpact(sharedSpeed);
        front.applyFrontImpact(sharedSpeed);
      } else {
        first.applySideImpact(getSteeringDirection(first.root, normal));
        second.applySideImpact(getSteeringDirection(second.root, normal.clone().negate()));
      }
    }
  }
}

function applyDisplacement(kart: CollisionKart, displacement: THREE.Vector2): void {
  const forward = getForward(kart.root);
  const right = new THREE.Vector2(Math.cos(kart.root.rotation.y), -Math.sin(kart.root.rotation.y));
  kart.applyDisplacement(forward.dot(displacement), right.dot(displacement));
}

function getForward(root: THREE.Group): THREE.Vector2 {
  return new THREE.Vector2(-Math.sin(root.rotation.y), -Math.cos(root.rotation.y));
}

function getSteeringDirection(
  root: THREE.Group,
  pushDirection: THREE.Vector2,
): -1 | 1 {
  const right = new THREE.Vector2(Math.cos(root.rotation.y), -Math.sin(root.rotation.y));
  return right.dot(pushDirection) >= 0 ? 1 : -1;
}
