import { AppView, PuzzleEvent, StudioThemeScope } from '../types/app';

export const ORBIT_INDEX: Partial<Record<AppView, number>> = {
  timer: 0,
  stats: 1,
  trainer: 2,
  settings: 3,
};

export const ORBIT_VIEWS: ReadonlyArray<AppView> = [
  'timer',
  'stats',
  'trainer',
  'settings',
];

export const ORBIT_VIEWS_3X3: ReadonlyArray<AppView> = [
  'timer',
  'stats',
  'settings',
];

export function getOrbitViewsForEvent(event: PuzzleEvent): ReadonlyArray<AppView> {
  return event === 'fto' ? ORBIT_VIEWS : ORBIT_VIEWS_3X3;
}

export interface PuzzleStageSlot {
  /** Normalized horizontal screen offset (-1 left edge, 0 center, +1 right edge, ±1.8 offscreen). */
  x: number;
  /** Normalized vertical screen offset (-1 bottom edge, 0 center, +1 top edge). */
  y: number;
  /** Whether the puzzle uses compact/centered hero scale or edge-peek scale. */
  scaleMode: 'edge' | 'center' | 'studio-center';
  /** Target resting presence [0..1] (0 cleanly shrinks & slides offstage). */
  presence: number;
  /** Whether this puzzle belongs on the active page/scope. */
  visible: boolean;
}

/**
 * Single source of truth for where FTO and 3x3 rest on every page:
 *  - Timer:    3x3 bottom (0, -1), FTO top (0, +1) — active event only
 *  - Stats:    3x3 right (+1, 0),  FTO left (-1, 0) — active event only
 *  - Trainer:  FTO centered (0, 0) — FTO only
 *  - Studio:   shared (`both`): FTO left (-1, 0) & 3x3 right (+1, 0)
 *              single scope: editing puzzle centered (0, 0), other slid offscreen
 */
export function getPuzzleStageSlot(
  view: AppView,
  activeEvent: PuzzleEvent,
  studioThemeScope: StudioThemeScope,
  puzzle: PuzzleEvent,
): PuzzleStageSlot {
  if (view === 'settings') {
    if (studioThemeScope === 'both') {
      return {
        x: puzzle === 'fto' ? -1 : 1,
        y: 0,
        scaleMode: 'edge',
        presence: 1,
        visible: true,
      };
    }
    if (studioThemeScope === puzzle) {
      return {
        x: 0,
        y: 0,
        scaleMode: 'studio-center',
        presence: 1,
        visible: true,
      };
    }
    return {
      x: puzzle === 'fto' ? -1.85 : 1.85,
      y: 0,
      scaleMode: 'edge',
      presence: 0,
      visible: false,
    };
  }

  if (view === 'trainer') {
    if (puzzle === 'fto') {
      return {
        x: 0,
        y: 0,
        scaleMode: 'center',
        presence: 1,
        visible: true,
      };
    }
    return {
      x: 1.85,
      y: 0,
      scaleMode: 'edge',
      presence: 0,
      visible: false,
    };
  }

  if (view === 'stats') {
    const isTarget = puzzle === activeEvent;
    return {
      x: puzzle === 'fto' ? -1 : 1,
      y: 0,
      scaleMode: 'edge',
      presence: isTarget ? 1 : 0,
      visible: isTarget,
    };
  }

  // Timer: FTO on top, 3x3 on bottom
  const isTarget = puzzle === activeEvent;
  return {
    x: 0,
    y: puzzle === 'fto' ? 1 : -1,
    scaleMode: 'edge',
    presence: isTarget ? 1 : 0,
    visible: isTarget,
  };
}

/**
 * Exact unit-direction face normals matching `src/three/puzzleMeshes.ts`.
 * Used to align the 3D puzzle's authentic face colors toward each tab's orbital side.
 */
export const TAB_FACE_NORMALS_FTO: Record<AppView, [number, number, number]> = {
  timer: [-1, -1, 1],    // Green face (Emerald)
  stats: [1, 1, -1],     // Blue face (Cobalt)
  trainer: [1, -1, 1],   // Red face (Crimson)
  settings: [-1, 1, 1],  // Purple face (Royal Violet)
};

export type Cube3x3FaceNormal = [number, number, number];

export const CUBE_3X3_ALL_FACES: ReadonlyArray<Cube3x3FaceNormal> = [
  [0, 0, 1],   // Green (F)
  [0, 0, -1],  // Blue (B)
  [1, 0, 0],   // Red (R)
  [-1, 0, 0],  // Orange (L)
  [0, 1, 0],   // White (U)
  [0, -1, 0],  // Yellow (D)
];

