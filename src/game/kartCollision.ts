import * as THREE from "three";

const KART_COLLISION_RADIUS = 1.05;
const COLLISION_SEPARATION = KART_COLLISION_RADIUS * 2;

export function resolvePlayerCollisions(
  player: THREE.Group,
  opponents: readonly THREE.Group[],
): Set<THREE.Group> {
  const collidingOpponents = new Set<THREE.Group>();

  for (const opponent of opponents) {
    const offsetX = player.position.x - opponent.position.x;
    const offsetZ = player.position.z - opponent.position.z;
    const distance = Math.hypot(offsetX, offsetZ);
    if (distance >= COLLISION_SEPARATION) continue;

    const normal =
      distance > 0.001
        ? new THREE.Vector2(offsetX / distance, offsetZ / distance)
        : new THREE.Vector2(
            -Math.sin(player.rotation.y),
            -Math.cos(player.rotation.y),
          );
    const separation = COLLISION_SEPARATION - distance + 0.001;
    player.position.x += normal.x * separation;
    player.position.z += normal.y * separation;
    collidingOpponents.add(opponent);
  }

  return collidingOpponents;
}
