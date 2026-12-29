import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceOrbitState,
  BASE_FOV_DEG,
  buildLookAtViewMatrixPx,
  buildViewMatrixFromBasisPx,
  createRandom3x3FaceMap,
  evaluateCameraOrbit,
  evaluateSpaceEntrance,
  evaluateUnifiedFlight,
  FLUSH_DIST,
  getOrbitalBasis,
  getOrbitLayoutPx,
  getOrbitViewsForEvent,
  getPuzzleStageSlot,
  getRoomLightShift,
  getTabFaceNormal,
  INITIAL_ORBIT_STATE,
  ORBIT_VIEWS,
  RETARGET_ORBIT_DURATION_SEC,
  sampleBasisFlight,
  sampleOrbitDirection,
  setActive3x3FaceMapForTest,
  shortestRingDelta,
  slerpUnitVec3,
  SPACE_ORBIT_DURATION_SEC,
  TAB_FACE_COLOR,
  TAB_FACE_NORMALS_3X3,
} from './orbit';

setActive3x3FaceMapForTest(TAB_FACE_NORMALS_3X3);

test('shortestRingDelta takes shortest path around the 4-face ring', () => {
  assert.equal(shortestRingDelta(0, 1), 1);
  assert.equal(shortestRingDelta(1, 0), -1);
  assert.equal(shortestRingDelta(3, 0), 1);
  assert.equal(shortestRingDelta(0, 3), -1);
  assert.equal(shortestRingDelta(0, 2), 2);
});

test('advanceOrbitState steps monotonically around a full 360deg loop', () => {
  let state = INITIAL_ORBIT_STATE;
  state = advanceOrbitState(state, 'stats');
  assert.equal(state.step, 1);
  state = advanceOrbitState(state, 'trainer');
  assert.equal(state.step, 2);
  state = advanceOrbitState(state, 'settings');
  assert.equal(state.step, 3);
  state = advanceOrbitState(state, 'timer');
  assert.equal(state.step, 4);
});

test('getTabFaceNormal returns normalized unit vectors for all orbital views', () => {
  for (const event of ['fto', '3x3'] as const) {
    for (const view of ORBIT_VIEWS) {
      const [x, y, z] = getTabFaceNormal(view, event);
      assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-6);
    }
  }
});

test('evaluateCameraOrbit zooms out first, holds wide during orbit, then zooms in to land', () => {
  const start = evaluateCameraOrbit(0);
  const zoomedOut = evaluateCameraOrbit(0.32);
  const midOrbit = evaluateCameraOrbit(0.62);
  const end = evaluateCameraOrbit(SPACE_ORBIT_DURATION_SEC + 0.05);

  assert.equal(start.active, true);
  assert.equal(start.pullBack, 0);
  assert.equal(start.camThetaT, 0);
  assert.equal(start.edgeFactor, 1);

  assert.equal(zoomedOut.pullBack, 1, 'camera fully pulled back before main orbit sweep');
  assert.equal(zoomedOut.edgeFactor, 0, 'puzzle centered inside page ring during orbit');

  assert.equal(midOrbit.pullBack, 1);
  assert.ok(midOrbit.camThetaT > 0.4 && midOrbit.camThetaT < 0.6);
  assert.ok(midOrbit.fovDeg > 44);

  assert.equal(end.active, false);
  assert.equal(end.pullBack, 0);
  assert.equal(end.camThetaT, 1);
  assert.equal(end.edgeFactor, 1);
});