/** Default non-coplanar 3x3 layout (4 faces used, 2 left empty: B and L). */
export const TAB_FACE_NORMALS_3X3: Record<AppView, [number, number, number]> = {
  timer: [0, 0, 1],      // Green face (F)
  stats: [0, 1, 0],      // White face (U)
  trainer: [1, 0, 0],    // Red face (R)
  settings: [0, -1, 0],  // Yellow face (D)
};

/**
 * Generates a scattered, non-coplanar 3x3 layout selecting 4 of the 6 cube faces
 * (leaving 2 faces empty). Keeps `timer` on Green F `[0, 0, 1]` and guarantees
 * at least one top/bottom face (`U` or `D`) so orbits always span multiple 3D planes.
 */
export function createRandom3x3FaceMap(
  rng: () => number = Math.random,
): Record<AppView, [number, number, number]> {
  const others: Cube3x3FaceNormal[] = [
    [0, 0, -1], // B
    [1, 0, 0],  // R
    [-1, 0, 0], // L
    [0, 1, 0],  // U
    [0, -1, 0], // D
  ];

  // Fisher-Yates shuffle
  const pool = others.map((f) => [...f] as Cube3x3FaceNormal);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  let picked = pool.slice(0, 3);
  // Guarantee at least one vertical face (U or D) so tabs never sit on one flat equator
  const hasVertical = picked.some((n) => Math.abs(n[1]) > 0.5);
  if (!hasVertical) {
    const vertical = pool.slice(3).find((n) => Math.abs(n[1]) > 0.5) ?? [0, 1, 0];
    const replaceIdx = Math.floor(rng() * 3);
    picked = picked.map((n, idx) => (idx === replaceIdx ? vertical : n));
  }

  return {
    timer: [0, 0, 1],
    stats: picked[0],
    trainer: picked[1],
    settings: picked[2],
  };
}

let session3x3FaceMap: Record<AppView, [number, number, number]> =
  typeof window !== 'undefined' ? createRandom3x3FaceMap() : TAB_FACE_NORMALS_3X3;

export function getActive3x3FaceMap(): Record<AppView, [number, number, number]> {
  return session3x3FaceMap;
}

export function setActive3x3FaceMapForTest(
  map: Record<AppView, [number, number, number]>,
): void {
  session3x3FaceMap = map;
}

export function getWorldUpRef(ny: number): [number, number, number] {
  if (ny > 0.96) return [0, 0, -1]; // White U viewed with Green F at bottom
  if (ny < -0.96) return [0, 0, 1]; // Yellow D viewed with Green F at top
  return [0, 1, 0];                 // Side faces viewed with White U at top
}

export function getTabFaceNormal(
  view: AppView,
  event: PuzzleEvent,
): [number, number, number] {
  const raw =
    event === 'fto' ? TAB_FACE_NORMALS_FTO[view] : session3x3FaceMap[view];
  const len = Math.hypot(raw[0], raw[1], raw[2]) || 1;
  return [raw[0] / len, raw[1] / len, raw[2] / len];
}

export const TAB_FACE_COLOR: Record<AppView, string> = {
  timer: '#158259',    // Emerald Green
  stats: '#2158b8',    // Cobalt Blue
  trainer: '#bf3434',  // Crimson Red
  settings: '#643bb5', // Royal Violet
};

export interface OrbitState {
  step: number;
  direction: 1 | -1 | 0;
  lastIndex: number;
}

export const INITIAL_ORBIT_STATE: OrbitState = {
  step: 0,
  direction: 0,
  lastIndex: 0,
};

export function shortestRingDelta(fromIdx: number, toIdx: number, size = 4): number {
  let diff = (((toIdx - fromIdx) % size) + size) % size;
  if (diff > size / 2) diff -= size;
  return diff;
}

export function advanceOrbitState(
  prev: OrbitState,
  nextView: AppView,
  event: PuzzleEvent = 'fto',
  fromView?: AppView,
): OrbitState {
  const views = getOrbitViewsForEvent(event);
  const nextIndex = views.indexOf(nextView);
  if (nextIndex === -1) {
    return {
      step: prev.step,
      direction: 0,
      lastIndex: prev.lastIndex,
    };
  }

  const size = views.length;
  const explicitFromIdx = fromView !== undefined ? views.indexOf(fromView) : -1;
  const fromIdx =
    explicitFromIdx !== -1 ? explicitFromIdx : ((prev.lastIndex % size) + size) % size;
  const delta = shortestRingDelta(fromIdx, nextIndex, size);
  if (delta === 0) {
    return {
      step: prev.step,
      direction: 0,
      lastIndex: nextIndex,
    };
  }

  return {
    step: prev.step + delta,
    direction: delta > 0 ? 1 : -1,
    lastIndex: nextIndex,
  };
}

