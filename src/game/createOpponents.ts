import * as THREE from "three";
import { createKart, type Kart } from "./createKart";
import {
  SURFACE_SPEED_MULTIPLIERS,
  type Track,
} from "./createTrack";
import type { CollisionKart } from "./kartCollision";

const OPPONENTS = [
  { bodyColor: "#4b8fc1", accentColor: "#d8edf2", speed: 9.4, lane: -1.2 },
  { bodyColor: "#72a84a", accentColor: "#f6c64a", speed: 10.2, lane: 1.2 },
  { bodyColor: "#9b69b0", accentColor: "#f3a65b", speed: 11, lane: 0 },
] as const;
const STARTING_GAP = 3.8;
const PASSING_DISTANCE = 4.5;
const PASSING_OFFSET = 1.5;
const RECOVERY_DISTANCE = 2.5;

interface Opponent {
  kart: Kart;
  distance: number;
  speed: number;
  baseSpeed: number;
  baseLane: number;
  lane: number;
  collisionLaneOffset: number;
}

export interface OpponentRace {
  racers: readonly Opponent[];
  collisionKarts: readonly CollisionKart[];
  reset: () => void;
  update: (deltaTime: number, racing: boolean) => void;
}

export function createOpponents(track: Track, scene: THREE.Scene): OpponentRace {
  const racers: Opponent[] = OPPONENTS.map((spec, index) => {
    const kart = createKart({
      bodyColor: spec.bodyColor,
      accentColor: spec.accentColor,
    });
    const distance = STARTING_GAP * (index + 1);
    const point = track.getCoursePoint(distance / track.courseLength, spec.lane);
    kart.root.position.copy(point.position);
    kart.root.rotation.y = point.heading;
    scene.add(kart.root);
    return {
      kart,
      distance,
      speed: spec.speed,
      baseSpeed: spec.speed,
      baseLane: spec.lane,
      lane: spec.lane,
      collisionLaneOffset: 0,
    };
  });

  const collisionKarts: CollisionKart[] = racers.map((racer) => ({
    root: racer.kart.root,
    getSpeed: () =>
      racer.speed *
      SURFACE_SPEED_MULTIPLIERS[track.getRoadSurface(racer.kart.root.position)],
    applyFrontImpact: (frontSpeed) => {
      const surfaceMultiplier =
        SURFACE_SPEED_MULTIPLIERS[track.getRoadSurface(racer.kart.root.position)];
      racer.speed = frontSpeed / surfaceMultiplier;
    },
    applySideImpact: (steeringDirection) => {
      racer.collisionLaneOffset = THREE.MathUtils.clamp(
        racer.collisionLaneOffset + steeringDirection * 0.35,
        -2,
        2,
      );
    },
    applyDisplacement: (forward, lateral) => {
      racer.distance += forward;
      racer.collisionLaneOffset = THREE.MathUtils.clamp(
        racer.collisionLaneOffset + lateral,
        -2,
        2,
      );
    },
  }));

  const reset = () => {
    racers.forEach((racer, index) => {
      racer.distance = STARTING_GAP * (index + 1);
      racer.speed = racer.baseSpeed;
      racer.lane = racer.baseLane;
      racer.collisionLaneOffset = 0;
      const point = track.getCoursePoint(
        racer.distance / track.courseLength,
        racer.lane,
      );
      racer.kart.root.position.copy(point.position);
      racer.kart.root.rotation.y = point.heading;
      for (const wheel of racer.kart.wheels) wheel.rotation.x = 0;
    });
  };

  const update = (deltaTime: number, racing: boolean) => {
    if (!racing) return;
    const dt = Math.min(deltaTime, 0.05);

    racers.forEach((racer, index) => {
      racer.speed = THREE.MathUtils.damp(
        racer.speed,
        racer.baseSpeed,
        0.8,
        dt,
      );
      racer.collisionLaneOffset = THREE.MathUtils.damp(
        racer.collisionLaneOffset,
        0,
        1.4,
        dt,
      );
      const approachingTraffic = racers.some((other, otherIndex) => {
        if (otherIndex === index) return false;
        const ahead = other.distance - racer.distance;
        const wrappedAhead = ((ahead % track.courseLength) + track.courseLength) %
          track.courseLength;
        return wrappedAhead > 0 && wrappedAhead < PASSING_DISTANCE;
      });
      const passingLane =
        (index % 2 === 0 ? -1 : 1) * PASSING_OFFSET;
      racer.lane = THREE.MathUtils.damp(
        racer.lane,
        (approachingTraffic ? passingLane : racer.baseLane) +
          racer.collisionLaneOffset,
        2.5,
        dt,
      );

      const expectedPoint = track.getCoursePoint(
        racer.distance / track.courseLength,
        racer.lane,
      );
      if (racer.kart.root.position.distanceTo(expectedPoint.position) > 3) {
        racer.distance += RECOVERY_DISTANCE;
      }

      const surface = track.getRoadSurface(racer.kart.root.position);
      racer.distance += racer.speed * SURFACE_SPEED_MULTIPLIERS[surface] * dt;

      const point = track.getCoursePoint(
        racer.distance / track.courseLength,
        racer.lane,
      );
      racer.kart.root.position.copy(point.position);
      racer.kart.root.rotation.y = point.heading;
      const wheelRotation = (racer.speed * dt) / 0.31;
      for (const wheel of racer.kart.wheels) {
        wheel.rotation.x += wheelRotation;
      }
    });
  };

  return { racers, collisionKarts, reset, update };
}