test('TAB_FACE_COLOR and getRoomLightShift return valid values', () => {
  assert.match(TAB_FACE_COLOR.timer, /^#[0-9a-f]{6}$/i);
  assert.notDeepEqual(getRoomLightShift(0), getRoomLightShift(2));
});

test('getOrbitalBasis returns mutually orthogonal right-handed unit vectors for all views and events', () => {
  const dot = (a: [number, number, number], b: [number, number, number]) =>
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  for (const event of ['fto', '3x3'] as const) {
    for (const view of ORBIT_VIEWS) {
      const { right, up, normal } = getOrbitalBasis(view, event);
      assert.ok(Math.abs(Math.hypot(...right) - 1) < 1e-6);
      assert.ok(Math.abs(Math.hypot(...up) - 1) < 1e-6);
      assert.ok(Math.abs(Math.hypot(...normal) - 1) < 1e-6);
      assert.ok(Math.abs(dot(right, up)) < 1e-6);
      assert.ok(Math.abs(dot(right, normal)) < 1e-6);
      assert.ok(Math.abs(dot(up, normal)) < 1e-6);
      // Right-handed check: right × up === normal
      const cx = right[1] * up[2] - right[2] * up[1];
      const cy = right[2] * up[0] - right[0] * up[2];
      const cz = right[0] * up[1] - right[1] * up[0];
      assert.ok(Math.hypot(cx - normal[0], cy - normal[1], cz - normal[2]) < 1e-6);
    }
  }
});

test('slerpUnitVec3 handles antipodal 180deg opposite faces cleanly on both fto and 3x3', () => {
  const dot = (a: [number, number, number], b: [number, number, number]) =>
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const pairs: Array<[[number, number, number], [number, number, number]]> = [
    [getTabFaceNormal('timer', 'fto'), getTabFaceNormal('stats', 'fto')],
    [[0, 0, 1], [0, 0, -1]],
    [[0, 1, 0], [0, -1, 0]],
  ];
  for (const [from, to] of pairs) {
    assert.ok(dot(from, to) < -0.999, 'pair is antipodal');

    const midPos = slerpUnitVec3(from, to, 0.5, 1);
    const midNeg = slerpUnitVec3(from, to, 0.5, -1);

    assert.ok(Math.abs(Math.hypot(...midPos) - 1) < 1e-6);
    assert.ok(Math.abs(Math.hypot(...midNeg) - 1) < 1e-6);
    assert.ok(Math.abs(dot(midPos, from)) < 1e-6);
    assert.ok(Math.abs(dot(midPos, to)) < 1e-6);
    assert.ok(Math.abs(dot(midPos, midNeg) + 1) < 1e-6);
    assert.deepEqual(slerpUnitVec3(from, to, 0, 1), from);
    assert.deepEqual(slerpUnitVec3(from, to, 1, 1), to);
  }
});

test('createRandom3x3FaceMap leaves 2 faces empty and always spans multiple 3D planes', () => {
  let seed = 1337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let trial = 0; trial < 30; trial++) {
    const map = createRandom3x3FaceMap(rng);
    const faces = ORBIT_VIEWS.map((v) => map[v]);
    const unique = new Set(faces.map((f) => f.join(',')));
    assert.equal(unique.size, 4, 'must assign 4 distinct faces out of 6');
    assert.deepEqual(map.timer, [0, 0, 1], 'timer stays anchored to Green F');
    assert.ok(
      faces.some((f) => Math.abs(f[1]) > 0.5),
      'must include at least one U/D face so 3x3 orbits span multiple planes',
    );
  }
});

test('sampleOrbitDirection arcs 3x3 side-to-side and antipodal moves out of a single flat plane', () => {
  // Side-to-side F -> R must leave the Y=0 plane
  const midFR = sampleOrbitDirection([0, 0, 1], [1, 0, 0], 0.5, 1, '3x3');
  assert.ok(Math.abs(Math.hypot(...midFR) - 1) < 1e-6);
  assert.ok(Math.abs(midFR[1]) > 0.15, 'F -> R curves out of flat horizontal plane');

  // Antipodal F -> B must leave the Y=0 plane
  const midFB = sampleOrbitDirection([0, 0, 1], [0, 0, -1], 0.5, 1, '3x3');
  assert.ok(Math.abs(Math.hypot(...midFB) - 1) < 1e-6);
  assert.ok(Math.abs(midFB[1]) > 0.2, 'F -> B sweeps diagonally across multiple planes');

  // Endpoints remain exact
  assert.deepEqual(sampleOrbitDirection([0, 0, 1], [1, 0, 0], 0, 1, '3x3'), [0, 0, 1]);
  assert.deepEqual(sampleOrbitDirection([0, 0, 1], [1, 0, 0], 1, 1, '3x3'), [1, 0, 0]);
});