export function getRoomLightShift(step: number): { x: number; y: number } {
  const rad = ((step * 90 - 45) * Math.PI) / 180;
  return {
    x: Number((Math.cos(rad) * 18).toFixed(2)),
    y: Number((Math.sin(rad) * 14).toFixed(2)),
  };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Duration of one continuous 3D camera-orbit flight leaving the current page
 * parked in space, orbiting around the puzzle past preloaded face cards, and
 * zooming into the destination page.
 */
export const SPACE_ORBIT_DURATION_SEC = 1.38;

export interface CameraOrbitSample {
  active: boolean;
  /** Progress [0..1] of the camera orbiting around the Y axis from old page angle to new page angle. */
  camThetaT: number;
  /** Distance pullback [0..1]: 0 = flush full-screen, 1 = zoomed far back in space showing cube + pages. */
  pullBack: number;
  /** Puzzle side-edge parking [0..1]: 0 = floating centered inside the page ring, 1 = parked at tab edge. */
  edgeFactor: number;
  /** Dynamic camera FOV widening smoothly during the mid-flight orbital sweep. */
  fovDeg: number;
}

/**
 * Pure 3-beat choreography curve shared simultaneously by Three.js camera & preloaded DOM pages:
 *   0.00..0.30s : Zoom out & leave departing page visibly parked in front of its cube face
 *   0.22..1.00s : Camera physically orbits around the cube past preloaded face pages through stars
 *   0.98..1.38s : Zoom straight into the waiting preloaded page & slide puzzle to tab side edge
 */
export function evaluateCameraOrbit(elapsedSec: number): CameraOrbitSample {
  if (elapsedSec < 0) {
    return { active: false, camThetaT: 0, pullBack: 0, edgeFactor: 1, fovDeg: 34 };
  }
  if (elapsedSec >= SPACE_ORBIT_DURATION_SEC) {
    return { active: false, camThetaT: 1, pullBack: 0, edgeFactor: 1, fovDeg: 34 };
  }

  let pullBack: number;
  if (elapsedSec < 0.30) {
    pullBack = easeOutCubic(clamp01(elapsedSec / 0.30));
  } else if (elapsedSec < 0.96) {
    pullBack = 1;
  } else {
    pullBack = 1 - easeInOutCubic(clamp01((elapsedSec - 0.96) / 0.42));
  }

  const camThetaT = easeInOutCubic(clamp01((elapsedSec - 0.22) / 0.78));

  let edgeFactor: number;
  if (elapsedSec < 0.26) {
    edgeFactor = 1 - easeInOutCubic(clamp01(elapsedSec / 0.26));
  } else if (elapsedSec < 1.00) {
    edgeFactor = 0;
  } else {
    edgeFactor = easeOutCubic(clamp01((elapsedSec - 1.00) / 0.38));
  }

  const fovDeg = 34 + pullBack * 13;

  return {
    active: true,
    camThetaT,
    pullBack,
    edgeFactor,
    fovDeg,
  };
}

export interface OrbitalBasis {
  /** Outward unit normal of the face in Three.js world space (Y-up, right-handed). */
  normal: [number, number, number];
  /** Screen-right unit vector tangent to the face plane. */
  right: [number, number, number];
  /** Screen-up unit vector tangent to the face plane. */
  up: [number, number, number];
}

export function getOrbitalBasis(view: AppView, event: PuzzleEvent): OrbitalBasis {
  const n = getTabFaceNormal(view, event);
  const ref = getWorldUpRef(n[1]);

  const rx = ref[1] * n[2] - ref[2] * n[1];
  const ry = ref[2] * n[0] - ref[0] * n[2];
  const rz = ref[0] * n[1] - ref[1] * n[0];
  const rLen = Math.hypot(rx, ry, rz) || 1;
  const right: [number, number, number] = [rx / rLen, ry / rLen, rz / rLen];

  const ux = n[1] * right[2] - n[2] * right[1];
  const uy = n[2] * right[0] - n[0] * right[2];
  const uz = n[0] * right[1] - n[1] * right[0];
  const uLen = Math.hypot(ux, uy, uz) || 1;
  const up: [number, number, number] = [ux / uLen, uy / uLen, uz / uLen];

  return { normal: n, right, up };
}

export function slerpUnitVec3(
  from: [number, number, number],
  to: [number, number, number],
  t: number,
  orbitSign: 1 | -1 = 1,
): [number, number, number] {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped <= 0) return [from[0], from[1], from[2]];
  if (clamped >= 1) return [to[0], to[1], to[2]];

  const dotRaw = from[0] * to[0] + from[1] * to[1] + from[2] * to[2];
  const dot = Math.max(-1, Math.min(1, dotRaw));

  if (dot > 0.9995) {
    const x = from[0] + (to[0] - from[0]) * clamped;
    const y = from[1] + (to[1] - from[1]) * clamped;
    const z = from[2] + (to[2] - from[2]) * clamped;
    const len = Math.hypot(x, y, z) || 1;
    return [x / len, y / len, z / len];
  }

  // Exact 180° opposite faces: sweep cleanly around a horizontal great circle
  if (dot < -0.999) {
    const ref: [number, number, number] =
      Math.abs(from[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
    let ax = ref[1] * from[2] - ref[2] * from[1];
    let ay = ref[2] * from[0] - ref[0] * from[2];
    let az = ref[0] * from[1] - ref[1] * from[0];
    const aLen = Math.hypot(ax, ay, az) || 1;
    ax = (ax / aLen) * orbitSign;
    ay = (ay / aLen) * orbitSign;
    az = (az / aLen) * orbitSign;

    const angle = clamped * Math.PI;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return [
      from[0] * c + ax * s,
      from[1] * c + ay * s,
      from[2] * c + az * s,
    ];
  }

  const theta = Math.acos(dot);
  const sinTheta = Math.sin(theta);
  const wFrom = Math.sin((1 - clamped) * theta) / sinTheta;
  const wTo = Math.sin(clamped * theta) / sinTheta;
  const x = from[0] * wFrom + to[0] * wTo;
  const y = from[1] * wFrom + to[1] * wTo;
  const z = from[2] * wFrom + to[2] * wTo;
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

/**
 * Samples a unit-sphere orbit direction from `from` to `to`.
 * - On `fto`, preserves exact pure `slerpUnitVec3` (already tilted across 3D octahedron faces).
 * - On `3x3`, arcs out-of-plane across multiple axes so even side-to-side or 180° transitions
 *   sweep gracefully over corners and top/bottom faces instead of staying in one flat plane.
 */
export function sampleOrbitDirection(
  from: [number, number, number],
  to: [number, number, number],
  t: number,
  orbitSign: 1 | -1 = 1,
  event: PuzzleEvent = 'fto',
): [number, number, number] {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped <= 0) return [from[0], from[1], from[2]];
  if (clamped >= 1) return [to[0], to[1], to[2]];

  if (event === 'fto') {
    return slerpUnitVec3(from, to, clamped, orbitSign);
  }

  const dotRaw = from[0] * to[0] + from[1] * to[1] + from[2] * to[2];
  const dot = Math.max(-1, Math.min(1, dotRaw));

  // Antipodal 180° on 3x3: use a diagonal tilted great circle spanning multiple planes
  if (dot < -0.999) {
    const tiltRef: [number, number, number] =
      Math.abs(from[1]) > 0.92 ? [0.76, 0, 0.65] : [0.58 * orbitSign, 0.81, 0];
    let ax = tiltRef[1] * from[2] - tiltRef[2] * from[1];
    let ay = tiltRef[2] * from[0] - tiltRef[0] * from[2];
    let az = tiltRef[0] * from[1] - tiltRef[1] * from[0];
    const aLen = Math.hypot(ax, ay, az) || 1;
    ax = (ax / aLen) * orbitSign;
    ay = (ay / aLen) * orbitSign;
    az = (az / aLen) * orbitSign;

    const angle = clamped * Math.PI;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const x = from[0] * c + ax * s;
    const y = from[1] * c + ay * s;
    const z = from[2] * c + az * s;
    const len = Math.hypot(x, y, z) || 1;
    return [x / len, y / len, z / len];
  }

  const base = slerpUnitVec3(from, to, clamped, orbitSign);
  const bell = Math.sin(Math.PI * clamped);

  // Add a smooth out-of-plane vertical/diagonal curve so every 3x3 orbit rolls through 3D space
  const isCoplanarHoriz = Math.abs(from[1]) < 0.1 && Math.abs(to[1]) < 0.1;
  let ox = 0;
  let oy = 0;
  let oz = 0;
  if (isCoplanarHoriz) {
    // Lift up/down over the U/D edge instead of orbiting flat around the equator
    oy = orbitSign * 0.52 * bell;
  } else {
    // Add subtle lateral curl perpendicular to the chord so corner transitions feel truly multi-axis
    const cx = from[1] * to[2] - from[2] * to[1];
    const cy = from[2] * to[0] - from[0] * to[2];
    const cz = from[0] * to[1] - from[1] * to[0];
    const cLen = Math.hypot(cx, cy, cz) || 1;
    const amp = 0.28 * bell * orbitSign;
    ox = (cx / cLen) * amp;
    oy = (cy / cLen) * amp;
    oz = (cz / cLen) * amp;
  }

  const x = base[0] + ox;
  const y = base[1] + oy;
  const z = base[2] + oz;
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

/** Shared camera constants (single source of truth for Three.js & CSS3D). */
export const BASE_FOV_DEG = 34;
export const FLUSH_DIST = 8.6;

/**
 * Computes the exact CSS-pixel page ring radius and pullback distance from viewport size.
 * Ring radius satisfies R > w / (2 * tan(35.26°)) ≈ 0.707 * w so even FTO's 70.5° adjacent
 * cards never interpenetrate in 3D space.
 */
export function getOrbitLayoutPx(w: number, h: number): {
  pageRadiusPx: number;
  pullBackDistPx: number;
  worldToPx: number;
} {
  const halfH = Math.tan(((BASE_FOV_DEG / 2) * Math.PI) / 180) * FLUSH_DIST;
  const worldToPx = (h / 2) / halfH;
  const pageRadiusPx = Math.max(w * 0.78, h * 0.85, 560);
  const pullBackDistPx = Math.max(w * 1.15, 760);
  return { pageRadiusPx, pullBackDistPx, worldToPx };
}

/**
 * Builds the exact Three.js camera.matrixWorldInverse equivalent (column-major,
 * translation in CSS pixels) for a horizon-stabilized lookAt camera.
 */
export function buildLookAtViewMatrixPx(
  camPosPx: [number, number, number],
  targetPx: [number, number, number],
): number[] {
  let zx = camPosPx[0] - targetPx[0];
  let zy = camPosPx[1] - targetPx[1];
  let zz = camPosPx[2] - targetPx[2];
  const zLen = Math.hypot(zx, zy, zz) || 1;
  zx /= zLen;
  zy /= zLen;
  zz /= zLen;

  const ref = getWorldUpRef(zy);

  let xx = ref[1] * zz - ref[2] * zy;
  let xy = ref[2] * zx - ref[0] * zz;
  let xz = ref[0] * zy - ref[1] * zx;
  const xLen = Math.hypot(xx, xy, xz) || 1;
  xx /= xLen;
  xy /= xLen;
  xz /= xLen;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  const tx = -(xx * camPosPx[0] + xy * camPosPx[1] + xz * camPosPx[2]);
  const ty = -(yx * camPosPx[0] + yy * camPosPx[1] + yz * camPosPx[2]);
  const tz = -(zx * camPosPx[0] + zy * camPosPx[1] + zz * camPosPx[2]);

  return [
    xx, yx, zx, 0,
    xy, yy, zy, 0,
    xz, yz, zz, 0,
    tx, ty, tz, 1,
  ];
}

export type Quat = [number, number, number, number];

export function quatNormalize(q: Quat): Quat {
  const len = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / len, q[1] / len, q[2] / len, q[3] / len];
}

export function quatMultiply(a: Quat, b: Quat): Quat {
  const ax = a[0], ay = a[1], az = a[2], aw = a[3];
  const bx = b[0], by = b[1], bz = b[2], bw = b[3];
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

export function quatFromAxisAngle(
  axis: [number, number, number],
  angleRad: number,
): Quat {
  const len = Math.hypot(axis[0], axis[1], axis[2]) || 1;
  const half = angleRad * 0.5;
  const s = Math.sin(half);
  return [(axis[0] / len) * s, (axis[1] / len) * s, (axis[2] / len) * s, Math.cos(half)];
}

/**
 * Converts a right-handed orthonormal basis (columns: right, up, normal/back)
 * into a unit quaternion representing the exact camera world orientation.
 */
export function quatFromBasis(basis: OrbitalBasis): Quat {
  const m00 = basis.right[0], m01 = basis.up[0], m02 = basis.normal[0];
  const m10 = basis.right[1], m11 = basis.up[1], m12 = basis.normal[1];
  const m20 = basis.right[2], m21 = basis.up[2], m22 = basis.normal[2];
  const trace = m00 + m11 + m22;

  let x: number, y: number, z: number, w: number;
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1);
    w = 0.25 / s;
    x = (m21 - m12) * s;
    y = (m02 - m20) * s;
    z = (m10 - m01) * s;
  } else if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
    w = (m21 - m12) / s;
    x = 0.25 * s;
    y = (m01 + m10) / s;
    z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
    w = (m02 - m20) / s;
    x = (m01 + m10) / s;
    y = 0.25 * s;
    z = (m12 + m21) / s;
  } else {
    const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
    w = (m10 - m01) / s;
    x = (m02 + m20) / s;
    y = (m12 + m21) / s;
    z = 0.25 * s;
  }
  return quatNormalize([x, y, z, w]);
}

