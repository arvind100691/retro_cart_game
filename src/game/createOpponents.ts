import * as THREE from "three";
import { createKart, type Kart } from "./createKart";
import {
  SURFACE_SPEED_MULTIPLIERS,
  type Track,
} from "./createTrack";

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
  baseLane: number;
  lane: number;
}

export interface OpponentRace {
  racers: readonly Opponent[];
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
      baseLane: spec.lane,
      lane: spec.lane,
    };
  });

  const reset = () => {
    racers.forEach((racer, index) => {
      racer.distance = STARTING_GAP * (index + 1);
      racer.lane = racer.baseLane;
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
        approachingTraffic ? passingLane : racer.baseLane,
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

  return { racers, reset, update };
}