test('CSS3D camera + page matrices project all 4 viewport corners onto exact screen coordinates at rest', () => {
  const w = 1440;
  const h = 900;
  const { pageRadiusPx, worldToPx } = getOrbitLayoutPx(w, h);
  const fovPx = (h / 2) / Math.tan(((BASE_FOV_DEG / 2) * Math.PI) / 180);
  const flushDistPx = FLUSH_DIST * worldToPx;

  const corners: [number, number][] = [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [-w / 2, h / 2],
    [w / 2, h / 2],
  ];

  for (const event of ['fto', '3x3'] as const) {
    for (const view of ORBIT_VIEWS) {
      const { right, up, normal } = getOrbitalBasis(view, event);
      const px = normal[0] * pageRadiusPx;
      const py = normal[1] * pageRadiusPx;
      const pz = normal[2] * pageRadiusPx;
      const camPos: [number, number, number] = [
        normal[0] * (pageRadiusPx + flushDistPx),
        normal[1] * (pageRadiusPx + flushDistPx),
        normal[2] * (pageRadiusPx + flushDistPx),
      ];
      const m = buildLookAtViewMatrixPx(camPos, [px, py, pz]);

      for (const [lx, ly] of corners) {
        // Page matrix: matrix3d(r, -u, n, p) * [lx, ly, 0, 1]
        const wx = px + lx * right[0] - ly * up[0];
        const wy = py + lx * right[1] - ly * up[1];
        const wz = pz + lx * right[2] - ly * up[2];
        // Camera matrix (negating row 1 for CSS Y-down) + translateZ(fovPx)
        const cx = m[0] * wx + m[4] * wy + m[8] * wz + m[12];
        const cy = -(m[1] * wx + m[5] * wy + m[9] * wz + m[13]);
        const cz = m[2] * wx + m[6] * wy + m[10] * wz + m[14] + fovPx;
        // Perspective divide
        const denom = fovPx - cz;
        const sx = (cx * fovPx) / denom;
        const sy = (cy * fovPx) / denom;
        assert.ok(Math.abs(sx - lx) < 1e-9, `${event}/${view} X drift ${sx - lx}`);
        assert.ok(Math.abs(sy - ly) < 1e-9, `${event}/${view} Y drift ${sy - ly}`);
      }
    }
  }
});