export function quatToBasis(qIn: Quat): OrbitalBasis {
  const [x, y, z, w] = quatNormalize(qIn);
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2;
  const yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;

  return {
    right: [1 - (yy + zz), xy + wz, xz - wy],
    up: [xy - wz, 1 - (xx + zz), yz + wx],
    normal: [xz + wy, yz - wx, 1 - (xx + yy)],
  };
}

export function quatSlerp(aIn: Quat, bIn: Quat, t: number): Quat {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped <= 0) return quatNormalize(aIn);
  if (clamped >= 1) return quatNormalize(bIn);

  const a = quatNormalize(aIn);
  let b = quatNormalize(bIn);
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];

  if (dot < 0) {
    dot = -dot;
    b = [-b[0], -b[1], -b[2], -b[3]];
  }

  if (dot > 0.9995) {
    return quatNormalize([
      a[0] + (b[0] - a[0]) * clamped,
      a[1] + (b[1] - a[1]) * clamped,
      a[2] + (b[2] - a[2]) * clamped,
      a[3] + (b[3] - a[3]) * clamped,
    ]);
  }

  const theta0 = Math.acos(Math.min(1, Math.max(-1, dot)));
  const sinTheta0 = Math.sin(theta0);
  const theta = theta0 * clamped;
  const sinTheta = Math.sin(theta);
  const s0 = Math.cos(theta) - (dot * sinTheta) / sinTheta0;
  const s1 = sinTheta / sinTheta0;

  return quatNormalize([
    a[0] * s0 + b[0] * s1,
    a[1] * s0 + b[1] * s1,
    a[2] * s0 + b[2] * s1,
    a[3] * s0 + b[3] * s1,
  ]);
}

