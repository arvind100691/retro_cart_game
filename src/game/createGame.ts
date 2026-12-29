import * as THREE from "three";
import { createKart } from "./createKart";
import { createTestArea } from "./createTestArea";

export interface GameInstance {
  dispose: () => void;
}

const MAX_FORWARD_SPEED = 12;
const MAX_REVERSE_SPEED = 4;
const ACCELERATION = 9;
const BRAKING = 16;
const COAST_DRAG = 4;
const TURN_RATE = 2.2;
const ARENA_LIMIT = 12.45;

const CONTROL_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
]);

export function createGame(
  container: HTMLElement,
  speedDisplay: HTMLElement,
): GameInstance {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#b7e6ec");

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  const cameraOffset = new THREE.Vector3(0, 8, 12);
  camera.position.copy(cameraOffset);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.append(renderer.domElement);

  const ambientLight = new THREE.HemisphereLight("#ffffff", "#758b57", 2.2);
  scene.add(ambientLight);

  const sunLight = new THREE.DirectionalLight("#fff2cf", 3);
  sunLight.position.set(-5, 10, 7);
  sunLight.castShadow = true;
  scene.add(sunLight);

  scene.add(createTestArea());

  const kart = createKart();
  kart.root.position.z = 3;
  scene.add(kart.root);

  const pressedKeys = new Set<string>();
  const onKeyDown = (event: KeyboardEvent) => {
    if (CONTROL_KEYS.has(event.code)) {
      event.preventDefault();
      pressedKeys.add(event.code);
    }
  };
  const onKeyUp = (event: KeyboardEvent) => pressedKeys.delete(event.code);
  const onWindowBlur = () => pressedKeys.clear();

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onWindowBlur);

  const resizeObserver = new ResizeObserver(() => {
    const { width, height } = container.getBoundingClientRect();
    if (width === 0 || height === 0) return;

    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  });
  resizeObserver.observe(container);

  let speed = 0;
  let previousFrameTime = 0;
  let animationFrame = 0;
  const renderFrame = (time: number) => {
    animationFrame = window.requestAnimationFrame(renderFrame);
    const deltaTime =
      previousFrameTime === 0
        ? 0
        : Math.min((time - previousFrameTime) / 1000, 0.05);
    previousFrameTime = time;

    const throttle = Number(
      pressedKeys.has("ArrowUp") || pressedKeys.has("KeyW"),
    );
    const braking = Number(
      pressedKeys.has("ArrowDown") || pressedKeys.has("KeyS"),
    );
    const steering =
      Number(pressedKeys.has("ArrowRight") || pressedKeys.has("KeyD")) -
      Number(pressedKeys.has("ArrowLeft") || pressedKeys.has("KeyA"));

    if (throttle > 0) {
      speed = Math.min(MAX_FORWARD_SPEED, speed + ACCELERATION * deltaTime);
    }
    if (braking > 0) {
      speed =
        speed > 0
          ? Math.max(0, speed - BRAKING * deltaTime)
          : Math.max(
              -MAX_REVERSE_SPEED,
              speed - ACCELERATION * 0.65 * deltaTime,
            );
    }
    if (throttle === 0 && braking === 0) {
      speed = approachZero(speed, COAST_DRAG * deltaTime);
    }

    const speedRatio = Math.min(Math.abs(speed) / MAX_FORWARD_SPEED, 1);
    if (Math.abs(speed) > 0.1) {
      kart.root.rotation.y -=
        steering * TURN_RATE * (0.25 + speedRatio * 0.75) *
        Math.sign(speed) *
        deltaTime;
    }

    const forward = new THREE.Vector3(
      -Math.sin(kart.root.rotation.y),
      0,
      -Math.cos(kart.root.rotation.y),
    );
    kart.root.position.addScaledVector(forward, speed * deltaTime);

    if (
      Math.abs(kart.root.position.x) > ARENA_LIMIT ||
      Math.abs(kart.root.position.z) > ARENA_LIMIT
    ) {
      kart.root.position.x = THREE.MathUtils.clamp(
        kart.root.position.x,
        -ARENA_LIMIT,
        ARENA_LIMIT,
      );
      kart.root.position.z = THREE.MathUtils.clamp(
        kart.root.position.z,
        -ARENA_LIMIT,
        ARENA_LIMIT,
      );
      speed = 0;
    }

    const wheelRotation = (speed * deltaTime) / 0.31;
    for (const wheel of kart.wheels) {
      wheel.rotation.x += wheelRotation;
    }

    const targetCameraPosition = kart.root.position.clone().add(cameraOffset);
    camera.position.lerp(targetCameraPosition, 1 - Math.exp(-4 * deltaTime));
    camera.lookAt(kart.root.position.x, 0.3, kart.root.position.z);

    speedDisplay.textContent = Math.round(Math.abs(speed) * 3.6)
      .toString()
      .padStart(2, "0");
    renderer.render(scene, camera);
  };
  renderFrame(performance.now());

  return {
    dispose: () => {
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onWindowBlur);
      resizeObserver.disconnect();
      disposeScene(scene);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

function approachZero(value: number, amount: number): number {
  if (value > 0) return Math.max(0, value - amount);
  return Math.min(0, value + amount);
}

function disposeScene(scene: THREE.Scene): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  scene.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      geometries.add(object.geometry);
      const meshMaterials = Array.isArray(object.material)
        ? object.material
        : [object.material];
      for (const material of meshMaterials) {
        materials.add(material);
      }
    }
  });

  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
}