test('sampleBasisFlight is singularity-free with zero roll snaps across all 3x3 face pairs', () => {
  const dot = (a: [number, number, number], b: [number, number, number]) =>
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  // Test with F, U, R, D, B, L layouts
  const layouts = [
    TAB_FACE_NORMALS_3X3,
    { timer: [0, 0, 1] as [number, number, number], stats: [0, 0, -1] as [number, number, number], trainer: [-1, 0, 0] as [number, number, number], settings: [0, 1, 0] as [number, number, number] },
  ];

  for (const layout of layouts) {
    setActive3x3FaceMapForTest(layout);
    for (const fromView of ORBIT_VIEWS) {
      for (const toView of ORBIT_VIEWS) {
        if (fromView === toView) continue;
        const fromBasis = getOrbitalBasis(fromView, '3x3');
        const toBasis = getOrbitalBasis(toView, '3x3');

        let prev = sampleBasisFlight(fromBasis, toBasis, 0, 1, '3x3', false);
        assert.ok(dot(prev.normal, fromBasis.normal) > 0.999999);
        assert.ok(dot(prev.up, fromBasis.up) > 0.999999);

        const steps = 120;
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          const cur = sampleBasisFlight(fromBasis, toBasis, t, 1, '3x3', false);
          // Orthonormality check
          assert.ok(Math.abs(Math.hypot(...cur.right) - 1) < 1e-5);
          assert.ok(Math.abs(Math.hypot(...cur.up) - 1) < 1e-5);
          assert.ok(Math.abs(Math.hypot(...cur.normal) - 1) < 1e-5);
          assert.ok(Math.abs(dot(cur.right, cur.up)) < 1e-5);
          // Smoothness check: NO sudden roll flip or pole snap between consecutive samples!
          const stepUp = Math.acos(Math.max(-1, Math.min(1, dot(prev.up, cur.up))));
          const stepN = Math.acos(Math.max(-1, Math.min(1, dot(prev.normal, cur.normal))));
          assert.ok(stepUp < 0.08, `${fromView}->${toView} up jump ${stepUp} at t=${t}`);
          assert.ok(stepN < 0.08, `${fromView}->${toView} normal jump ${stepN} at t=${t}`);
          prev = cur;
        }
        assert.ok(dot(prev.normal, toBasis.normal) > 0.999999);
        assert.ok(dot(prev.up, toBasis.up) > 0.999999);
      }
    }
  }
  // Restore canonical test layout
  setActive3x3FaceMapForTest(TAB_FACE_NORMALS_3X3);
});

test('buildViewMatrixFromBasisPx matches buildLookAtViewMatrixPx exactly on all resting faces', () => {
  const w = 1440;
  const h = 900;
  const { pageRadiusPx, worldToPx } = getOrbitLayoutPx(w, h);
  const dist = pageRadiusPx + FLUSH_DIST * worldToPx;

  for (const event of ['fto', '3x3'] as const) {
    for (const view of ORBIT_VIEWS) {
      const basis = getOrbitalBasis(view, event);
      const camPos: [number, number, number] = [
        basis.normal[0] * dist,
        basis.normal[1] * dist,
        basis.normal[2] * dist,
      ];
      const target: [number, number, number] = [
        basis.normal[0] * pageRadiusPx,
        basis.normal[1] * pageRadiusPx,
        basis.normal[2] * pageRadiusPx,
      ];
      const mBasis = buildViewMatrixFromBasisPx(basis, camPos);
      const mLook = buildLookAtViewMatrixPx(camPos, target);
      for (let i = 0; i < 16; i++) {
        assert.ok(Math.abs(mBasis[i] - mLook[i]) < 1e-6, `${event}/${view} m[${i}] mismatch`);
      }
    }
  }
});

test('evaluateUnifiedFlight matches canonical orbit and seamlessly retargets mid-flight', () => {
  // Fresh un-interrupted orbit uses SPACE_ORBIT_DURATION_SEC
  const freshStart = evaluateUnifiedFlight(0, false, { pullBack: 0, edgeFactor: 1, fovDeg: BASE_FOV_DEG });
  const freshEnd = evaluateUnifiedFlight(SPACE_ORBIT_DURATION_SEC + 0.01, false, { pullBack: 0, edgeFactor: 1, fovDeg: BASE_FOV_DEG });
  assert.equal(freshStart.active, true);
  assert.equal(freshStart.pullBack, 0);
  assert.equal(freshStart.edgeFactor, 1);
  assert.equal(freshStart.durationSec, SPACE_ORBIT_DURATION_SEC);
  assert.equal(freshEnd.active, false);
  assert.equal(freshEnd.pullBack, 0);
  assert.equal(freshEnd.edgeFactor, 1);
  assert.equal(freshEnd.fovDeg, BASE_FOV_DEG);

  // Interrupted mid-flight retargeting preserves exact live start state with ZERO jump
  const liveMid = { pullBack: 0.78, edgeFactor: 0.12, fovDeg: 44.1 };
  const retarget0 = evaluateUnifiedFlight(0, true, liveMid);
  assert.ok(Math.abs(retarget0.pullBack - liveMid.pullBack) < 1e-6);
  assert.ok(Math.abs(retarget0.edgeFactor - liveMid.edgeFactor) < 1e-6);
  assert.ok(Math.abs(retarget0.fovDeg - liveMid.fovDeg) < 1e-6);
  const retargetEnd = evaluateUnifiedFlight(RETARGET_ORBIT_DURATION_SEC + 0.01, true, liveMid);
  assert.equal(retargetEnd.active, false);
  assert.equal(retargetEnd.edgeFactor, 1);
  assert.equal(retargetEnd.pullBack, 0);
  assert.equal(retargetEnd.fovDeg, BASE_FOV_DEG);
});