/**
 * Exact Three.js camera.matrixWorldInverse equivalent (column-major, translation in CSS px)
 * constructed directly from an orthonormal camera basis — zero pole singularity or roll snap.
 */
export function buildViewMatrixFromBasisPx(
  basis: OrbitalBasis,
  camPosPx: [number, number, number],
): number[] {
  const [xx, xy, xz] = basis.right;
  const [yx, yy, yz] = basis.up;
  const [zx, zy, zz] = basis.normal;

  const tx = -(xx * camPosPx[0] + xy * camPosPx[1] + xz * camPosPx[2]);
  const ty = -(yx * camPosPx[0] + yy * camPosPx[1] + yz * camPosPx[2]);
  const tz = -(zx * camPosPx[0] + zy * camPosPx[1] + zz * camPosPx[2]);

  return [
    xx, yx, zx, 0,
    xy, yy, zy, 0,
    xz, yz, zz, 0,
    tx, ty, tz, 1,
  ];
}

/**
 * Smoothly interpolates camera orientation from `fromBasis` to `toBasis`:
 * - On `fto` during normal orbits, keeps exact pure `slerpUnitVec3` + horizon-stabilized Y-up.
 * - On `3x3` (and any interrupted transition), uses singularity-free quaternion slerp
 *   with a smooth C-infinity multi-axis `sin(pi*t)` twist so even U/D pole crossings and
 *   antipodal 180deg moves sweep gracefully across multiple 3D planes with zero cuts.
 */
