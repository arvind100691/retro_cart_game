import * as THREE from "three";

const TRACK_HALF_WIDTH = 4.7;
const DRIVEABLE_HALF_WIDTH = TRACK_HALF_WIDTH - 0.65;
const CURB_WIDTH = 0.48;
const SAMPLE_COUNT = 256;
const CHECKPOINT_COUNT = 4;
const MAP_BOUNDS = 19;

export type TrackId = "lakeside" | "sunset-canyon";

export const TRACKS: ReadonlyArray<{ id: TrackId; name: string }> = [
  { id: "lakeside", name: "Lakeside Loop" },
  { id: "sunset-canyon", name: "Sunset Canyon" },
];

export type TrackSurface = "asphalt" | "gravel" | "grass" | "water";

export const SURFACE_SPEED_MULTIPLIERS: Record<TrackSurface, number> = {
  asphalt: 1,
  gravel: 0.68,
  grass: 0.46,
  water: 0.6,
};

const FULL_WIDTH_SURFACE_SECTIONS: Array<{
  start: number;
  end: number;
  surface: TrackSurface;
}> = [
  { start: 0.14, end: 0.2, surface: "gravel" },
  { start: 0.43, end: 0.47, surface: "grass" },
  { start: 0.72, end: 0.76, surface: "water" },
];

const SURFACE_PATCHES: Array<{
  start: number;
  end: number;
  inner: number;
  outer: number;
  surface: TrackSurface;
}> = [
  { start: 0.3, end: 0.35, inner: -3.1, outer: -0.25, surface: "gravel" },
  { start: 0.56, end: 0.61, inner: 0.25, outer: 3.1, surface: "grass" },
  { start: 0.87, end: 0.92, inner: -3.1, outer: -0.25, surface: "water" },
];

export interface TrackProgress {
  lap: number;
  nextCheckpoint: number;
  completedLaps: number;
  completedLap: boolean;
}

export interface Track {
  id: TrackId;
  name: string;
  group: THREE.Group;
  checkpointCount: number;
  courseLength: number;
  minimapPath: string;
  startPosition: THREE.Vector3;
  startHeading: number;
  getMinimapPosition: (position: THREE.Vector3) => THREE.Vector2;
  getCoursePoint: (
    progress: number,
    lateralOffset?: number,
  ) => { position: THREE.Vector3; heading: number };
  getCourseProgress: (position: THREE.Vector3) => number;
  getRoadSurface: (position: THREE.Vector3) => TrackSurface;
  confineToRoad: (position: THREE.Vector3) => boolean;
  resetProgress: () => TrackProgress;
  updateProgress: (
    previousPosition: THREE.Vector3,
    currentPosition: THREE.Vector3,
  ) => TrackProgress;
}

interface TrackSample {
  position: THREE.Vector3;
  tangent: THREE.Vector3;
}

