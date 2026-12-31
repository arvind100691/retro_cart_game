import {
  SURFACE_SPEED_MULTIPLIERS,
  type TrackSurface,
} from "./createTrack";

export interface DrivingInput {
  throttle: boolean;
  brake: boolean;
  steering: number;
  drift: boolean;
  offRoad: boolean;
  surface: TrackSurface;
}

export interface DrivingFrame {
  forwardSpeed: number;
  lateralSpeed: number;
  speed: number;
  driftCharge: number;
  isDrifting: boolean;
  boostActive: boolean;
  headingDelta: number;
  steering: number;
}

export interface DrivingModel {
  update: (input: DrivingInput, deltaTime: number) => DrivingFrame;
  getSpeed: () => number;
  applyFrontImpact: (frontSpeed: number) => void;
  applySideImpact: (steeringDirection: -1 | 1) => void;
  stop: () => void;
}

const MAX_FORWARD_SPEED = 12;
const MAX_REVERSE_SPEED = 4;
const BOOST_SPEED = 16;
const MAX_OFFROAD_SPEED = 4;
const ACCELERATION = 9;
const BOOST_ACCELERATION = 13;
const BRAKING = 16;
const COAST_DRAG = 4;
const TURN_RATE = 1;
const DRIFT_TURN_MULTIPLIER = 1.3;
const DRIFT_TRACTION = 2.4;
const GRIP_TRACTION = 9;
const DRIFT_CHARGE_SECONDS = 1.15;
const BOOST_DURATION = 1.25;
const MIN_DRIFT_SPEED = 2.5;

export function createDrivingModel(): DrivingModel {
  let forwardSpeed = 0;
  let lateralSpeed = 0;
  let driftCharge = 0;
  let boostRemaining = 0;
  let driftWasHeld = false;
  let collisionSteering = 0;

  const stop = () => {
    forwardSpeed = 0;
    lateralSpeed = 0;
    driftCharge = 0;
    boostRemaining = 0;
    driftWasHeld = false;
    collisionSteering = 0;
  };

  return {
    stop,
    getSpeed: () => Math.hypot(forwardSpeed, lateralSpeed),
    applyFrontImpact: (frontSpeed) => {
      forwardSpeed = Math.max(0, frontSpeed);
      lateralSpeed = 0;
    },
    applySideImpact: (steeringDirection) => {
      collisionSteering = Math.max(
        -1.5,
        Math.min(1.5, collisionSteering + steeringDirection * 1.1),
      );
    },
    update: (input, deltaTime) => {
      const dt = Math.max(0, Math.min(deltaTime, 0.05));
      const steering = Math.max(
        -1.75,
        Math.min(1.75, input.steering + collisionSteering),
      );
      collisionSteering *= Math.exp(-4 * dt);
      const drifting =
        input.drift &&
        !input.offRoad &&
        Math.abs(forwardSpeed) >= MIN_DRIFT_SPEED &&
        steering !== 0;
      const surfaceSpeed = SURFACE_SPEED_MULTIPLIERS[input.surface];
      const surfaceGrip =
        input.surface === "water"
          ? 0.42
          : input.surface === "grass"
            ? 0.58
            : input.surface === "gravel"
              ? 0.76
              : 1;
      const speedRatio = Math.min(
        Math.abs(forwardSpeed) / (MAX_FORWARD_SPEED * surfaceSpeed),
        1,
      );

      if (drifting) {
        driftCharge = Math.min(
          1,
          driftCharge + dt * (0.7 + speedRatio * 0.3) / DRIFT_CHARGE_SECONDS,
        );
      }

      let boostActivated = false;
      if (driftWasHeld && !input.drift) {
        if (driftCharge >= 1) {
          boostRemaining = BOOST_DURATION;
          boostActivated = true;
        }
        driftCharge = 0;
      } else if (!input.drift && !drifting) {
        driftCharge = Math.max(0, driftCharge - dt * 1.4);
      }
      driftWasHeld = input.drift;

      boostRemaining = Math.max(0, boostRemaining - dt);

      if (input.throttle) {
        const speedLimit = input.offRoad
          ? MAX_OFFROAD_SPEED
          : boostRemaining > 0
            ? BOOST_SPEED * surfaceSpeed
            : MAX_FORWARD_SPEED * surfaceSpeed;
        if (forwardSpeed > speedLimit) {
          forwardSpeed = Math.max(
            speedLimit,
            forwardSpeed - (input.offRoad ? 12 : COAST_DRAG) * dt,
          );
        } else {
          forwardSpeed = Math.min(
            speedLimit,
            forwardSpeed +
              ((input.offRoad
                ? ACCELERATION * 0.4
                : ACCELERATION * surfaceSpeed) +
                (boostRemaining > 0
                  ? BOOST_ACCELERATION * surfaceSpeed
                  : 0)) *
                dt,
          );
        }
      }
      if (input.brake) {
        forwardSpeed =
          forwardSpeed > 0
            ? Math.max(0, forwardSpeed - BRAKING * dt)
            : Math.max(
                -MAX_REVERSE_SPEED,
                forwardSpeed - ACCELERATION * 0.65 * dt,
              );
      }
      if (!input.throttle && !input.brake) {
        forwardSpeed = approachZero(
          forwardSpeed,
          (input.offRoad ? 12 : COAST_DRAG) * dt,
        );
      }

      const currentSpeedRatio = Math.min(
        Math.abs(forwardSpeed) / MAX_FORWARD_SPEED,
        1,
      );
      if (drifting) {
        lateralSpeed +=
          -steering * Math.abs(forwardSpeed) * 0.42 * dt;
      }
      lateralSpeed = Math.max(-5, Math.min(5, lateralSpeed));
      lateralSpeed = approachZero(
        lateralSpeed,
        (drifting
          ? DRIFT_TRACTION * surfaceGrip
          : GRIP_TRACTION *
            surfaceGrip *
            (1 - currentSpeedRatio * 0.25)) *
          dt,
      );

      const turnMultiplier = drifting ? DRIFT_TURN_MULTIPLIER : 1;
      const headingDelta =
        Math.abs(forwardSpeed) > 0.1
          ? -steering *
            TURN_RATE *
            (0.25 + currentSpeedRatio * 0.75) *
            Math.sign(forwardSpeed) *
            turnMultiplier *
            dt
          : 0;

      return {
        forwardSpeed,
        lateralSpeed,
        speed: Math.hypot(forwardSpeed, lateralSpeed),
        driftCharge,
        isDrifting: drifting,
        boostActive: boostRemaining > 0 || boostActivated,
        headingDelta,
        steering,
      };
    },
  };
}

function approachZero(value: number, amount: number): number {
  if (value > 0) return Math.max(0, value - amount);
  return Math.min(0, value + amount);
}