export function sampleBasisFlight(
  fromBasis: OrbitalBasis,
  toBasis: OrbitalBasis,
  t: number,
  orbitSign: 1 | -1,
  event: PuzzleEvent,
  interrupted = false,
): OrbitalBasis {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped <= 0) {
    return {
      right: [...fromBasis.right],
      up: [...fromBasis.up],
      normal: [...fromBasis.normal],
    };
  }
  if (clamped >= 1) {
    return {
      right: [...toBasis.right],
      up: [...toBasis.up],
      normal: [...toBasis.normal],
    };
  }

  // Keep FTO's nailed horizon-stabilized orbital feel untouched on normal tab switches
  if (
    event === 'fto' &&
    !interrupted &&
    Math.abs(fromBasis.normal[1]) < 0.92 &&
    Math.abs(toBasis.normal[1]) < 0.92
  ) {
    const n = slerpUnitVec3(fromBasis.normal, toBasis.normal, clamped, orbitSign);
    if (Math.abs(n[1]) < 0.94) {
      const rx = n[2];
      const ry = 0;
      const rz = -n[0];
      const rLen = Math.hypot(rx, ry, rz) || 1;
      const right: [number, number, number] = [rx / rLen, ry / rLen, rz / rLen];
      const ux = n[1] * right[2] - n[2] * right[1];
      const uy = n[2] * right[0] - n[0] * right[2];
      const uz = n[0] * right[1] - n[1] * right[0];
      const uLen = Math.hypot(ux, uy, uz) || 1;
      return {
        normal: n,
        right,
        up: [ux / uLen, uy / uLen, uz / uLen],
      };
    }
  }

  const qFrom = quatFromBasis(fromBasis);
  const qTo = quatFromBasis(toBasis);
  const qBase = quatSlerp(qFrom, qTo, clamped);

  if (event === 'fto') {
    return quatToBasis(qBase);
  }

  // C1-smooth multi-plane curve for 3x3 orbits: sin^2(pi*t) has zero slope at both t=0 and t=1
  const dotNormals =
    fromBasis.normal[0] * toBasis.normal[0] +
    fromBasis.normal[1] * toBasis.normal[1] +
    fromBasis.normal[2] * toBasis.normal[2];
  const isCoplanarHoriz =
    Math.abs(fromBasis.normal[1]) < 0.12 && Math.abs(toBasis.normal[1]) < 0.12;
  const s = Math.sin(Math.PI * clamped);
  const bell = s * s;
  const damp = interrupted ? 0.52 : 1.0;

  let twistAngle = 0;
  let twistAxis: [number, number, number] = [1, 0, 0.3];
  if (dotNormals < -0.96) {
    // 180deg antipodal move: graceful tilted arc across multiple planes
    twistAngle = 0.44 * bell * orbitSign * damp;
    twistAxis = [0.82, 0.28 * orbitSign, 0.5];
  } else if (isCoplanarHoriz) {
    // Side-to-side move (e.g., F <-> R): smoothly lift over top/bottom edges
    twistAngle = 0.34 * bell * orbitSign * damp;
    twistAxis = [0.92, 0, 0.39 * orbitSign];
  } else {
    // Corner move (e.g., F <-> U, R <-> D): subtle multi-axis glide
    twistAngle = 0.20 * bell * orbitSign * damp;
    twistAxis = [0.55, 0.35 * orbitSign, 0.76];
  }

  const qTwist = quatFromAxisAngle(twistAxis, twistAngle);
  return quatToBasis(quatMultiply(qBase, qTwist));
}