export function createTrack(trackId: TrackId = "lakeside"): Track {
  const group = new THREE.Group();
  const course = createCourseCurve(trackId);
  const samples = createTrackSamples(course);
  const roadMaterials = createRoadMaterials();

  addGround(group, trackId);
  addPond(group, trackId);
  addGravelShoulders(group, course);
  addRoad(group, course, roadMaterials, trackId);
  addSurfacePatches(group, course, roadMaterials);
  addCurbs(group, course);
  addCenterMarkers(group, course);
  addScenery(group, course, trackId);

  const start = course.getPointAt(0);
  const startTangent = course.getTangentAt(0).normalize();
  const startHeading = Math.atan2(-startTangent.x, -startTangent.z);
  const startPosition = start
    .clone()
    .addScaledVector(startTangent, 1.4);
  startPosition.y = 0;

  let lap = 1;
  let nextCheckpoint = 1;
  let completedLaps = 0;
  let progress: TrackProgress = {
    lap,
    nextCheckpoint: nextCheckpoint + 1,
    completedLaps,
    completedLap: false,
  };

  return {
    id: trackId,
    name: TRACKS.find((track) => track.id === trackId)?.name ?? "Lakeside Loop",
    group,
    checkpointCount: CHECKPOINT_COUNT,
    courseLength: course.getLength(),
    minimapPath: createMinimapPath(samples),
    startPosition,
    startHeading,
    getMinimapPosition: (position) => mapPosition(position),
    getCoursePoint: (progress, lateralOffset = 0) => {
      const t = ((progress % 1) + 1) % 1;
      const position = course.getPointAt(t);
      const tangent = course.getTangentAt(t).normalize();
      position.add(
        new THREE.Vector3(-tangent.z, 0, tangent.x).multiplyScalar(lateralOffset),
      );
      return {
        position,
        heading: Math.atan2(-tangent.x, -tangent.z),
      };
    },
    getCourseProgress: (position) =>
      findNearestTrackPoint(position, samples).index / SAMPLE_COUNT,
    getRoadSurface: (position) => getRoadSurface(position, samples, trackId),
    confineToRoad: (position) => confineToRoad(position, samples),
    resetProgress: () => {
      lap = 1;
      nextCheckpoint = 1;
      completedLaps = 0;
      progress = {
        lap,
        nextCheckpoint: nextCheckpoint + 1,
        completedLaps,
        completedLap: false,
      };
      return progress;
    },
    updateProgress: (previousPosition, currentPosition) => {
      let completedLap = false;
      const previousIndex = findNearestTrackPoint(previousPosition, samples).index;
      const currentIndex = findNearestTrackPoint(currentPosition, samples).index;
      const sampleDelta =
        (currentIndex - previousIndex + SAMPLE_COUNT) % SAMPLE_COUNT;
      const targetIndex = Math.round(
        (nextCheckpoint / CHECKPOINT_COUNT) * SAMPLE_COUNT,
      );
      const samplesUntilCheckpoint =
        (targetIndex - previousIndex + SAMPLE_COUNT) % SAMPLE_COUNT;

      if (
        sampleDelta > 0 &&
        sampleDelta <= SAMPLE_COUNT / 8 &&
        samplesUntilCheckpoint > 0 &&
        samplesUntilCheckpoint <= sampleDelta
      ) {
        if (nextCheckpoint === 0) {
          lap += 1;
          completedLaps += 1;
          completedLap = true;
        }
        nextCheckpoint = (nextCheckpoint + 1) % CHECKPOINT_COUNT;
      }

      progress = {
        lap,
        nextCheckpoint: nextCheckpoint + 1,
        completedLaps,
        completedLap,
      };
      return progress;
    },
  };
}