test('getOrbitViewsForEvent exposes Trainer only on FTO', () => {
  assert.deepEqual(getOrbitViewsForEvent('fto'), ['timer', 'stats', 'trainer', 'settings']);
  assert.deepEqual(getOrbitViewsForEvent('3x3'), ['timer', 'stats', 'settings']);
  let s = INITIAL_ORBIT_STATE;
  s = advanceOrbitState(s, 'stats', '3x3');
  assert.equal(s.step, 1);
  s = advanceOrbitState(s, 'settings', '3x3');
  assert.equal(s.step, 2);
  s = advanceOrbitState(s, 'timer', '3x3');
  assert.equal(s.step, 3);
});

test('getPuzzleStageSlot enforces exact resting placements across Timer, Stats, Trainer, and Studio', () => {
  // Timer: FTO top, 3x3 bottom, each separate
  assert.equal(getPuzzleStageSlot('timer', 'fto', 'both', 'fto').y, 1);
  assert.equal(getPuzzleStageSlot('timer', 'fto', 'both', 'fto').visible, true);
  assert.equal(getPuzzleStageSlot('timer', 'fto', 'both', '3x3').visible, false);
  assert.equal(getPuzzleStageSlot('timer', '3x3', 'both', '3x3').y, -1);
  assert.equal(getPuzzleStageSlot('timer', '3x3', 'both', '3x3').visible, true);
  assert.equal(getPuzzleStageSlot('timer', '3x3', 'both', 'fto').visible, false);

  // Stats: FTO left, 3x3 right, each separate
  assert.equal(getPuzzleStageSlot('stats', 'fto', 'both', 'fto').x, -1);
  assert.equal(getPuzzleStageSlot('stats', 'fto', 'both', 'fto').visible, true);
  assert.equal(getPuzzleStageSlot('stats', 'fto', 'both', '3x3').visible, false);
  assert.equal(getPuzzleStageSlot('stats', '3x3', 'both', '3x3').x, 1);
  assert.equal(getPuzzleStageSlot('stats', '3x3', 'both', '3x3').visible, true);
  assert.equal(getPuzzleStageSlot('stats', '3x3', 'both', 'fto').visible, false);

  // Trainer: FTO centered, 3x3 hidden
  const trainerFto = getPuzzleStageSlot('trainer', 'fto', 'both', 'fto');
  assert.equal(trainerFto.x, 0);
  assert.equal(trainerFto.y, 0);
  assert.equal(trainerFto.visible, true);
  assert.equal(getPuzzleStageSlot('trainer', 'fto', 'both', '3x3').visible, false);

  // Studio shared: FTO left, 3x3 right, both visible
  const studioBothFto = getPuzzleStageSlot('settings', 'fto', 'both', 'fto');
  const studioBothCube = getPuzzleStageSlot('settings', 'fto', 'both', '3x3');
  assert.equal(studioBothFto.visible, true);
  assert.equal(studioBothCube.visible, true);
  assert.equal(studioBothFto.x, -1);
  assert.equal(studioBothCube.x, 1);

  // Studio editing FTO only: FTO centered, 3x3 moved offscreen
  const studioOnlyFto = getPuzzleStageSlot('settings', 'fto', 'fto', 'fto');
  const studioOtherCube = getPuzzleStageSlot('settings', 'fto', 'fto', '3x3');
  assert.equal(studioOnlyFto.x, 0);
  assert.equal(studioOnlyFto.y, 0);
  assert.equal(studioOnlyFto.visible, true);
  assert.equal(studioOtherCube.visible, false);
  assert.ok(studioOtherCube.x > 1.2);

  // Studio editing 3x3 only: 3x3 centered, FTO moved offscreen
  const studioOnlyCube = getPuzzleStageSlot('settings', '3x3', '3x3', '3x3');
  const studioOtherFto = getPuzzleStageSlot('settings', '3x3', '3x3', 'fto');
  assert.equal(studioOnlyCube.x, 0);
  assert.equal(studioOnlyCube.y, 0);
  assert.equal(studioOnlyCube.visible, true);
  assert.equal(studioOtherFto.visible, false);
  assert.ok(studioOtherFto.x < -1.2);
});