export interface SpaceEntranceSample {
  /** Additional normalized horizontal offset keeping arrival outside its own side edge. */
  sideOffsetX: number;
  /** Subtle diagonal swoop in vertical space. */
  sideOffsetY: number;
  /** World-space Z depth relative to destination slot (< 0 = far deep space behind starfield). */
  depthZ: number;
  /** Scale multiplier during warp arrival/departure (never collapses to 0 inside the other puzzle). */
  scaleMul: number;
  /** Fast gyroscopic spin that smoothly brakes into resting rotation. */
  spinRad: number;
  /** Slight banking tilt into the curved slingshot arc. */
  bankRollRad: number;
  /** Opacity multiplier [0..1] for smooth starfield emergence. */
  opacity: number;
  /** Warp portal shock-ring opacity [0..1]. */
  portalAlpha: number;
  /** Warp portal shock-ring expansion scale multiplier. */
  portalScale: number;
  /** Radial spark-burst progress [0..1]. */
  sparkBurst: number;
}

/**
 * Computes a pure deep-space warp-ring entrance / departure sample so a second puzzle
 * ALWAYS arrives from its own deep-space corridor (never growing out of the other puzzle).
 */
export function evaluateSpaceEntrance(
  progress: number,
  puzzle: PuzzleEvent,
  kind: 'enter' | 'exit',
): SpaceEntranceSample {
  const t = clamp01(progress);
  const sideSign = puzzle === 'fto' ? -1 : 1;

  if (kind === 'enter') {
    const easePos = 1 - Math.pow(1 - t, 4); // snappy arrival, silky orbital brake
    const easeScale = 1 - Math.pow(1 - t, 3);
    const inv = 1 - easePos;
    const bank = Math.sin(Math.PI * t) * (1 - t * 0.35);

    // Portal ring blooms open rapidly as puzzle punches through, then dissipates cleanly
    const portalIn = easeOutCubic(clamp01(t / 0.16));
    const portalOut = 1 - easeInOutCubic(clamp01((t - 0.24) / 0.68));
    const portalAlpha = Math.max(0, portalIn * portalOut);

    return {
      sideOffsetX: sideSign * 1.18 * inv || 0,
      sideOffsetY: -sideSign * 0.34 * inv + Math.sin(Math.PI * t) * (-sideSign * 0.14) || 0,
      depthZ: -16.5 * inv || 0,
      scaleMul: 0.38 + 0.62 * easeScale,
      spinRad: sideSign * 2.35 * Math.pow(1 - t, 3) || 0,
      bankRollRad: -sideSign * 0.28 * bank || 0,
      opacity: easeOutCubic(clamp01(t / 0.24)),
      portalAlpha,
      portalScale: 0.44 + easeOutCubic(clamp01(t / 0.88)) * 1.85,
      sparkBurst: easeOutCubic(clamp01(t / 0.92)),
    };
  }

  // Exit: smooth slingshot back out into deep space along its own side corridor
  const easeExit = t * t * t; // gentle start, accelerating departure into hyperspace
  const rawFlash = Math.sin(Math.PI * clamp01(t / 0.62));
  const portalFlash = rawFlash < 1e-6 ? 0 : rawFlash;
  return {
    sideOffsetX: sideSign * 1.15 * easeExit || 0,
    sideOffsetY: sideSign * 0.26 * easeExit || 0,
    depthZ: -15.5 * easeExit || 0,
    scaleMul: 1 - 0.64 * easeExit,
    spinRad: -sideSign * 2.0 * easeExit || 0,
    bankRollRad: sideSign * 0.24 * Math.sin(Math.PI * t),
    opacity: 1 - easeInOutCubic(clamp01((t - 0.22) / 0.72)),
    portalAlpha: portalFlash * 0.72,
    portalScale: 1.55 - clamp01(t / 0.75) * 1.05,
    sparkBurst: easeOutCubic(clamp01(t / 0.78)),
  };
}