function createMinimapPath(samples: TrackSample[]): string {
  return samples
    .map((sample, index) => {
      const point = mapPosition(sample.position);
      return `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
    })
    .join(" ")
    .concat(" Z");
}

function mapPosition(position: THREE.Vector3): THREE.Vector2 {
  const mapRange = MAP_BOUNDS * 2;
  return new THREE.Vector2(
    ((position.x + MAP_BOUNDS) / mapRange) * 100,
    ((position.z + MAP_BOUNDS) / mapRange) * 100,
  );
}

function createCourseCurve(trackId: TrackId): THREE.CatmullRomCurve3 {
  const controlPoints =
    trackId === "sunset-canyon"
      ? Array.from({ length: 48 }, (_, index) => {
          const angle = (index / 48) * Math.PI * 2;
          const cosine = Math.cos(angle);
          const sine = Math.sin(angle);
          const cosineTwo = Math.cos(angle * 2);
          const sineTwo = Math.sin(angle * 2);
          const cosineThree = Math.cos(angle * 3);
          const sineThree = Math.sin(angle * 3);
          return new THREE.Vector3(
            cosine * 12.8 + cosineTwo * 2.1 + cosineThree * 0.8,
            0,
            sine * 11.4 + sineTwo * 1.8 - sineThree * 0.9,
          );
        })
      : Array.from({ length: 12 }, (_, index) => {
          const angle = (index / 12) * Math.PI * 2;
          return new THREE.Vector3(
            Math.cos(angle) * 12.8,
            0,
            Math.sin(angle) * 12.8,
          );
        });

  return new THREE.CatmullRomCurve3(
    controlPoints,
    true,
    "centripetal",
    0.5,
  );
}

function createTrackSamples(curve: THREE.Curve<THREE.Vector3>): TrackSample[] {
  return Array.from({ length: SAMPLE_COUNT }, (_, index) => {
    const t = index / SAMPLE_COUNT;
    return {
      position: curve.getPointAt(t),
      tangent: curve.getTangentAt(t).normalize(),
    };
  });
}

function addGround(group: THREE.Group, trackId: TrackId): void {
  const canyon = trackId === "sunset-canyon";
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(70, 70),
    new THREE.MeshStandardMaterial({
      color: "#ffffff",
      map: canyon
        ? createSurfaceTexture("#c39a62", "#a97c4a", "#d8b978", "gravel")
        : createSurfaceTexture("#7fb46a", "#75a85f", "#91bf74", "grass"),
      roughness: 1,
    }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.08;
  ground.receiveShadow = true;
  group.add(ground);
}

function addPond(group: THREE.Group, trackId: TrackId): void {
  const canyon = trackId === "sunset-canyon";

  if (canyon) {
    const basin = new THREE.Mesh(
      new THREE.CircleGeometry(6.45, 64),
      new THREE.MeshStandardMaterial({
        color: "#c89461",
        map: createSurfaceTexture("#c39a62", "#a97c4a", "#d8b978", "gravel"),
        roughness: 1,
        side: THREE.DoubleSide,
      }),
    );
    basin.rotation.x = -Math.PI / 2;
    basin.position.set(0, -0.045, 0);
    basin.receiveShadow = true;
    group.add(basin);

    const basinRim = new THREE.Mesh(
      new THREE.TorusGeometry(6.2, 0.28, 6, 64),
      new THREE.MeshStandardMaterial({
        color: "#a96d43",
        roughness: 1,
        flatShading: true,
      }),
    );
    basinRim.rotation.x = Math.PI / 2;
    basinRim.position.set(0, -0.015, 0);
    basinRim.receiveShadow = true;
    group.add(basinRim);
    return;
  }

  const shore = new THREE.Mesh(
    new THREE.CircleGeometry(6.45, 64),
    new THREE.MeshStandardMaterial({
      color: canyon ? "#9b704a" : "#d7c890",
      roughness: 1,
      side: THREE.DoubleSide,
    }),
  );
  shore.rotation.x = -Math.PI / 2;
  shore.position.set(0, -0.045, 0);
  shore.receiveShadow = true;
  group.add(shore);

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(5.85, 64),
    new THREE.MeshStandardMaterial({
      color: canyon ? "#58a7af" : "#69b8c0",
      map: createSurfaceTexture(
        canyon ? "#65bac1" : "#74c4c6",
        canyon ? "#4b8e98" : "#5aa6b2",
        canyon ? "#a3d2bd" : "#98d2cc",
        "water",
      ),
      roughness: 0.28,
      metalness: 0.08,
      side: THREE.DoubleSide,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.025, 0);
  group.add(water);

  const rippleMaterial = new THREE.MeshBasicMaterial({
    color: "#b1e0d8",
    transparent: true,
    opacity: 0.58,
  });
  for (const [x, z, size] of [
    [-1.4, -0.7, 0.75],
    [1.1, 1.15, 0.48],
    [0.2, -2.05, 0.36],
  ]) {
    const ripple = new THREE.Mesh(
      new THREE.TorusGeometry(size, 0.035, 4, 28),
      rippleMaterial,
    );
    ripple.rotation.x = Math.PI / 2;
    ripple.position.set(x, -0.006, z);
    group.add(ripple);
  }
}

function addScenery(
  group: THREE.Group,
  course: THREE.Curve<THREE.Vector3>,
  trackId: TrackId,
): void {
  if (trackId === "sunset-canyon") {
    addCanyonFormations(group, course);
    return;
  }

  const treePlacements: Array<{
    position: THREE.Vector3;
    scale: number;
    rotation: number;
  }> = [];
  const shorelineStones: Array<{
    position: THREE.Vector3;
    scale: THREE.Vector3;
    rotation: number;
  }> = [];
  let seed = 41;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let row = 0; row < 2; row += 1) {
    for (let index = 0; index < 21; index += 1) {
      const progress = (index + row * 0.5) / 21;
      const center = course.getPointAt(progress);
      const tangent = course.getTangentAt(progress).normalize();
      const outward = new THREE.Vector3(tangent.z, 0, -tangent.x);
      const offset = TRACK_HALF_WIDTH + CURB_WIDTH + 2.1 + row * 4.2 + random() * 1.6;
      treePlacements.push({
        position: center.addScaledVector(outward, offset),
        scale: 0.78 + random() * 0.5,
        rotation: random() * Math.PI * 2,
      });
    }
  }

  addPineTrees(group, treePlacements);

  for (let index = 0; index < 18; index += 1) {
    const progress = index / 18;
    const center = course.getPointAt(progress);
    const tangent = course.getTangentAt(progress).normalize();
    const inward = new THREE.Vector3(-tangent.z, 0, tangent.x);
    const scale = 0.55 + random() * 0.65;
    shorelineStones.push({
      position: center.addScaledVector(inward, 5.75 + random() * 0.45),
      scale: new THREE.Vector3(scale, scale * (0.48 + random() * 0.2), scale * 0.8),
      rotation: random() * Math.PI,
    });
  }

  addShorelineStones(group, shorelineStones);
}

function addCanyonFormations(
  group: THREE.Group,
  course: THREE.Curve<THREE.Vector3>,
): void {
  const placements = [
    { progress: 0.08, offset: 9.2, scale: 1.2 },
    { progress: 0.24, offset: 10.5, scale: 1.55 },
    { progress: 0.52, offset: -9.8, scale: 1.35 },
    { progress: 0.68, offset: 10.2, scale: 1.8 },
    { progress: 0.86, offset: -9.6, scale: 1.45 },
  ];
  const rockMaterial = new THREE.MeshStandardMaterial({
    color: "#a85f3d",
    roughness: 1,
    flatShading: true,
  });
  const capMaterial = new THREE.MeshStandardMaterial({
    color: "#d18a54",
    roughness: 1,
    flatShading: true,
  });

  for (const placement of placements) {
    const center = course.getPointAt(placement.progress);
    const tangent = course.getTangentAt(placement.progress).normalize();
    const outward = new THREE.Vector3(tangent.z, 0, -tangent.x);
    const position = center.addScaledVector(outward, placement.offset);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7 * placement.scale, 2.4 * placement.scale, 3.2, 7),
      rockMaterial,
    );
    base.position.set(position.x, 1.5, position.z);
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1 * placement.scale, 1.7 * placement.scale, 0.55, 7),
      capMaterial,
    );
    cap.position.set(position.x, 3.35, position.z);
    cap.castShadow = true;
    cap.receiveShadow = true;
    group.add(cap);
  }
}

function addPineTrees(
  group: THREE.Group,
  placements: Array<{
    position: THREE.Vector3;
    scale: number;
    rotation: number;
  }>,
): void {
  const trunk = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.16, 0.25, 1.5, 6),
    new THREE.MeshStandardMaterial({ color: "#79543a", roughness: 1 }),
    placements.length,
  );
  const canopyGeometries = [
    new THREE.ConeGeometry(1.3, 2, 7),
    new THREE.ConeGeometry(1, 1.8, 7),
    new THREE.ConeGeometry(0.68, 1.5, 7),
  ];
  const canopies = canopyGeometries.map(
    (geometry, index) =>
      new THREE.InstancedMesh(
        geometry,
        new THREE.MeshStandardMaterial({
          color: ["#3b7650", "#4b8955", "#5b9b5b"][index],
          roughness: 1,
          flatShading: true,
        }),
        placements.length,
      ),
  );
  const baseY = -0.08;
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();

  placements.forEach((tree, index) => {
    quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), tree.rotation);
    scale.setScalar(tree.scale);

    position.copy(tree.position).setY(baseY + tree.scale * 0.75);
    matrix.compose(position, quaternion, scale);
    trunk.setMatrixAt(index, matrix);

    [1.35, 2.15, 2.9].forEach((height, layer) => {
      position.copy(tree.position).setY(baseY + height * tree.scale);
      matrix.compose(position, quaternion, scale);
      canopies[layer].setMatrixAt(index, matrix);
    });
  });

  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);
  for (const canopy of canopies) {
    canopy.castShadow = true;
    canopy.receiveShadow = true;
    group.add(canopy);
  }
}

function addShorelineStones(
  group: THREE.Group,
  stones: Array<{
    position: THREE.Vector3;
    scale: THREE.Vector3;
    rotation: number;
  }>,
): void {
  const rocks = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.5, 0),
    new THREE.MeshStandardMaterial({
      color: "#8e9186",
      roughness: 1,
      flatShading: true,
    }),
    stones.length,
  );
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const position = new THREE.Vector3();
  const rockScale = new THREE.Vector3();

  stones.forEach((stone, index) => {
    position.copy(stone.position).setY(-0.08 + stone.scale.y * 0.42);
    rockScale.copy(stone.scale);
    quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), stone.rotation);
    matrix.compose(position, quaternion, rockScale);
    rocks.setMatrixAt(index, matrix);
  });

  rocks.castShadow = true;
  rocks.receiveShadow = true;
  group.add(rocks);
}

function addGravelShoulders(
  group: THREE.Group,
  curve: THREE.Curve<THREE.Vector3>,
): void {
  for (const side of [-1, 1] as const) {
    const shoulder = createGravelShoulder(curve, side);
    shoulder.receiveShadow = true;
    group.add(shoulder);
  }
}

function createGravelShoulder(
  curve: THREE.Curve<THREE.Vector3>,
  side: -1 | 1,
): THREE.Mesh {
  const innerOffset = TRACK_HALF_WIDTH + CURB_WIDTH + 0.04;
  const outerOffset = innerOffset + 1.45;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let index = 0; index <= SAMPLE_COUNT; index += 1) {
    const t = index / SAMPLE_COUNT;
    const center = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const normal = new THREE.Vector3(-tangent.z, 0, tangent.x);
    const inner = center
      .clone()
      .addScaledVector(normal, side * innerOffset);
    const outer = center
      .clone()
      .addScaledVector(normal, side * outerOffset);

    positions.push(inner.x, -0.025, inner.z, outer.x, -0.025, outer.z);
    const u = (index / SAMPLE_COUNT) * 24;
    uvs.push(u, 0, u, 1);

    if (index < SAMPLE_COUNT) {
      const vertex = index * 2;
      indices.push(vertex, vertex + 1, vertex + 2, vertex + 1, vertex + 3, vertex + 2);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      color: "#ffffff",
      map: createSurfaceTexture("#aaa79c", "#898a83", "#c2bcae", "gravel"),
      roughness: 1,
      side: THREE.DoubleSide,
    }),
  );
}

function createSurfaceTexture(
  baseColor: string,
  detailColor: string,
  highlightColor: string,
  type: "grass" | "gravel" | "water",
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error(`Could not create the ${type} surface texture.`);
  }

  context.fillStyle = baseColor;
  context.fillRect(0, 0, canvas.width, canvas.height);

  let seed = type === "grass" ? 11 : type === "gravel" ? 23 : 37;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const detailCount = type === "water" ? 170 : 420;

  for (let index = 0; index < detailCount; index += 1) {
    const x = random() * canvas.width;
    const y = random() * canvas.height;
    context.fillStyle = random() > 0.52 ? detailColor : highlightColor;

    if (type === "grass") {
      context.globalAlpha = 0.42 + random() * 0.38;
      context.fillRect(x, y, 1.2, 3 + random() * 3);
    } else {
      context.globalAlpha = type === "water" ? 0.25 : 0.65;
      context.beginPath();
      context.ellipse(
        x,
        y,
        type === "gravel" ? 1 + random() * 2 : 2 + random() * 4,
        type === "gravel" ? 0.7 + random() * 1.2 : 0.4 + random() * 0.8,
        random() * Math.PI,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
  }
  context.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  if (type === "grass") texture.repeat.set(10, 10);
  if (type === "water") texture.repeat.set(3, 3);
  return texture;
}

function addRoad(
  group: THREE.Group,
  curve: THREE.Curve<THREE.Vector3>,
  materials: THREE.MeshStandardMaterial[],
  trackId: TrackId,
): void {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indicesBySurface = new Map<TrackSurface, number[]>(
    ROAD_SURFACE_TYPES.map((surface) => [surface, []]),
  );

  for (let index = 0; index < SAMPLE_COUNT; index += 1) {
    const startT = index / SAMPLE_COUNT;
    const endT = (index + 1) / SAMPLE_COUNT;
    const start = curve.getPointAt(startT);
    const end = curve.getPointAt(endT);
    const startTangent = curve.getTangentAt(startT).normalize();
    const endTangent = curve.getTangentAt(endT).normalize();
    const startNormal = new THREE.Vector3(-startTangent.z, 0, startTangent.x);
    const endNormal = new THREE.Vector3(-endTangent.z, 0, endTangent.x);
    const startLeft = start
      .clone()
      .addScaledVector(startNormal, TRACK_HALF_WIDTH);
    const startRight = start
      .clone()
      .addScaledVector(startNormal, -TRACK_HALF_WIDTH);
    const endLeft = end
      .clone()
      .addScaledVector(endNormal, TRACK_HALF_WIDTH);
    const endRight = end
      .clone()
      .addScaledVector(endNormal, -TRACK_HALF_WIDTH);
    const baseVertex = positions.length / 3;
    positions.push(
      startLeft.x, 0.005, startLeft.z,
      startRight.x, 0.005, startRight.z,
      endLeft.x, 0.005, endLeft.z,
      endRight.x, 0.005, endRight.z,
    );
    uvs.push(startT * 24, 0, startT * 24, 1, endT * 24, 0, endT * 24, 1);
    indicesBySurface.get(getFullWidthSurface((startT + endT) / 2, trackId))?.push(
      baseVertex,
      baseVertex + 1,
      baseVertex + 2,
      baseVertex + 1,
      baseVertex + 3,
      baseVertex + 2,
    );
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  const allIndices: number[] = [];
  for (const surface of ROAD_SURFACE_TYPES) {
    const indices = indicesBySurface.get(surface)!;
    if (indices.length > 0) {
      geometry.addGroup(
        allIndices.length,
        indices.length,
        ROAD_SURFACE_TYPES.indexOf(surface),
      );
    }
    allIndices.push(...indices);
  }
  geometry.setIndex(allIndices);
  geometry.computeVertexNormals();

  const road = new THREE.Mesh(geometry, materials);
  road.receiveShadow = true;
  group.add(road);
}

const ROAD_SURFACE_TYPES: TrackSurface[] = [
  "asphalt",
  "gravel",
  "grass",
  "water",
];

function createRoadMaterials(): THREE.MeshStandardMaterial[] {
  return [
    new THREE.MeshStandardMaterial({
      color: "#687478",
      roughness: 1,
      side: THREE.DoubleSide,
    }),
    new THREE.MeshStandardMaterial({
      color: "#ffffff",
      map: createSurfaceTexture("#aaa79c", "#898a83", "#c2bcae", "gravel"),
      roughness: 1,
      side: THREE.DoubleSide,
    }),
    new THREE.MeshStandardMaterial({
      color: "#ffffff",
      map: createSurfaceTexture("#7fb46a", "#75a85f", "#91bf74", "grass"),
      roughness: 1,
      side: THREE.DoubleSide,
    }),
    new THREE.MeshStandardMaterial({
      color: "#ffffff",
      map: createSurfaceTexture("#74c4c6", "#5aa6b2", "#98d2cc", "water"),
      roughness: 0.3,
      metalness: 0.06,
      side: THREE.DoubleSide,
    }),
  ];
}

function addSurfacePatches(
  group: THREE.Group,
  curve: THREE.Curve<THREE.Vector3>,
  materials: THREE.MeshStandardMaterial[],
): void {
  for (const patch of SURFACE_PATCHES) {
    const startIndex = Math.floor(patch.start * SAMPLE_COUNT);
    const endIndex = Math.ceil(patch.end * SAMPLE_COUNT);
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let index = startIndex; index <= endIndex; index += 1) {
      const t = index / SAMPLE_COUNT;
      const center = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t).normalize();
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x);
      const inner = center.clone().addScaledVector(normal, patch.inner);
      const outer = center.clone().addScaledVector(normal, patch.outer);
      positions.push(inner.x, 0.012, inner.z, outer.x, 0.012, outer.z);
      uvs.push((index - startIndex) * 0.25, 0, (index - startIndex) * 0.25, 1);
      if (index < endIndex) {
        const vertex = (index - startIndex) * 2;
        indices.push(
          vertex,
          vertex + 1,
          vertex + 2,
          vertex + 1,
          vertex + 3,
          vertex + 2,
        );
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    group.add(
      new THREE.Mesh(
        geometry,
        materials[ROAD_SURFACE_TYPES.indexOf(patch.surface)],
      ),
    );
  }
}

function getFullWidthSurface(progress: number, trackId: TrackId): TrackSurface {
  if (trackId === "sunset-canyon") {
    if (progress >= 0.12 && progress < 0.18) return "gravel";
    if (progress >= 0.4 && progress < 0.46) return "water";
    if (progress >= 0.68 && progress < 0.74) return "grass";
    return "asphalt";
  }
  return (
    FULL_WIDTH_SURFACE_SECTIONS.find(
      (section) => progress >= section.start && progress < section.end,
    )?.surface ?? "asphalt"
  );
}

function getRoadSurface(
  position: THREE.Vector3,
  samples: TrackSample[],
  trackId: TrackId,
): TrackSurface {
  const nearest = findNearestTrackPoint(position, samples);
  const progress = nearest.index / SAMPLE_COUNT;
  const patch = SURFACE_PATCHES.find(
    (candidate) =>
      progress >= candidate.start &&
      progress < candidate.end &&
      nearest.lateralOffset >= candidate.inner &&
      nearest.lateralOffset <= candidate.outer,
  );
  if (patch) return patch.surface;
  if (Math.abs(nearest.lateralOffset) > TRACK_HALF_WIDTH) return "grass";
  return getFullWidthSurface(progress, trackId);
}

function addCurbs(
  group: THREE.Group,
  curve: THREE.Curve<THREE.Vector3>,
): void {
  const sides: Array<-1 | 1> = [-1, 1];
  for (const side of sides) {
    group.add(createCurbBand(curve, side));
  }
}

function createCurbBand(
  curve: THREE.Curve<THREE.Vector3>,
  side: -1 | 1,
): THREE.Mesh {
  const stripeMaterials = [
    new THREE.MeshStandardMaterial({
      color: "#ed684c",
      roughness: 1,
      side: THREE.DoubleSide,
    }),
    new THREE.MeshStandardMaterial({
      color: "#f5edcf",
      roughness: 1,
      side: THREE.DoubleSide,
    }),
  ];
  const positions: number[] = [];
  const indicesByMaterial: [number[], number[]] = [[], []];
  const curbTop = 0.12;
  const curbBase = 0.012;

  for (let index = 0; index < SAMPLE_COUNT; index += 1) {
    const startT = index / SAMPLE_COUNT;
    const endT = (index + 1) / SAMPLE_COUNT;
    const startCenter = curve.getPointAt(startT);
    const endCenter = curve.getPointAt(endT);
    const startTangent = curve.getTangentAt(startT).normalize();
    const endTangent = curve.getTangentAt(endT).normalize();
    const startNormal = new THREE.Vector3(
      -startTangent.z,
      0,
      startTangent.x,
    );
    const endNormal = new THREE.Vector3(-endTangent.z, 0, endTangent.x);

    const startInner = startCenter
      .clone()
      .addScaledVector(startNormal, side * TRACK_HALF_WIDTH);
    const startOuter = startCenter
      .clone()
      .addScaledVector(startNormal, side * (TRACK_HALF_WIDTH + CURB_WIDTH));
    const endInner = endCenter
      .clone()
      .addScaledVector(endNormal, side * TRACK_HALF_WIDTH);
    const endOuter = endCenter
      .clone()
      .addScaledVector(endNormal, side * (TRACK_HALF_WIDTH + CURB_WIDTH));

    const baseVertex = positions.length / 3;
    positions.push(
      startInner.x, curbTop, startInner.z,
      startOuter.x, curbTop, startOuter.z,
      endInner.x, curbTop, endInner.z,
      endOuter.x, curbTop, endOuter.z,
      startOuter.x, curbTop, startOuter.z,
      startOuter.x, curbBase, startOuter.z,
      endOuter.x, curbTop, endOuter.z,
      endOuter.x, curbBase, endOuter.z,
    );

    const indices = indicesByMaterial[Math.floor(index / 3) % 2];
    indices.push(
      baseVertex,
      baseVertex + 2,
      baseVertex + 1,
      baseVertex + 1,
      baseVertex + 2,
      baseVertex + 3,
      baseVertex + 4,
      baseVertex + 5,
      baseVertex + 6,
      baseVertex + 5,
      baseVertex + 7,
      baseVertex + 6,
    );
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  const indices = [...indicesByMaterial[0], ...indicesByMaterial[1]];
  geometry.setIndex(indices);
  geometry.addGroup(0, indicesByMaterial[0].length, 0);
  geometry.addGroup(
    indicesByMaterial[0].length,
    indicesByMaterial[1].length,
    1,
  );
  geometry.computeVertexNormals();

  const curb = new THREE.Mesh(geometry, stripeMaterials);
  curb.receiveShadow = true;
  return curb;
}

function addCenterMarkers(
  group: THREE.Group,
  curve: THREE.Curve<THREE.Vector3>,
): void {
  const material = new THREE.MeshStandardMaterial({
    color: "#f5edcf",
    roughness: 1,
  });
  const markerCount = 56;
  const markerLength = 0.42;
  const markerWidth = 0.09;

  for (let index = 0; index < markerCount; index += 1) {
    const t = index / markerCount;
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const marker = new THREE.Mesh(
      new THREE.BoxGeometry(markerWidth, 0.014, markerLength),
      material,
    );
    marker.position.set(point.x, 0.019, point.z);
    marker.rotation.y = Math.atan2(-tangent.x, -tangent.z);
    group.add(marker);
  }
}

function confineToRoad(
  position: THREE.Vector3,
  samples: TrackSample[],
): boolean {
  const nearest = findNearestTrackPoint(position, samples);
  const isOffRoad = Math.abs(nearest.lateralOffset) > TRACK_HALF_WIDTH - 0.4;

  if (Math.abs(nearest.lateralOffset) > DRIVEABLE_HALF_WIDTH) {
    const confinedOffset =
      Math.sign(nearest.lateralOffset) * DRIVEABLE_HALF_WIDTH;
    position.copy(nearest.position);
    position.addScaledVector(nearest.normal, confinedOffset);
  }

  return isOffRoad;
}

function findNearestTrackPoint(
  position: THREE.Vector3,
  samples: TrackSample[],
): {
  position: THREE.Vector3;
  normal: THREE.Vector3;
  lateralOffset: number;
  index: number;
} {
  const nearestPosition = new THREE.Vector3();
  const nearestTangent = new THREE.Vector3();
  let nearestDistanceSquared = Number.POSITIVE_INFINITY;
  let nearestIndex = 0;

  for (let index = 0; index < samples.length; index += 1) {
    const start = samples[index].position;
    const end = samples[(index + 1) % samples.length].position;
    const segmentX = end.x - start.x;
    const segmentZ = end.z - start.z;
    const segmentLengthSquared = segmentX * segmentX + segmentZ * segmentZ;
    const segmentT = THREE.MathUtils.clamp(
      ((position.x - start.x) * segmentX +
        (position.z - start.z) * segmentZ) /
        segmentLengthSquared,
      0,
      1,
    );
    const closestX = start.x + segmentX * segmentT;
    const closestZ = start.z + segmentZ * segmentT;
    const offsetX = position.x - closestX;
    const offsetZ = position.z - closestZ;
    const distanceSquared = offsetX * offsetX + offsetZ * offsetZ;

    if (distanceSquared < nearestDistanceSquared) {
      nearestDistanceSquared = distanceSquared;
      nearestPosition.set(closestX, 0, closestZ);
      nearestTangent.set(segmentX, 0, segmentZ).normalize();
      nearestIndex = index;
    }
  }

  const normal = new THREE.Vector3(-nearestTangent.z, 0, nearestTangent.x);
  const lateralOffset = position
    .clone()
    .sub(nearestPosition)
    .dot(normal);

  return {
    position: nearestPosition,
    normal,
    lateralOffset,
    index: nearestIndex,
  };
}
