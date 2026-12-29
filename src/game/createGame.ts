import * as THREE from "three";
import { createKart } from "./createKart";
import { createDrivingModel } from "./drivingModel";
import { createTrack } from "./createTrack";

export interface GameInstance {
  dispose: () => void;
}

const CONTROL_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "Space",
]);
const COUNTDOWN_SECONDS = 3;
const GO_MESSAGE_SECONDS = 0.8;

export function createGame(
  container: HTMLElement,
  speedDisplay: HTMLElement,
  driftMeter: HTMLElement,
  driftStatus: HTMLElement,
  progressDisplay: HTMLElement,
  raceTimeDisplay: HTMLElement,
  positionDisplay: HTMLElement,
  countdownDisplay: HTMLElement,
  gameStatusDisplay: HTMLElement,
): GameInstance {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#b7e6ec");

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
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

  const track = createTrack();
  scene.add(track.group);
  const kart = createKart();
  kart.root.position.copy(track.startPosition);
  kart.root.rotation.y = track.startHeading;
  scene.add(kart.root);
  const drivingModel = createDrivingModel();
  const initialCameraOffset = new THREE.Vector3(0, 7.5, 11)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), kart.root.rotation.y);
  camera.position.copy(kart.root.position).add(initialCameraOffset);
  camera.lookAt(kart.root.position.x, 0.3, kart.root.position.z);
  const meterFill = driftMeter.querySelector<HTMLElement>(".drift-meter-fill");
  if (!meterFill) {
    throw new Error("The drift meter fill element was not found.");
  }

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

  let previousFrameTime = 0;
  let countdownRemaining = COUNTDOWN_SECONDS;
  let goMessageRemaining = 0;
  let raceStarted = false;
  let raceElapsedSeconds = 0;
  let animationFrame = 0;
  const renderFrame = (time: number) => {
    animationFrame = window.requestAnimationFrame(renderFrame);
    const deltaTime =
      previousFrameTime === 0
        ? 0
        : Math.min((time - previousFrameTime) / 1000, 0.05);
    previousFrameTime = time;

    if (!raceStarted) {
      countdownRemaining = Math.max(0, countdownRemaining - deltaTime);
      if (countdownRemaining === 0) {
        raceStarted = true;
        goMessageRemaining = GO_MESSAGE_SECONDS;
        countdownDisplay.textContent = "GO!";
        countdownDisplay.dataset.state = "go";
        gameStatusDisplay.textContent = "Race started — good luck!";
      } else {
        countdownDisplay.textContent = Math.ceil(countdownRemaining).toString();
      }
    } else {
      raceElapsedSeconds += deltaTime;
      goMessageRemaining = Math.max(0, goMessageRemaining - deltaTime);
      if (goMessageRemaining === 0) {
        countdownDisplay.hidden = true;
      }
    }

    const steering =
      raceStarted
        ? Number(pressedKeys.has("ArrowRight") || pressedKeys.has("KeyD")) -
          Number(pressedKeys.has("ArrowLeft") || pressedKeys.has("KeyA"))
        : 0;
    const previousPosition = kart.root.position.clone();
    const offRoad = track.confineToRoad(kart.root.position);
    const driving = drivingModel.update(
      {
        throttle:
          raceStarted &&
          (pressedKeys.has("ArrowUp") || pressedKeys.has("KeyW")),
        brake:
          raceStarted &&
          (pressedKeys.has("ArrowDown") || pressedKeys.has("KeyS")),
        steering,
        drift: raceStarted && pressedKeys.has("Space"),
        offRoad,
      },
      deltaTime,
    );

    kart.root.rotation.y += driving.headingDelta;
    const heading = kart.root.rotation.y;
    const forward = new THREE.Vector3(-Math.sin(heading), 0, -Math.cos(heading));
    const right = new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading));
    kart.root.position.addScaledVector(forward, driving.forwardSpeed * deltaTime);
    kart.root.position.addScaledVector(right, driving.lateralSpeed * deltaTime);
    track.confineToRoad(kart.root.position);
    const progress = track.updateProgress(previousPosition, kart.root.position);

    const wheelRotation = (driving.speed * deltaTime) / 0.31;
    for (const wheel of kart.wheels) {
      wheel.rotation.x += wheelRotation;
    }

    const speedRatio = THREE.MathUtils.clamp(driving.speed / 16, 0, 1);
    const chaseCameraOffset = new THREE.Vector3(
      0,
      THREE.MathUtils.lerp(7.5, 9.5, speedRatio),
      THREE.MathUtils.lerp(11, 14, speedRatio),
    )
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), kart.root.rotation.y);
    const targetCameraPosition = kart.root.position
      .clone()
      .add(chaseCameraOffset);
    camera.position.lerp(targetCameraPosition, 1 - Math.exp(-3.5 * deltaTime));
    const cameraLookAhead = new THREE.Vector3(
      -Math.sin(kart.root.rotation.y),
      0,
      -Math.cos(kart.root.rotation.y),
    ).multiplyScalar(2.4 + speedRatio * 1.8);
    camera.lookAt(
      kart.root.position.x + cameraLookAhead.x,
      0.3,
      kart.root.position.z + cameraLookAhead.z,
    );

    speedDisplay.textContent = Math.round(driving.speed * 3.6)
      .toString()
      .padStart(2, "0");
    driftMeter.setAttribute(
      "aria-valuenow",
      Math.round(driving.driftCharge * 100).toString(),
    );
    meterFill.style.transform = `scaleX(${driving.driftCharge})`;
    driftStatus.textContent = driving.boostActive
      ? "BOOST!"
      : driving.driftCharge >= 1
        ? "RELEASE"
        : driving.isDrifting
          ? "DRIFT"
          : "HOLD SPACE + TURN";
    driftStatus.dataset.state = driving.boostActive
      ? "boost"
      : driving.driftCharge >= 1
        ? "ready"
        : driving.isDrifting
          ? "drifting"
          : "idle";
    progressDisplay.textContent = `LAP ${progress.lap}  ·  CHECKPOINT ${progress.nextCheckpoint}/${track.checkpointCount}`;
    raceTimeDisplay.textContent = formatRaceTime(raceElapsedSeconds);
    positionDisplay.textContent = "1ST / 1";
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
      drivingModel.stop();
      disposeScene(scene);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

function formatRaceTime(seconds: number): string {
  const wholeSeconds = Math.floor(seconds);
  const minutes = Math.floor(wholeSeconds / 60)
    .toString()
    .padStart(2, "0");
  const remainingSeconds = (wholeSeconds % 60).toString().padStart(2, "0");
  const centiseconds = Math.floor((seconds - wholeSeconds) * 100)
    .toString()
    .padStart(2, "0");

  return `${minutes}:${remainingSeconds}.${centiseconds}`;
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
