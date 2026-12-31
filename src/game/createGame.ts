import * as THREE from "three";
import { createKart } from "./createKart";
import { createDrivingModel } from "./drivingModel";
import {
  resolveKartCollisions,
  type CollisionKart,
} from "./kartCollision";
import { createOpponents } from "./createOpponents";
import { createRaceAudio, type RaceAudio } from "./raceAudio";
import { createTrack, type TrackId } from "./createTrack";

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
const RACE_LAPS = 3;

type ActiveRaceState = "countdown" | "racing";
type RaceState = ActiveRaceState | "paused" | "finished";

export function createGame(
  container: HTMLElement,
  speedDisplay: HTMLElement,
  roadSurfaceDisplay: HTMLElement,
  driftMeter: HTMLElement,
  driftStatus: HTMLElement,
  progressDisplay: HTMLElement,
  raceTimeDisplay: HTMLElement,
  positionDisplay: HTMLElement,
  countdownDisplay: HTMLElement,
  gameStatusDisplay: HTMLElement,
  resultsOverlay: HTMLElement,
  resultTimeDisplay: HTMLElement,
  bestLapDisplay: HTMLElement,
  lapTimesDisplay: HTMLOListElement,
  restartButton: HTMLButtonElement,
  resultPlaceDisplay: HTMLElement,
  minimapTrack: SVGPathElement,
  minimapStartFinish: SVGGElement,
  minimapOpponents: SVGGElement,
  minimapPlayer: SVGCircleElement,
  trackSelector: HTMLElement,
  raceMenuButton: HTMLButtonElement,
  raceMenuPanel: HTMLElement,
  menuRestart: HTMLButtonElement,
  menuSelectTrack: HTMLButtonElement,
  menuTracks: HTMLElement,
): GameInstance {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#b7e6ec");
  let raceAudio: RaceAudio | undefined;
  const enableRaceAudio = (): Promise<void> => {
    raceAudio ??= createRaceAudio();
    return raceAudio.unlock();
  };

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

  let track = createTrack();
  scene.add(track.group);
  minimapTrack.setAttribute("d", track.minimapPath);
  const startFinishPosition = track.getMinimapPosition(track.startPosition);
  minimapStartFinish.setAttribute(
    "transform",
    `translate(${startFinishPosition.x.toFixed(2)} ${startFinishPosition.y.toFixed(2)})`,
  );
  const kart = createKart();
  kart.root.position.copy(track.startPosition);
  kart.root.rotation.y = track.startHeading;
  scene.add(kart.root);
  let opponents = createOpponents(track, scene);
  const opponentMarkers = opponents.racers.map((_, index) => {
    const marker = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "circle",
    );
    marker.classList.add("minimap-opponent", `minimap-opponent-${index + 1}`);
    marker.setAttribute("r", "2.2");
    marker.setAttribute("aria-label", `Opponent ${index + 1}`);
    minimapOpponents.append(marker);
    return marker;
  });
  const drivingModel = createDrivingModel();
  const playerCollisionKart: CollisionKart = {
    root: kart.root,
    getSpeed: drivingModel.getSpeed,
    applyFrontImpact: drivingModel.applyFrontImpact,
    applySideImpact: drivingModel.applySideImpact,
    applyDisplacement: () => {},
  };
  const initialCameraOffset = new THREE.Vector3(0, 7.5, 11)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), kart.root.rotation.y);
  camera.position.copy(kart.root.position).add(initialCameraOffset);
  camera.lookAt(kart.root.position.x, 0.3, kart.root.position.z);
  const meterFill = driftMeter.querySelector<HTMLElement>(".drift-meter-fill");
  const speedometer = speedDisplay.closest<HTMLElement>(".speedometer");
  const speedNeedle = container.querySelector<SVGGElement>("[data-speed-needle]");
  const setAnalogSpeed = (speedKmh: number) => {
    const angle = -120 + THREE.MathUtils.clamp(speedKmh / 160, 0, 1) * 240;
    speedNeedle?.setAttribute("transform", `rotate(${angle.toFixed(1)} 50 56)`);
    speedometer?.style.setProperty("--speed-angle", `${angle.toFixed(1)}deg`);
  };
  if (!meterFill) {
    throw new Error("The drift meter fill element was not found.");
  }

  const pressedKeys = new Set<string>();
  const activeTouchPointers = new Map<
    number,
    { control: string; button: HTMLButtonElement }
  >();
  const activeTouchCounts = new Map<string, number>();
  const touchControlButtons = Array.from(
    container.querySelectorAll<HTMLButtonElement>("[data-game-control]"),
  );
  const isControlPressed = (...codes: string[]) =>
    codes.some(
      (code) =>
        pressedKeys.has(code) || (activeTouchCounts.get(code) ?? 0) > 0,
    );
  let wasDrifting = false;
  let wasBoosting = false;
  let lastCountdownValue = COUNTDOWN_SECONDS + 1;
  const onTouchPointerDown = (event: PointerEvent) => {
    if (raceState === "paused") return;
    const button = event.currentTarget;
    if (!(button instanceof HTMLButtonElement)) return;
    const control = button.dataset.gameControl;
    if (!control || !CONTROL_KEYS.has(control)) return;

    event.preventDefault();
    if (activeTouchPointers.has(event.pointerId)) return;
    button.setPointerCapture(event.pointerId);
    activeTouchPointers.set(event.pointerId, { control, button });
    activeTouchCounts.set(
      control,
      (activeTouchCounts.get(control) ?? 0) + 1,
    );
    button.classList.add("is-pressed");
    button.setAttribute("aria-pressed", "true");
    void enableRaceAudio().catch((error: unknown) => {
      console.error("Unable to enable race audio.", error);
    });
  };
  const onTouchPointerRelease = (event: PointerEvent) => {
    const activePointer = activeTouchPointers.get(event.pointerId);
    if (!activePointer) return;

    activeTouchPointers.delete(event.pointerId);
    const remainingCount = (activeTouchCounts.get(activePointer.control) ?? 1) - 1;
    if (remainingCount === 0) {
      activeTouchCounts.delete(activePointer.control);
    } else {
      activeTouchCounts.set(activePointer.control, remainingCount);
    }

    const buttonStillPressed = Array.from(activeTouchPointers.values()).some(
      (pointer) => pointer.button === activePointer.button,
    );
    if (!buttonStillPressed) {
      activePointer.button.classList.remove("is-pressed");
      activePointer.button.setAttribute("aria-pressed", "false");
    }
  };
  const releaseAllTouchPointers = () => {
    activeTouchPointers.clear();
    activeTouchCounts.clear();
    for (const button of touchControlButtons) {
      button.classList.remove("is-pressed");
      button.setAttribute("aria-pressed", "false");
    }
  };
  const onKeyDown = (event: KeyboardEvent) => {
    void enableRaceAudio().catch((error: unknown) => {
      console.error("Unable to enable race audio.", error);
    });
    if (CONTROL_KEYS.has(event.code)) {
      event.preventDefault();
      if (raceState !== "paused") pressedKeys.add(event.code);
    }
  };
  const onKeyUp = (event: KeyboardEvent) => pressedKeys.delete(event.code);
  const onWindowBlur = () => {
    pressedKeys.clear();
    releaseAllTouchPointers();
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onWindowBlur);
  for (const button of touchControlButtons) {
    button.addEventListener("pointerdown", onTouchPointerDown);
    button.addEventListener("pointerup", onTouchPointerRelease);
    button.addEventListener("pointercancel", onTouchPointerRelease);
    button.addEventListener("lostpointercapture", onTouchPointerRelease);
  }

  const resizeObserver = new ResizeObserver(() => {
    const { width, height } = container.getBoundingClientRect();
    if (width === 0 || height === 0) return;

    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  });
  resizeObserver.observe(container);

  let previousFrameTime = 0;
  let raceState: RaceState = "countdown";
  let pausedRaceState: ActiveRaceState = "countdown";
  let countdownRemaining = COUNTDOWN_SECONDS;
  let goMessageRemaining = 0;
  let raceElapsedSeconds = 0;
  let lapStartedAt = 0;
  let bestLapSeconds = Number.POSITIVE_INFINITY;
  const lapTimes: number[] = [];
  let progress = track.resetProgress();
  let animationFrame = 0;

  const restartRace = () => {
    void enableRaceAudio().catch((error: unknown) => {
      console.error("Unable to enable race audio.", error);
    });
    pressedKeys.clear();
    raceState = "countdown";
    countdownRemaining = COUNTDOWN_SECONDS;
    goMessageRemaining = 0;
    raceElapsedSeconds = 0;
    lapStartedAt = 0;
    bestLapSeconds = Number.POSITIVE_INFINITY;
    lapTimes.length = 0;
    progress = track.resetProgress();
    opponents.reset();
    releaseAllTouchPointers();
    wasDrifting = false;
    wasBoosting = false;
    lastCountdownValue = COUNTDOWN_SECONDS + 1;
    kart.root.position.copy(track.startPosition);
    kart.root.rotation.y = track.startHeading;
    for (const pivot of kart.frontWheelPivots) pivot.rotation.y = 0;
    kart.steeringWheel.rotation.z = 0;
    kart.driver.rotation.y = 0;
    drivingModel.stop();
    for (const wheel of kart.wheels) wheel.rotation.x = 0;
    camera.position
      .copy(kart.root.position)
      .add(
        initialCameraOffset
          .clone()
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), track.startHeading),
      );
    camera.lookAt(kart.root.position.x, 0.3, kart.root.position.z);
    speedDisplay.textContent = "00";
    setAnalogSpeed(0);
    resultPlaceDisplay.textContent = "1ST PLACE";
    resultPlaceDisplay.dataset.place = "first";
    roadSurfaceDisplay.textContent = "ASPHALT";
    driftMeter.setAttribute("aria-valuenow", "0");
    meterFill.style.transform = "scaleX(0)";
    driftStatus.textContent = "HOLD SPACE + TURN";
    driftStatus.dataset.state = "idle";
    progressDisplay.textContent = `1/${RACE_LAPS}`;
    raceTimeDisplay.textContent = formatRaceTime(0);
    positionDisplay.textContent = "1ST / 1";
    countdownDisplay.hidden = false;
    countdownDisplay.dataset.state = "countdown";
    countdownDisplay.textContent = COUNTDOWN_SECONDS.toString();
    resultsOverlay.hidden = true;
    gameStatusDisplay.textContent =
      "Follow the loop and cross each checkpoint in order.";
  };

  const selectTrack = (trackId: TrackId) => {
    if (raceState === "racing") {
      return;
    }
    if (track.id === trackId) {
      return;
    }

    scene.remove(track.group);
    for (const opponent of opponents.racers) {
      scene.remove(opponent.kart.root);
    }

    track = createTrack(trackId);
    scene.add(track.group);
    opponents = createOpponents(track, scene);
    minimapTrack.setAttribute("d", track.minimapPath);
    const startFinishPosition = track.getMinimapPosition(track.startPosition);
    minimapStartFinish.setAttribute(
      "transform",
      `translate(${startFinishPosition.x.toFixed(2)} ${startFinishPosition.y.toFixed(2)})`,
    );
    scene.background = new THREE.Color(
      trackId === "sunset-canyon" ? "#efb46f" : "#b7e6ec",
    );
    gameStatusDisplay.textContent =
      `${track.name} selected — follow the loop and cross each checkpoint.`;
    for (const button of trackSelector.querySelectorAll<HTMLButtonElement>("[data-track-id]")) {
      button.setAttribute("aria-pressed", String(button.dataset.trackId === trackId));
    }
    restartRace();
    closeRaceMenu();
  };

  const trackButtons = Array.from(
    trackSelector.querySelectorAll<HTMLButtonElement>("[data-track-id]"),
  );
  const onTrackButtonClick = (button: HTMLButtonElement) => () => {
    const trackId = button.dataset.trackId;
    if (trackId === "lakeside" || trackId === "sunset-canyon") {
      selectTrack(trackId);
    }
  };
  const trackButtonHandlers = trackButtons.map((button) => {
    const handler = onTrackButtonClick(button);
    button.addEventListener("click", handler);
    return { button, handler };
  });

  const closeRaceMenu = () => {
    raceMenuPanel.hidden = true;
    raceMenuButton.setAttribute("aria-expanded", "false");
    menuTracks.hidden = true;
    menuSelectTrack.setAttribute("aria-expanded", "false");
    if (raceState === "paused") {
      raceState = pausedRaceState;
    }
  };
  const onRaceMenuButtonClick = () => {
    const opening = raceMenuPanel.hidden;
    raceMenuPanel.hidden = !opening;
    raceMenuButton.setAttribute("aria-expanded", String(opening));
    if (opening) {
      if (raceState === "countdown" || raceState === "racing") {
        pausedRaceState = raceState;
        raceState = "paused";
        pressedKeys.clear();
        releaseAllTouchPointers();
        raceAudio?.updateEngine(0, false, false);
      }
    } else {
      closeRaceMenu();
    }
  };
  const onMenuRestartClick = () => {
    closeRaceMenu();
    restartRace();
  };
  const onMenuSelectTrackClick = () => {
    const opening = menuTracks.hidden;
    menuTracks.hidden = !opening;
    menuSelectTrack.setAttribute("aria-expanded", String(opening));
  };
  const menuTrackButtons = Array.from(
    menuTracks.querySelectorAll<HTMLButtonElement>("[data-menu-track-id]"),
  );
  const menuTrackHandlers = menuTrackButtons.map((button) => {
    const handler = () => {
      const trackId = button.dataset.menuTrackId;
      if (trackId === "lakeside" || trackId === "sunset-canyon") {
        selectTrack(trackId);
      }
      closeRaceMenu();
    };
    button.addEventListener("click", handler);
    return { button, handler };
  });
  raceMenuButton.addEventListener("click", onRaceMenuButtonClick);
  menuRestart.addEventListener("click", onMenuRestartClick);
  menuSelectTrack.addEventListener("click", onMenuSelectTrackClick);

  const getPlayerPlace = () => {
    const playerRaceDistance =
      (progress.completedLaps + track.getCourseProgress(kart.root.position)) *
      track.courseLength;
    return 1 + opponents.racers.filter((opponent) =>
      opponent.distance > playerRaceDistance
    ).length;
  };

  const finishRace = (place: number) => {
    raceState = "finished";
    raceAudio?.playFinish();
    drivingModel.stop();
    speedDisplay.textContent = "00";
    setAnalogSpeed(0);
    driftMeter.setAttribute("aria-valuenow", "0");
    meterFill.style.transform = "scaleX(0)";
    driftStatus.textContent = "FINISHED";
    driftStatus.dataset.state = "ready";
    countdownDisplay.hidden = true;
    gameStatusDisplay.textContent = `Race complete — ${place}${getOrdinalSuffix(place)} place!`;
    resultPlaceDisplay.textContent = `${place}${getOrdinalSuffix(place)} PLACE`;
    resultPlaceDisplay.dataset.place =
      place === 1 ? "first" : place === 2 ? "second" : place === 3 ? "third" : "other";
    resultTimeDisplay.textContent = formatRaceTime(raceElapsedSeconds);
    bestLapDisplay.textContent = formatRaceTime(bestLapSeconds);
    lapTimesDisplay.replaceChildren(
      ...lapTimes.map((lapTime, index) => {
        const row = document.createElement("li");
        row.textContent = `Lap ${index + 1} — ${formatRaceTime(lapTime)}`;
        return row;
      }),
    );
    resultsOverlay.hidden = false;
    restartButton.focus();
  };

  const onRestartButtonClick = () => restartRace();
  const onRestartKeyDown = (event: KeyboardEvent) => {
    if (
      raceState === "finished" &&
      (event.code === "KeyR" || event.code === "Enter")
    ) {
      event.preventDefault();
      restartRace();
    }
  };
  const renderFrame = (time: number) => {
    animationFrame = window.requestAnimationFrame(renderFrame);
    const deltaTime =
      previousFrameTime === 0
        ? 0
        : Math.min((time - previousFrameTime) / 1000, 0.05);
    previousFrameTime = time;

    if (raceState === "paused") {
      raceAudio?.updateEngine(0, false, false);
      renderer.render(scene, camera);
      return;
    }

    if (raceState === "countdown") {
      countdownRemaining = Math.max(0, countdownRemaining - deltaTime);
      const countdownValue = Math.ceil(countdownRemaining);
      if (countdownValue > 0 && countdownValue < lastCountdownValue) {
        raceAudio?.playCountdown(false);
        lastCountdownValue = countdownValue;
      }
      if (countdownRemaining === 0) {
        raceState = "racing";
        raceAudio?.playCountdown(true);
        goMessageRemaining = GO_MESSAGE_SECONDS;
        lapStartedAt = 0;
        countdownDisplay.textContent = "GO!";
        countdownDisplay.dataset.state = "go";
        gameStatusDisplay.textContent = "Race started — good luck!";
      } else {
        countdownDisplay.textContent = Math.ceil(countdownRemaining).toString();
      }
    } else if (raceState === "racing") {
      raceElapsedSeconds += deltaTime;
      goMessageRemaining = Math.max(0, goMessageRemaining - deltaTime);
      if (goMessageRemaining === 0) {
        countdownDisplay.hidden = true;
      }
    }

    const steering =
      raceState === "racing"
        ? Number(isControlPressed("ArrowRight", "KeyD")) -
          Number(isControlPressed("ArrowLeft", "KeyA"))
        : 0;
    const previousPosition = kart.root.position.clone();
    const offRoad = track.confineToRoad(kart.root.position);
    const roadSurface = track.getRoadSurface(kart.root.position);
    roadSurfaceDisplay.textContent = roadSurface.toUpperCase();
    const driving = drivingModel.update(
      {
        throttle:
          raceState === "racing" &&
          isControlPressed("ArrowUp", "KeyW"),
        brake:
          raceState === "racing" &&
          isControlPressed("ArrowDown", "KeyS"),
        steering,
        drift: raceState === "racing" && isControlPressed("Space"),
        offRoad,
        surface: roadSurface,
      },
      deltaTime,
    );
    if (driving.isDrifting && !wasDrifting) raceAudio?.playDrift();
    if (driving.boostActive && !wasBoosting) raceAudio?.playBoost();
    const steeringAmount = THREE.MathUtils.clamp(driving.steering, -1, 1);
    for (const pivot of kart.frontWheelPivots) {
      pivot.rotation.y = THREE.MathUtils.damp(
        pivot.rotation.y,
        -steeringAmount * 0.45,
        14,
        deltaTime,
      );
    }
    kart.steeringWheel.rotation.z = THREE.MathUtils.damp(
      kart.steeringWheel.rotation.z,
      -steeringAmount * 0.65,
      12,
      deltaTime,
    );
    kart.driver.rotation.y = THREE.MathUtils.damp(
      kart.driver.rotation.y,
      -steeringAmount * 0.1,
      8,
      deltaTime,
    );
    wasDrifting = driving.isDrifting;
    wasBoosting = driving.boostActive;
    raceAudio?.updateEngine(
      driving.speed,
      isControlPressed("ArrowUp", "KeyW"),
      raceState === "racing",
    );

    kart.root.rotation.y += driving.headingDelta;
    const heading = kart.root.rotation.y;
    const forward = new THREE.Vector3(-Math.sin(heading), 0, -Math.cos(heading));
    const right = new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading));
    kart.root.position.addScaledVector(forward, driving.forwardSpeed * deltaTime);
    kart.root.position.addScaledVector(right, driving.lateralSpeed * deltaTime);
    track.confineToRoad(kart.root.position);
    if (raceState === "racing") {
      opponents.update(deltaTime, true);
      resolveKartCollisions([playerCollisionKart, ...opponents.collisionKarts]);
    }
    track.confineToRoad(kart.root.position);
    if (raceState === "racing") {
      progress = track.updateProgress(previousPosition, kart.root.position);
      if (progress.completedLap) {
        const lapTime = raceElapsedSeconds - lapStartedAt;
        lapTimes.push(lapTime);
        bestLapSeconds = Math.min(bestLapSeconds, lapTime);
        lapStartedAt = raceElapsedSeconds;
        if (progress.completedLaps >= RACE_LAPS) finishRace(getPlayerPlace());
      }
    }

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

    if (raceState === "finished") {
      speedDisplay.textContent = "00";
      setAnalogSpeed(0);
      driftMeter.setAttribute("aria-valuenow", "0");
      meterFill.style.transform = "scaleX(0)";
      driftStatus.textContent = "FINISHED";
      driftStatus.dataset.state = "ready";
    } else {
      const speedKmh = Math.round(driving.speed * 3.6);
      speedDisplay.textContent = speedKmh.toString().padStart(2, "0");
      setAnalogSpeed(speedKmh);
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
    }
    progressDisplay.textContent =
      raceState === "finished"
        ? `${RACE_LAPS}/${RACE_LAPS} · FINISHED`
        : `${Math.min(progress.completedLaps + 1, RACE_LAPS)}/${RACE_LAPS}`;
    raceTimeDisplay.textContent = formatRaceTime(raceElapsedSeconds);
    const playerRaceDistance =
      (progress.completedLaps + track.getCourseProgress(kart.root.position)) *
      track.courseLength;
    const place =
      1 +
      opponents.racers.filter((opponent) => opponent.distance > playerRaceDistance)
        .length;
    positionDisplay.textContent = `${place}${getOrdinalSuffix(place)} / ${opponents.racers.length + 1}`;
    const mapPosition = track.getMinimapPosition(kart.root.position);
    minimapPlayer.setAttribute("cx", mapPosition.x.toFixed(2));
    minimapPlayer.setAttribute("cy", mapPosition.y.toFixed(2));
    opponents.racers.forEach((opponent, index) => {
      const opponentPosition = track.getMinimapPosition(opponent.kart.root.position);
      opponentMarkers[index].setAttribute("cx", opponentPosition.x.toFixed(2));
      opponentMarkers[index].setAttribute("cy", opponentPosition.y.toFixed(2));
    });
    renderer.render(scene, camera);
  };
  window.addEventListener("keydown", onRestartKeyDown);
  restartButton.addEventListener("click", onRestartButtonClick);
  const touchPointerEvents = [
    "pointerdown",
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ] as const;
  renderFrame(performance.now());

  return {
    dispose: () => {
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keydown", onRestartKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onWindowBlur);
      restartButton.removeEventListener("click", onRestartButtonClick);
      for (const { button, handler } of trackButtonHandlers) {
        button.removeEventListener("click", handler);
      }
      for (const { button, handler } of menuTrackHandlers) {
        button.removeEventListener("click", handler);
      }
      raceMenuButton.removeEventListener("click", onRaceMenuButtonClick);
      menuRestart.removeEventListener("click", onMenuRestartClick);
      menuSelectTrack.removeEventListener("click", onMenuSelectTrackClick);
      for (const button of touchControlButtons) {
        for (const eventName of touchPointerEvents) {
          button.removeEventListener(
            eventName,
            eventName === "pointerdown"
              ? onTouchPointerDown
              : onTouchPointerRelease,
          );
        }
      }
      resizeObserver.disconnect();
      drivingModel.stop();
      raceAudio?.dispose();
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

function getOrdinalSuffix(position: number): string {
  const lastTwoDigits = position % 100;
  if (lastTwoDigits >= 11 && lastTwoDigits <= 13) return "TH";

  switch (position % 10) {
    case 1:
      return "ST";
    case 2:
      return "ND";
    case 3:
      return "RD";
    default:
      return "TH";
  }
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