export const RETARGET_ORBIT_DURATION_SEC = 0.96;

export interface FlightStartState {
  pullBack: number;
  edgeFactor: number;
  fovDeg: number;
}

export interface FlightSample {
  active: boolean;
  camThetaT: number;
  pullBack: number;
  edgeFactor: number;
  fovDeg: number;
  /** Exact flight duration in seconds for this transition. */
  durationSec: number;
}

export function evaluateUnifiedFlight(
  elapsedSec: number,
  interrupted: boolean,
  start: FlightStartState,
): FlightSample {
  // Fresh un-interrupted tab-to-tab orbit uses the exact canonical 3-beat choreography
  if (!interrupted) {
    const s = evaluateCameraOrbit(elapsedSec);
    return {
      active: s.active,
      camThetaT: s.camThetaT,
      pullBack: s.pullBack,
      edgeFactor: s.edgeFactor,
      fovDeg: s.fovDeg,
      durationSec: SPACE_ORBIT_DURATION_SEC,
    };
  }

  // Interrupted mid-flight orbit -> new orbital tab: continue smoothly from exact live pose
  const dur = RETARGET_ORBIT_DURATION_SEC;
  if (elapsedSec >= dur) {
    return {
      active: false,
      camThetaT: 1,
      pullBack: 0,
      edgeFactor: 1,
      fovDeg: BASE_FOV_DEG,
      durationSec: dur,
    };
  }
  const p = clamp01(elapsedSec / dur);
  // Slight ease-out so redirecting mid-flight feels immediately responsive (no stall)
  const camThetaT = easeOutCubic(p) * 0.45 + easeInOutCubic(p) * 0.55;
  const peakPull = Math.max(start.pullBack, 0.92);
  let pullBack: number;
  if (p < 0.24) {
    pullBack = start.pullBack + (peakPull - start.pullBack) * easeOutCubic(p / 0.24);
  } else if (p < 0.58) {
    pullBack = peakPull;
  } else {
    pullBack = peakPull * (1 - easeInOutCubic((p - 0.58) / 0.42));
  }
  const edgeFactor =
    p < 0.52
      ? start.edgeFactor * (1 - easeOutCubic(p / 0.52))
      : easeOutCubic((p - 0.52) / 0.48);
  const targetFov = BASE_FOV_DEG + pullBack * 13;
  const fovDeg = start.fovDeg + (targetFov - start.fovDeg) * easeOutCubic(clamp01(p / 0.25));
  return {
    active: true,
    camThetaT,
    pullBack,
    edgeFactor,
    fovDeg,
    durationSec: dur,
  };
}