test('advanceOrbitState with explicit fromView handles FTO Studio to 3x3 navigation cleanly', () => {
  // Simulate coming from FTO Studio (lastIndex = 3) into 3x3 mode
  const fromFtoStudio = { step: 3, direction: 1 as const, lastIndex: 3 };
  // On 3x3, settings is index 2 and timer is index 0 -> shortest delta is +1
  const toTimer = advanceOrbitState(fromFtoStudio, 'timer', '3x3', 'settings');
  assert.equal(toTimer.step, 4);
  assert.equal(toTimer.direction, 1);
  assert.equal(toTimer.lastIndex, 0);

  // Going settings (2) -> stats (1) -> shortest delta is -1
  const toStats = advanceOrbitState(fromFtoStudio, 'stats', '3x3', 'settings');
  assert.equal(toStats.step, 2);
  assert.equal(toStats.direction, -1);
  assert.equal(toStats.lastIndex, 1);
});

test('evaluateSpaceEntrance keeps FTO and 3x3 strictly separated in deep space with clean portal FX', () => {
  const ftoStart = evaluateSpaceEntrance(0, 'fto', 'enter');
  const cubeStart = evaluateSpaceEntrance(0, '3x3', 'enter');
  assert.ok(ftoStart.sideOffsetX < -1.0, 'FTO arrives from far left corridor');
  assert.ok(cubeStart.sideOffsetX > 1.0, '3x3 arrives from far right corridor');
  assert.ok(ftoStart.depthZ < -12, 'arrives from deep space behind starfield');
  assert.ok(ftoStart.scaleMul >= 0.35, 'never inflates from zero inside the other puzzle');

  const ftoMid = evaluateSpaceEntrance(0.28, 'fto', 'enter');
  assert.ok(ftoMid.portalAlpha > 0.5, 'warp ring blooms brightly during entry');
  assert.ok(ftoMid.portalScale > 0.8);

  const ftoEnd = evaluateSpaceEntrance(1, 'fto', 'enter');
  assert.equal(ftoEnd.sideOffsetX, 0);
  assert.equal(ftoEnd.depthZ, 0);
  assert.equal(ftoEnd.scaleMul, 1);
  assert.equal(ftoEnd.spinRad, 0);
  assert.equal(ftoEnd.portalAlpha, 0);
  assert.equal(ftoEnd.opacity, 1);

  const cubeExitEnd = evaluateSpaceEntrance(1, '3x3', 'exit');
  assert.ok(cubeExitEnd.sideOffsetX > 1.0, 'exits back along its own right corridor');
  assert.ok(cubeExitEnd.depthZ < -12, 'recedes deep into space');
  assert.equal(cubeExitEnd.opacity, 0);
  assert.equal(cubeExitEnd.portalAlpha, 0);
});
