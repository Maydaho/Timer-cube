import { useEffect, useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  BASE_FOV_DEG,
  evaluateSpaceEntrance,
  evaluateUnifiedFlight,
  FlightStartState,
  FLUSH_DIST,
  getOrbitalBasis,
  getOrbitLayoutPx,
  getOrbitViewsForEvent,
  getPuzzleStageSlot,
  getTabFaceNormal,
  OrbitalBasis,
  quatFromBasis,
  sampleBasisFlight,
  shortestRingDelta,
} from '../core/orbit';
import {
  publishCameraFrame,
  SharedCameraFrame,
  subscribeCameraFrame,
} from '../core/orbitBus';
import { buildCube3x3Mesh, buildFtoMesh, disposeGroup } from '../three/puzzleMeshes';
import { AppView, PuzzleEvent, StudioThemeScope } from '../types/app';

interface LivingPuzzleStageProps {
  activeView: AppView;
  orbitStep: number;
  activeEvent: PuzzleEvent;
  studioThemeScope: StudioThemeScope;
  accentHex: string;
  ftoAccentHex: string;
  cubeAccentHex: string;
  bgHex: string;
  secondaryHex: string;
  mode: 'dark' | 'light';
  glowStrength: number; // 0..100
  visible: boolean;
  padState: 'idle' | 'holding' | 'ready';
  reducedMotion: boolean;
}

interface PuzzleActorState {
  x: number;
  y: number;
  scale: number;
  presence: number;
  spinAngle: number;
  restMix: number;
  fromX: number;
  fromY: number;
  fromScale: number;
  fromPresence: number;
  fromSpinQuat: THREE.Quaternion;
  targetVisible: boolean;
  warpKind: 'none' | 'enter' | 'exit';
  warpElapsed: number;
  warpDelay: number;
  warpDuration: number;
  warpAnchorX: number;
  warpAnchorY: number;
}

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return true;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
})();

function buildThemeEnvironment(
  pmrem: THREE.PMREMGenerator,
  bgHex: string,
  accentHex: string,
  secondaryHex: string,
  mode: 'dark' | 'light',
): THREE.Texture {
  const envScene = new THREE.Scene();
  const bgColor = new THREE.Color(bgHex);
  const accentColor = new THREE.Color(accentHex);
  const secondaryColor = new THREE.Color(secondaryHex);
  const warmWhite = new THREE.Color('#fff4e6');

  const domeGeo = new THREE.SphereGeometry(20, 24, 16);
  const domeColor =
    mode === 'dark'
      ? bgColor.clone().multiplyScalar(0.85)
      : bgColor.clone().multiplyScalar(0.92);
  const domeMat = new THREE.MeshBasicMaterial({
    color: domeColor,
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const keyCardGeo = new THREE.PlaneGeometry(14, 12);
  const keyCardColor = accentColor.clone().lerp(warmWhite, mode === 'dark' ? 0.42 : 0.65);
  const keyCardMat = new THREE.MeshBasicMaterial({
    color: keyCardColor.multiplyScalar(mode === 'dark' ? 2.6 : 1.7),
    side: THREE.DoubleSide,
  });
  const keyCard = new THREE.Mesh(keyCardGeo, keyCardMat);
  keyCard.position.set(-9, 8, 7);
  keyCard.lookAt(0, 0, 0);
  envScene.add(keyCard);

  const washCardGeo = new THREE.PlaneGeometry(11, 8);
  const washCardColor = secondaryColor.clone().lerp(accentColor, 0.45);
  const washCardMat = new THREE.MeshBasicMaterial({
    color: washCardColor.multiplyScalar(mode === 'dark' ? 0.72 : 0.8),
    side: THREE.DoubleSide,
  });
  const washCard = new THREE.Mesh(washCardGeo, washCardMat);
  washCard.position.set(-10, -2, 3);
  washCard.lookAt(0, 0, 0);
  envScene.add(washCard);

  const rimCardGeo = new THREE.PlaneGeometry(11, 10);
  const rimCardColor =
    mode === 'dark'
      ? accentColor.clone().lerp(warmWhite, 0.25).multiplyScalar(1.1)
      : new THREE.Color('#ffffff').multiplyScalar(0.8);
  const rimCardMat = new THREE.MeshBasicMaterial({
    color: rimCardColor,
    side: THREE.DoubleSide,
  });
  const rimCard = new THREE.Mesh(rimCardGeo, rimCardMat);
  rimCard.position.set(10, 2, -6);
  rimCard.lookAt(0, 0, 0);
  envScene.add(rimCard);

  const envTex = pmrem.fromScene(envScene, 0.055).texture;

  domeGeo.dispose();
  domeMat.dispose();
  keyCardGeo.dispose();
  keyCardMat.dispose();
  washCardGeo.dispose();
  washCardMat.dispose();
  rimCardGeo.dispose();
  rimCardMat.dispose();

  return envTex;
}

function buildStarfield(): { points: THREE.Points; material: THREE.PointsMaterial } {
  const count = 340;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  let seed = 42197;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < count; i++) {
    const u = rand();
    const v = rand();
    const theta = u * 2 * Math.PI;
    const phi = Math.acos(2 * v - 1);
    const radius = 14 + rand() * 34;

    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = radius * Math.cos(phi);

    const tint = 0.65 + rand() * 0.35;
    colors[i * 3] = tint;
    colors[i * 3 + 1] = tint * (0.9 + rand() * 0.1);
    colors[i * 3 + 2] = tint * (0.82 + rand() * 0.18);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: 0.095,
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    sizeAttenuation: true,
  });

  const points = new THREE.Points(geo, material);
  points.name = 'deep-space-stars';
  return { points, material };
}

interface PortalFx {
  group: THREE.Group;
  outerRing: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  innerRing: THREE.Mesh;
  innerMat: THREE.MeshBasicMaterial;
  sparks: THREE.Points;
  sparkMat: THREE.PointsMaterial;
  sparkGeo: THREE.BufferGeometry;
  sparkDirs: Float32Array;
  sparkSpeeds: Float32Array;
  sparkPositions: Float32Array;
  dispose: () => void;
}

function buildPortalFx(seedInit: number): PortalFx {
  const group = new THREE.Group();
  group.visible = false;

  const outerGeo = new THREE.RingGeometry(0.92, 1.0, 64);
  const outerMat = new THREE.MeshBasicMaterial({
    color: 0xe0a96d,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const outerRing = new THREE.Mesh(outerGeo, outerMat);
  group.add(outerRing);

  const innerGeo = new THREE.RingGeometry(0.56, 0.61, 64);
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0xfff4e6,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const innerRing = new THREE.Mesh(innerGeo, innerMat);
  group.add(innerRing);

  const count = 32;
  const sparkPositions = new Float32Array(count * 3);
  const sparkDirs = new Float32Array(count * 3);
  const sparkSpeeds = new Float32Array(count);

  let seed = seedInit >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.25;
    const zSpread = (rand() - 0.5) * 0.9;
    const vx = Math.cos(angle);
    const vy = Math.sin(angle);
    const vz = zSpread;
    const len = Math.hypot(vx, vy, vz) || 1;
    sparkDirs[i * 3] = vx / len;
    sparkDirs[i * 3 + 1] = vy / len;
    sparkDirs[i * 3 + 2] = vz / len;
    sparkSpeeds[i] = 1.15 + rand() * 1.95;
  }

  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  const sparkMat = new THREE.PointsMaterial({
    color: 0xffe8c8,
    size: 0.14,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  group.add(sparks);

  return {
    group,
    outerRing,
    outerMat,
    innerRing,
    innerMat,
    sparks,
    sparkMat,
    sparkGeo,
    sparkDirs,
    sparkSpeeds,
    sparkPositions,
    dispose: () => {
      outerGeo.dispose();
      outerMat.dispose();
      innerGeo.dispose();
      innerMat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
    },
  };
}

function getTargetScaleForSlot(
  scaleMode: 'edge' | 'center' | 'studio-center',
  metrics: { edgeScale: number; centerScale: number },
  puzzle: PuzzleEvent,
  view: AppView,
): number {
  if (scaleMode === 'studio-center') {
    return metrics.centerScale * (puzzle === 'fto' ? 1.24 : 1.18);
  }
  if (scaleMode === 'center') {
    return metrics.centerScale * 1.12;
  }
  if (view === 'settings') {
    // Both puzzles displayed side-by-side on Studio
    return metrics.edgeScale * (puzzle === 'fto' ? 0.90 : 0.86);
  }
  return metrics.edgeScale * (puzzle === 'fto' ? 1.0 : 0.96);
}

export function LivingPuzzleStage({
  activeView,
  orbitStep,
  activeEvent,
  studioThemeScope,
  accentHex,
  ftoAccentHex,
  cubeAccentHex,
  bgHex,
  secondaryHex,
  mode,
  glowStrength,
  visible,
  padState,
  reducedMotion,
}: LivingPuzzleStageProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  // Keep overall canvas opacity smoothly tied to the active view while individual puzzles
  // animate their own exact presence/positions inside WebGL.
  const viewOpacity =
    activeView === 'timer'
      ? 0.96
      : activeView === 'settings'
        ? studioThemeScope === 'both'
          ? 0.86
          : 0.92
        : activeView === 'trainer'
          ? 0.62
          : 0.78;
  const targetOpacity = visible ? viewOpacity : 0;

  const propsRef = useRef({
    activeView,
    orbitStep,
    activeEvent,
    studioThemeScope,
    accentHex,
    ftoAccentHex,
    cubeAccentHex,
    bgHex,
    secondaryHex,
    mode,
    glowStrength,
    visible,
    padState,
    reducedMotion,
  });
  const triggerRef = useRef<(() => void) | null>(null);
  const rebuildEnvRef = useRef<(() => void) | null>(null);
  const startFlightRef = useRef<
    ((prevView: AppView, prevEvent: PuzzleEvent, nextView: AppView, nextEvent: PuzzleEvent) => void) | null
  >(null);

  const prevViewRef = useRef<AppView>(activeView);
  const prevStepRef = useRef<number>(orbitStep);
  const prevEventRef = useRef<PuzzleEvent>(activeEvent);

  propsRef.current = {
    activeView,
    orbitStep,
    activeEvent,
    studioThemeScope,
    accentHex,
    ftoAccentHex,
    cubeAccentHex,
    bgHex,
    secondaryHex,
    mode,
    glowStrength,
    visible,
    padState,
    reducedMotion,
  };

  // useLayoutEffect guarantees Three.js starts the flight on the EXACT SAME commit as SpaceTravelStage
  useLayoutEffect(() => {
    const pv = prevViewRef.current;
    const ps = prevStepRef.current;
    const pe = prevEventRef.current;
    prevViewRef.current = activeView;
    prevStepRef.current = orbitStep;
    prevEventRef.current = activeEvent;

    if (pv !== activeView || ps !== orbitStep) {
      startFlightRef.current?.(pv, pe, activeView, activeEvent);
    }
    triggerRef.current?.();
  }, [activeView, orbitStep, activeEvent, studioThemeScope, visible, padState, reducedMotion, glowStrength, mode, ftoAccentHex, cubeAccentHex]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      rebuildEnvRef.current?.();
      triggerRef.current?.();
    }, 60);
    return () => window.clearTimeout(id);
  }, [bgHex, accentHex, secondaryHex, mode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      BASE_FOV_DEG,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      140,
    );
    camera.position.set(0, 0, FLUSH_DIST);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    let currentEnvTex = buildThemeEnvironment(
      pmrem,
      propsRef.current.bgHex,
      propsRef.current.accentHex,
      propsRef.current.secondaryHex,
      propsRef.current.mode,
    );
    scene.environment = currentEnvTex;

    const hemi = new THREE.HemisphereLight(0xf3dfd2, 0x62444a, 0.65);
    scene.add(hemi);

    const cornerKeyLight = new THREE.DirectionalLight(0xffe8d2, 2.2);
    cornerKeyLight.position.set(-5.8, 5.4, 4.4);
    scene.add(cornerKeyLight);

    const cornerAccentLight = new THREE.PointLight(0xe0a96d, 11, 28, 1.5);
    cornerAccentLight.position.set(-4.4, 3.6, 3.2);
    scene.add(cornerAccentLight);

    // Individual subtle rim lights so FTO & 3x3 reflect their own themes when side-by-side in Studio
    const ftoTintLight = new THREE.PointLight(0xe0a96d, 0, 18, 1.6);
    const cubeTintLight = new THREE.PointLight(0xe0a96d, 0, 18, 1.6);
    scene.add(ftoTintLight);
    scene.add(cubeTintLight);

    const backRimLight = new THREE.DirectionalLight(0xffffff, 0.72);
    backRimLight.position.set(5.4, -1.6, -4.5);
    scene.add(backRimLight);

    const { points: starfield, material: starMat } = buildStarfield();
    scene.add(starfield);

    // Independent pivots so FTO and 3x3 can sit on opposite sides in Studio and glide smoothly anywhere
    const ftoPivot = new THREE.Group();
    const ftoSpinPivot = new THREE.Group();
    const ftoGroup = buildFtoMesh();
    ftoSpinPivot.add(ftoGroup);
    ftoPivot.add(ftoSpinPivot);
    scene.add(ftoPivot);

    const cubePivot = new THREE.Group();
    const cubeSpinPivot = new THREE.Group();
    const cubeGroup = buildCube3x3Mesh();
    cubeSpinPivot.add(cubeGroup);
    cubePivot.add(cubeSpinPivot);
    scene.add(cubePivot);

    // Lightweight additive warp-portal rings & stardust bursts for cool deep-space puzzle arrivals/exits
    const ftoPortal = buildPortalFx(91823);
    const cubePortal = buildPortalFx(47291);
    scene.add(ftoPortal.group);
    scene.add(cubePortal.group);

    const initialBasis = getOrbitalBasis(
      propsRef.current.activeView,
      propsRef.current.activeEvent,
    );
    const cloneBasis = (b: OrbitalBasis): OrbitalBasis => ({
      right: [...b.right] as [number, number, number],
      up: [...b.up] as [number, number, number],
      normal: [...b.normal] as [number, number, number],
    });

    const getOrbitMetrics = () => {
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      const aspect = w / h;
      const halfH = Math.tan(THREE.MathUtils.degToRad(BASE_FOV_DEG / 2)) * FLUSH_DIST;
      const halfW = halfH * aspect;
      const narrow = w < 768;

      const { pageRadiusPx, pullBackDistPx, worldToPx } = getOrbitLayoutPx(w, h);
      const pageRadiusWorld = pageRadiusPx / worldToPx;
      const pullBackDistWorld = pullBackDistPx / worldToPx;

      const edgeScale = narrow ? 0.9 : Math.min(1.88, Math.max(1.46, aspect * 1.12));
      const puzzleRadius = 1.48 * edgeScale;
      const visibleDepth = puzzleRadius * 0.8;

      return {
        radiusX: halfW + puzzleRadius - visibleDepth * (narrow ? 0.96 : 1.16),
        radiusY: halfH + puzzleRadius - visibleDepth * 1.12,
        edgeScale,
        centerScale: narrow ? 0.72 : 1.02,
        worldToPx,
        pageRadiusPx,
        pageRadiusWorld,
        pullBackDistWorld,
      };
    };

    const initMetrics = getOrbitMetrics();
    const initFtoSlot = getPuzzleStageSlot(
      propsRef.current.activeView,
      propsRef.current.activeEvent,
      propsRef.current.studioThemeScope,
      'fto',
    );
    const initCubeSlot = getPuzzleStageSlot(
      propsRef.current.activeView,
      propsRef.current.activeEvent,
      propsRef.current.studioThemeScope,
      '3x3',
    );

    const makeActor = (slot: ReturnType<typeof getPuzzleStageSlot>, puzzle: PuzzleEvent): PuzzleActorState => {
      const s = getTargetScaleForSlot(slot.scaleMode, initMetrics, puzzle, propsRef.current.activeView);
      return {
        x: slot.x,
        y: slot.y,
        scale: s,
        presence: slot.presence,
        spinAngle: 0,
        restMix: 1,
        fromX: slot.x,
        fromY: slot.y,
        fromScale: s,
        fromPresence: slot.presence,
        fromSpinQuat: new THREE.Quaternion(),
        targetVisible: slot.visible,
        warpKind: 'none',
        warpElapsed: 0,
        warpDelay: 0,
        warpDuration: 1.05,
        warpAnchorX: slot.x,
        warpAnchorY: slot.y,
      };
    };

    const ftoActor = makeActor(initFtoSlot, 'fto');
    const cubeActor = makeActor(initCubeSlot, '3x3');

    const cur = {
      orbitMix: 1,
      parallaxX: 0,
      parallaxY: 0,
      basis: cloneBasis(initialBasis),
      pullBack: 0,
      fov: BASE_FOV_DEG,
    };

    const flight: {
      active: boolean;
      interrupted: boolean;
      startMs: number | null;
      fromBasis: OrbitalBasis;
      toBasis: OrbitalBasis;
      startState: FlightStartState;
      orbitSign: 1 | -1;
      fromParallaxX: number;
      fromParallaxY: number;
    } = {
      active: false,
      interrupted: false,
      startMs: null,
      fromBasis: cloneBasis(initialBasis),
      toBasis: cloneBasis(initialBasis),
      startState: {
        pullBack: 0,
        edgeFactor: 1,
        fovDeg: BASE_FOV_DEG,
      },
      orbitSign: 1,
      fromParallaxX: 0,
      fromParallaxY: 0,
    };

    const pointer = { x: 0, y: 0 };
    let lastTime = performance.now();
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const tmpQuat = new THREE.Quaternion();
    const identityQuat = new THREE.Quaternion();
    const camBack = new THREE.Vector3();
    const curRight = new THREE.Vector3();
    const curUp = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();
    const ambientQuat = new THREE.Quaternion();
    const tiltQuatX = new THREE.Quaternion();
    const tiltQuatY = new THREE.Quaternion();
    const axisX = new THREE.Vector3(1, 0, 0);
    const axisY = new THREE.Vector3(0, 1, 0);
    const ftoCornerAxis = new THREE.Vector3(0, 1, 0);
    const cubeCenterAxis = new THREE.Vector3(0.36, 0.90, 0.24).normalize();
    const warpSpinQuat = new THREE.Quaternion();
    const warpBankQuat = new THREE.Quaternion();
    const axisZ = new THREE.Vector3(0, 0, 1);
    const invMatrixBuf = new Array<number>(16).fill(0);
    const warmWhiteColor = new THREE.Color('#fff4e6');

    const emitCameraFrame = (
      active: boolean,
      pullBack: number,
      edgeFactor: number,
      basis: OrbitalBasis,
      pageRadiusPx: number,
      worldToPx: number,
      event: PuzzleEvent,
      activeView: AppView,
      fovDeg: number,
    ) => {
      camera.updateMatrixWorld();
      const elems = camera.matrixWorldInverse.elements;
      for (let i = 0; i < 16; i++) invMatrixBuf[i] = elems[i];
      invMatrixBuf[12] *= worldToPx;
      invMatrixBuf[13] *= worldToPx;
      invMatrixBuf[14] *= worldToPx;
      publishCameraFrame({
        active,
        camMatrixWorldInverse: invMatrixBuf.slice(),
        camPosPx: [
          camera.position.x * worldToPx,
          camera.position.y * worldToPx,
          camera.position.z * worldToPx,
        ],
        fovDeg,
        pullBack,
        edgeFactor,
        basis: cloneBasis(basis),
        pageRadiusPx,
        event,
        activeView,
      });
    };

    const swFrameRef: { current: SharedCameraFrame | null } = { current: null };

    startFlightRef.current = (fromView, _fromEvent, toView, toEvent) => {
      const p = propsRef.current;
      const nextBasis = getOrbitalBasis(toView, toEvent);

      if (!p.reducedMotion && !isSoftwareGl) {
        const interrupted = flight.active;
        const views = getOrbitViewsForEvent(toEvent);
        const fromIdx = Math.max(0, views.indexOf(fromView));
        const toIdx = Math.max(0, views.indexOf(toView));
        flight.active = true;
        flight.interrupted = interrupted;
        // Capture startMs on the first rAF tick so frame 1 always begins cleanly at elapsedSec = 0
        flight.startMs = null;
        flight.fromBasis = cloneBasis(cur.basis);
        flight.toBasis = cloneBasis(nextBasis);
        flight.startState = {
          pullBack: cur.pullBack,
          edgeFactor: cur.orbitMix,
          fovDeg: cur.fov,
        };
        flight.orbitSign = shortestRingDelta(fromIdx, toIdx, views.length) >= 0 ? 1 : -1;
        flight.fromParallaxX = cur.parallaxX;
        flight.fromParallaxY = cur.parallaxY;

        ftoActor.fromX = ftoActor.x;
        ftoActor.fromY = ftoActor.y;
        ftoActor.fromScale = ftoActor.scale;
        ftoActor.fromPresence = ftoActor.presence;
        ftoActor.fromSpinQuat.copy(ftoSpinPivot.quaternion);

        cubeActor.fromX = cubeActor.x;
        cubeActor.fromY = cubeActor.y;
        cubeActor.fromScale = cubeActor.scale;
        cubeActor.fromPresence = cubeActor.presence;
        cubeActor.fromSpinQuat.copy(cubeSpinPivot.quaternion);
        return;
      }

      flight.active = false;
      flight.fromBasis = cloneBasis(nextBasis);
      flight.toBasis = cloneBasis(nextBasis);
      if (isSoftwareGl && !p.reducedMotion && fromView !== toView) {
        return;
      }
      cur.pullBack = 0;
      cur.fov = BASE_FOV_DEG;
      cur.basis = cloneBasis(nextBasis);
      cur.orbitMix = 1;
      cur.parallaxX = 0;
      cur.parallaxY = 0;
      ftoActor.restMix = 1;
      cubeActor.restMix = 1;
    };

    const applyLighting = () => {
      const p = propsRef.current;
      const glowFactor = 0.45 + (p.glowStrength / 100) * 0.9;
      const accentColor = new THREE.Color(p.accentHex);
      const ftoAccent = new THREE.Color(p.ftoAccentHex);
      const cubeAccent = new THREE.Color(p.cubeAccentHex);
      const warmWhite = new THREE.Color('#fff4e8');
      const bgColor = new THREE.Color(p.bgHex);

      cornerKeyLight.color.copy(accentColor).lerp(warmWhite, p.mode === 'dark' ? 0.56 : 0.78);
      cornerKeyLight.intensity = (p.mode === 'dark' ? 2.15 : 1.75) * (0.75 + glowFactor * 0.35);

      cornerAccentLight.color.copy(accentColor);
      cornerAccentLight.intensity = p.mode === 'dark' ? 11 * glowFactor : 5 * glowFactor;

      const dualStudio = p.activeView === 'settings' && p.studioThemeScope === 'both';
      ftoTintLight.color.copy(ftoAccent);
      cubeTintLight.color.copy(cubeAccent);
      ftoTintLight.intensity = dualStudio && p.mode === 'dark' ? 7.5 * glowFactor : 0;
      cubeTintLight.intensity = dualStudio && p.mode === 'dark' ? 7.5 * glowFactor : 0;

      hemi.color.copy(warmWhite).lerp(accentColor, 0.25);
      hemi.groundColor.copy(bgColor).lerp(warmWhite, 0.30);
      hemi.intensity = p.mode === 'dark' ? 0.65 : 0.85;

      backRimLight.color.copy(accentColor).lerp(warmWhite, 0.65);
      backRimLight.intensity = p.mode === 'dark' ? 0.76 : 0.44;

      starMat.color.copy(warmWhite).lerp(accentColor, 0.32);
      starMat.opacity = p.mode === 'dark' ? 0.74 : 0.16;

      renderer.toneMappingExposure = p.mode === 'dark' ? 1.0 : 1.02;
    };

    rebuildEnvRef.current = () => {
      if (disposed) return;
      const nextEnv = buildThemeEnvironment(
        pmrem,
        propsRef.current.bgHex,
        propsRef.current.accentHex,
        propsRef.current.secondaryHex,
        propsRef.current.mode,
      );
      scene.environment = nextEnv;
      currentEnvTex.dispose();
      currentEnvTex = nextEnv;
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 6);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 6);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;

        const now = performance.now();
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;

        const p = propsRef.current;
        if (!p.visible) {
          ftoPivot.visible = false;
          cubePivot.visible = false;
          starfield.visible = false;
          renderer.render(scene, camera);
          renderBusy = false;
          return;
        }

        applyLighting();
        starfield.visible = true;

        const metrics = getOrbitMetrics();
        const holdBoost = p.padState === 'ready' ? 1.04 : p.padState === 'holding' ? 0.97 : 1.0;
        const shouldSpin = !isSoftwareGl && !p.reducedMotion;

        const ftoSlot = getPuzzleStageSlot(p.activeView, p.activeEvent, p.studioThemeScope, 'fto');
        const cubeSlot = getPuzzleStageSlot(p.activeView, p.activeEvent, p.studioThemeScope, '3x3');
        const ftoTargetScale =
          getTargetScaleForSlot(ftoSlot.scaleMode, metrics, 'fto', p.activeView) *
          (p.activeView === 'timer' && p.activeEvent === 'fto' ? holdBoost : 1);
        const cubeTargetScale =
          getTargetScaleForSlot(cubeSlot.scaleMode, metrics, '3x3', p.activeView) *
          (p.activeView === 'timer' && p.activeEvent === '3x3' ? holdBoost : 1);

        let targetFov = BASE_FOV_DEG;
        let flightRunning = false;
        let flightEndedThisFrame = false;
        let flightThetaT = 1;

        const swFrame = isSoftwareGl ? swFrameRef.current : null;
        if (swFrame && swFrame.active && !p.reducedMotion) {
          flightRunning = true;
          cur.pullBack = swFrame.pullBack;
          cur.fov = swFrame.fovDeg;
          cur.orbitMix = swFrame.edgeFactor;
          cur.basis = cloneBasis(swFrame.basis);
          targetFov = swFrame.fovDeg;
        } else if (flight.active && !p.reducedMotion) {
          if (flight.startMs === null) {
            flight.startMs = now;
          }
          const elapsedSec = Math.max(0, (now - flight.startMs) / 1000);
          const sample = evaluateUnifiedFlight(
            elapsedSec,
            flight.interrupted,
            flight.startState,
          );
          if (sample.active) {
            flightRunning = true;
            flightThetaT = sample.camThetaT;
            cur.pullBack = sample.pullBack;
            cur.fov = sample.fovDeg;
            targetFov = sample.fovDeg;
            cur.orbitMix = sample.edgeFactor;

            const unwind = 1 - sample.camThetaT;
            cur.parallaxX = flight.fromParallaxX * unwind;
            cur.parallaxY = flight.fromParallaxY * unwind;
            ftoActor.restMix = 0;
            cubeActor.restMix = 0;

            cur.basis = sampleBasisFlight(
              flight.fromBasis,
              flight.toBasis,
              sample.camThetaT,
              flight.orbitSign,
              p.activeEvent,
              flight.interrupted,
            );
          } else {
            flight.active = false;
            flightEndedThisFrame = true;
            flightThetaT = 1;
            cur.basis = cloneBasis(flight.toBasis);
            cur.pullBack = 0;
            cur.fov = BASE_FOV_DEG;
            cur.orbitMix = 1;
            cur.parallaxX = 0;
            cur.parallaxY = 0;
            ftoActor.restMix = 0;
            cubeActor.restMix = 0;
            ftoActor.spinAngle = 0;
            cubeActor.spinAngle = 0;
          }
        }

        const lambda = p.reducedMotion || isSoftwareGl ? 24 : 7.2;

        if (!flightRunning) {
          const targetBasis = getOrbitalBasis(p.activeView, p.activeEvent);
          if (isSoftwareGl || p.reducedMotion) {
            cur.basis = cloneBasis(targetBasis);
            cur.pullBack = 0;
            cur.fov = targetFov;
            cur.orbitMix = 1;
          } else {
            const dirAlpha = 1 - Math.exp(-lambda * dt);
            cur.basis = sampleBasisFlight(
              cur.basis,
              targetBasis,
              dirAlpha,
              1,
              p.activeEvent,
              true,
            );
            cur.pullBack = THREE.MathUtils.damp(cur.pullBack, 0, lambda, dt);
            cur.fov = THREE.MathUtils.damp(cur.fov, targetFov, lambda, dt);
            cur.orbitMix = THREE.MathUtils.damp(cur.orbitMix, 1, lambda, dt);
          }
        }

        if (Math.abs(camera.fov - cur.fov) > 0.02) {
          camera.fov = cur.fov;
          camera.updateProjectionMatrix();
        }

        curRight.set(cur.basis.right[0], cur.basis.right[1], cur.basis.right[2]);
        curUp.set(cur.basis.up[0], cur.basis.up[1], cur.basis.up[2]);
        camBack.set(cur.basis.normal[0], cur.basis.normal[1], cur.basis.normal[2]);
        const camQuat = quatFromBasis(cur.basis);
        camera.quaternion.set(camQuat[0], camQuat[1], camQuat[2], camQuat[3]);

        const camDistFromCenter =
          metrics.pageRadiusWorld + FLUSH_DIST + cur.pullBack * metrics.pullBackDistWorld;
        const targetDistFromCenter = metrics.pageRadiusWorld * (1 - cur.pullBack);

        // Smoothly wake parallax & resting spin back up after landing (zero 1-frame snap!)
        if (!flightRunning && !p.reducedMotion && !isSoftwareGl) {
          ftoActor.restMix = THREE.MathUtils.damp(ftoActor.restMix, 1, 2.8, dt);
          cubeActor.restMix = THREE.MathUtils.damp(cubeActor.restMix, 1, 2.8, dt);
          const avgRestMix = Math.max(ftoActor.restMix, cubeActor.restMix);
          cur.parallaxX = THREE.MathUtils.damp(cur.parallaxX, pointer.x * 0.14 * avgRestMix, 4.2, dt);
          cur.parallaxY = THREE.MathUtils.damp(cur.parallaxY, -pointer.y * 0.10 * avgRestMix, 4.2, dt);
          if (shouldSpin) {
            // FTO spins slowly around its top/bottom brass corner axis; 3x3 spins slowly around its center
            ftoActor.spinAngle += dt * 0.24 * ftoActor.restMix;
            cubeActor.spinAngle += dt * 0.22 * cubeActor.restMix;
          }
        }

        lookTarget.copy(camBack).multiplyScalar(targetDistFromCenter);
        camera.position
          .copy(camBack)
          .multiplyScalar(camDistFromCenter)
          .addScaledVector(curRight, cur.parallaxX)
          .addScaledVector(curUp, cur.parallaxY);

        if (!isSoftwareGl && (flightRunning || flightEndedThisFrame)) {
          emitCameraFrame(
            flightRunning,
            cur.pullBack,
            cur.orbitMix,
            cur.basis,
            metrics.pageRadiusPx,
            metrics.worldToPx,
            p.activeEvent,
            p.activeView,
            camera.fov,
          );
        }

        // Camera-relative light rig so no face ever goes dark during 360° orbit
        cornerKeyLight.position
          .copy(camBack)
          .multiplyScalar(5.8)
          .addScaledVector(curRight, -5.2)
          .addScaledVector(curUp, 5.2);
        cornerAccentLight.position
          .copy(lookTarget)
          .addScaledVector(camBack, 4.2)
          .addScaledVector(curRight, -4.0)
          .addScaledVector(curUp, 3.4);
        backRimLight.position
          .copy(camBack)
          .multiplyScalar(-5.2)
          .addScaledVector(curRight, 4.8)
          .addScaledVector(curUp, -1.6);

        // Update both puzzle actors with independent deep-space warp portal entrances/exits
        const updateActor = (
          actor: PuzzleActorState,
          pivot: THREE.Group,
          spinPivot: THREE.Group,
          portal: PortalFx,
          slot: ReturnType<typeof getPuzzleStageSlot>,
          targetScale: number,
          puzzle: PuzzleEvent,
          accentColorHex: string,
          spinAxis: THREE.Vector3,
        ) => {
          const midScale = metrics.centerScale * 0.94;
          const useWarpFx = !isSoftwareGl && !p.reducedMotion;

          // Detect visibility transitions to trigger deep-space portal arrival or departure
          if (slot.visible !== actor.targetVisible) {
            actor.targetVisible = slot.visible;
            if (useWarpFx) {
              if (slot.visible) {
                actor.warpKind = 'enter';
                actor.warpElapsed = 0;
                // Slightly delay arrival into Studio during camera zoom-in so it feels cinematic
                actor.warpDelay = flightRunning ? 0.56 : 0;
                actor.warpDuration = 1.05;
                actor.warpAnchorX = slot.x;
                actor.warpAnchorY = slot.y;
                actor.x = slot.x;
                actor.y = slot.y;
                actor.presence = 1;
                actor.scale = targetScale;
              } else {
                actor.warpKind = 'exit';
                actor.warpElapsed = 0;
                actor.warpDelay = 0;
                actor.warpDuration = 0.68;
                actor.warpAnchorX = actor.x;
                actor.warpAnchorY = actor.y;
              }
            } else {
              actor.warpKind = 'none';
              actor.x = slot.x;
              actor.y = slot.y;
              actor.presence = slot.presence;
              actor.scale = targetScale;
            }
          }

          let warpSample: ReturnType<typeof evaluateSpaceEntrance> | null = null;
          if (actor.warpKind !== 'none' && useWarpFx) {
            actor.warpElapsed += dt;
            if (actor.warpElapsed < actor.warpDelay) {
              // Waiting offstage behind its side portal before punching into view
              pivot.visible = false;
              portal.group.visible = false;
              return;
            }
            const progress = Math.min(
              1,
              (actor.warpElapsed - actor.warpDelay) / actor.warpDuration,
            );
            warpSample = evaluateSpaceEntrance(progress, puzzle, actor.warpKind);

            if (progress >= 1) {
              const finishedKind = actor.warpKind;
              actor.warpKind = 'none';
              portal.group.visible = false;
              if (finishedKind === 'exit') {
                actor.presence = 0;
                pivot.visible = false;
                return;
              }
              actor.x = slot.x;
              actor.y = slot.y;
              actor.presence = 1;
              actor.scale = targetScale;
              actor.spinAngle = 0;
              actor.restMix = 0.25;
              warpSample = null;
            }
          }

          if (warpSample) {
            // Completely independent from the other puzzle: glides along its own deep-space corridor
            const anchorX = actor.warpKind === 'enter' ? slot.x : actor.warpAnchorX;
            const anchorY = actor.warpKind === 'enter' ? slot.y : actor.warpAnchorY;
            actor.x = anchorX;
            actor.y = anchorY;
            actor.scale = THREE.MathUtils.damp(actor.scale, targetScale, 8, dt);

            const effectiveScale = actor.scale * warpSample.scaleMul;
            pivot.visible = warpSample.opacity > 0.02 && effectiveScale > 0.02;

            const offsetX = (anchorX + warpSample.sideOffsetX) * metrics.radiusX;
            const offsetY = (anchorY + warpSample.sideOffsetY) * metrics.radiusY;
            const anchorDist = metrics.pageRadiusWorld * (1 - cur.pullBack) * cur.orbitMix;

            pivot.position
              .copy(camBack)
              .multiplyScalar(anchorDist + warpSample.depthZ)
              .addScaledVector(curRight, offsetX)
              .addScaledVector(curUp, offsetY);
            pivot.scale.setScalar(effectiveScale);

            // Gyroscopic brake + subtle banking roll into the curved arrival arc
            warpSpinQuat.setFromAxisAngle(spinAxis, warpSample.spinRad);
            warpBankQuat.setFromAxisAngle(axisZ, warpSample.bankRollRad);
            tmpQuat.copy(warpBankQuat).multiply(warpSpinQuat);
            spinPivot.quaternion.copy(tmpQuat);

            // Position glowing orbital warp portal right on this puzzle's arrival lane
            const showPortal = warpSample.portalAlpha > 0.015;
            portal.group.visible = showPortal;
            if (showPortal) {
              const portalColor = new THREE.Color(accentColorHex);
              portal.outerMat.color.copy(portalColor);
              portal.outerMat.opacity = warpSample.portalAlpha * 0.72;
              portal.innerMat.color.copy(portalColor).lerp(warmWhiteColor, 0.58);
              portal.innerMat.opacity = warpSample.portalAlpha * 0.45;
              portal.sparkMat.color.copy(portalColor).lerp(warmWhiteColor, 0.45);
              portal.sparkMat.opacity = warpSample.portalAlpha * 0.85;

              const portalDepth = -3.4 + (actor.warpKind === 'enter' ? 2.2 : 0.8);
              portal.group.position
                .copy(camBack)
                .multiplyScalar(anchorDist + portalDepth)
                .addScaledVector(curRight, anchorX * metrics.radiusX * 1.06)
                .addScaledVector(curUp, anchorY * metrics.radiusY);
              portal.group.quaternion.copy(camera.quaternion);
              portal.outerRing.scale.setScalar(warpSample.portalScale * targetScale * 0.92);
              portal.innerRing.scale.setScalar((0.55 + warpSample.portalScale * 0.78) * targetScale * 0.92);

              const posAttr = portal.sparkGeo.attributes.position as THREE.BufferAttribute;
              const arr = portal.sparkPositions;
              const burstDist = warpSample.sparkBurst * 3.1 * targetScale;
              for (let i = 0; i < portal.sparkSpeeds.length; i++) {
                const d = burstDist * portal.sparkSpeeds[i];
                arr[i * 3] = portal.sparkDirs[i * 3] * d;
                arr[i * 3 + 1] = portal.sparkDirs[i * 3 + 1] * d;
                arr[i * 3 + 2] = portal.sparkDirs[i * 3 + 2] * d * 0.45;
              }
              posAttr.needsUpdate = true;
            }
          } else {
            portal.group.visible = false;

            if (flightRunning && !swFrame) {
              const blend = flightThetaT;
              const easedBlend = blend * blend * (3 - 2 * blend);
              actor.x = actor.fromX + (slot.x - actor.fromX) * easedBlend;
              actor.y = actor.fromY + (slot.y - actor.fromY) * easedBlend;
              actor.presence = slot.visible ? 1 : 0;
              const pullT = 1 - cur.orbitMix;
              const baseEndScale = actor.fromScale + (targetScale - actor.fromScale) * easedBlend;
              actor.scale = baseEndScale + (midScale - baseEndScale) * pullT;
            } else if (swFrame && swFrame.active) {
              actor.x = slot.x;
              actor.y = slot.y;
              actor.presence = slot.presence;
              actor.scale = midScale + (targetScale - midScale) * swFrame.edgeFactor;
            } else if (isSoftwareGl || p.reducedMotion) {
              actor.x = slot.x;
              actor.y = slot.y;
              actor.presence = slot.presence;
              actor.scale = targetScale;
            } else {
              // Smooth Cartesian glide for Studio scope changes (e.g., side slot <-> center)
              actor.x = THREE.MathUtils.damp(actor.x, slot.x, 6.2, dt);
              actor.y = THREE.MathUtils.damp(actor.y, slot.y, 6.2, dt);
              actor.presence = slot.visible ? 1 : 0;
              actor.scale = THREE.MathUtils.damp(actor.scale, targetScale, 6.2, dt);
            }

            const effectiveScale = actor.scale * Math.max(0, Math.min(1, actor.presence));
            pivot.visible = effectiveScale > 0.015;
            if (!pivot.visible) return;

            const spreadFactor = flightRunning ? cur.orbitMix : 1;
            const offsetX = actor.x * metrics.radiusX * spreadFactor;
            const offsetY = actor.y * metrics.radiusY * spreadFactor;
            const anchorDist = metrics.pageRadiusWorld * (1 - cur.pullBack) * cur.orbitMix;
            const centerLiftY =
              slot.scaleMode === 'center' || slot.scaleMode === 'studio-center' ? 0.06 : 0;

            pivot.position
              .copy(camBack)
              .multiplyScalar(anchorDist)
              .addScaledVector(curRight, offsetX)
              .addScaledVector(curUp, offsetY + centerLiftY * spreadFactor);
            pivot.scale.setScalar(effectiveScale);

            if (flightRunning) {
              if (swFrame) {
                spinPivot.quaternion.identity();
              } else {
                const unwindT = Math.min(1, flightThetaT * 1.45);
                const easedUnwind = 1 - Math.pow(1 - unwindT, 3);
                spinPivot.quaternion.copy(actor.fromSpinQuat).slerp(identityQuat, easedUnwind);
              }
            } else {
              ambientQuat.setFromAxisAngle(spinAxis, shouldSpin ? actor.spinAngle : 0);
              tiltQuatX.setFromAxisAngle(
                axisY,
                p.reducedMotion ? 0 : pointer.x * 0.07 * actor.restMix,
              );
              tiltQuatY.setFromAxisAngle(
                axisX,
                p.reducedMotion ? 0 : pointer.y * 0.05 * actor.restMix,
              );
              tmpQuat.copy(tiltQuatX).multiply(tiltQuatY).multiply(ambientQuat);
              spinPivot.quaternion.copy(tmpQuat);
            }
          }

          if (puzzle === 'fto') {
            ftoTintLight.position
              .copy(pivot.position)
              .addScaledVector(camBack, 3.2)
              .addScaledVector(curUp, 1.8);
          } else {
            cubeTintLight.position
              .copy(pivot.position)
              .addScaledVector(camBack, 3.2)
              .addScaledVector(curUp, 1.8);
          }
        };

        updateActor(ftoActor, ftoPivot, ftoSpinPivot, ftoPortal, ftoSlot, ftoTargetScale, 'fto', p.ftoAccentHex, ftoCornerAxis);
        updateActor(cubeActor, cubePivot, cubeSpinPivot, cubePortal, cubeSlot, cubeTargetScale, '3x3', p.cubeAccentHex, cubeCenterAxis);

        if (shouldSpin && !flightRunning) {
          starfield.rotation.y += dt * 0.008;
        }

        renderer.render(scene, camera);

        const targetNormal = getTabFaceNormal(p.activeView, p.activeEvent);
        const dirDist = Math.hypot(
          cur.basis.normal[0] - targetNormal[0],
          cur.basis.normal[1] - targetNormal[1],
          cur.basis.normal[2] - targetNormal[2],
        );
        const actorDist =
          Math.abs(ftoActor.x - ftoSlot.x) +
          Math.abs(ftoActor.y - ftoSlot.y) +
          Math.abs(ftoActor.presence - ftoSlot.presence) +
          Math.abs(ftoActor.scale - ftoTargetScale) +
          Math.abs(cubeActor.x - cubeSlot.x) +
          Math.abs(cubeActor.y - cubeSlot.y) +
          Math.abs(cubeActor.presence - cubeSlot.presence) +
          Math.abs(cubeActor.scale - cubeTargetScale);
        const warping = ftoActor.warpKind !== 'none' || cubeActor.warpKind !== 'none';
        const settleDist =
          dirDist +
          actorDist +
          Math.abs(cur.pullBack) +
          Math.abs(cur.orbitMix - 1) +
          Math.abs(cur.fov - targetFov);

        const done = () => {
          renderBusy = false;
          if (renderDirty || settleDist > 0.004 || shouldSpin || flightRunning || warping) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    triggerRef.current = requestRender;

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (isSoftwareGl || !propsRef.current.visible) return;
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
      requestRender();
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };

    const unsubSw = isSoftwareGl
      ? subscribeCameraFrame((frame) => {
          swFrameRef.current = frame;
          if (!frame.active) {
            const nextBasis = getOrbitalBasis(
              propsRef.current.activeView,
              propsRef.current.activeEvent,
            );
            cur.basis = cloneBasis(nextBasis);
            cur.pullBack = 0;
            cur.fov = BASE_FOV_DEG;
            cur.orbitMix = 1;
          }
          requestRender();
        })
      : () => {};

    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    window.addEventListener('resize', handleResize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    requestRender();

    return () => {
      disposed = true;
      unsubSw();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      disposeGroup(ftoGroup);
      disposeGroup(cubeGroup);
      ftoPortal.dispose();
      cubePortal.dispose();
      starfield.geometry.dispose();
      starMat.dispose();
      currentEnvTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      data-testid="living-3d-stage"
      aria-hidden="true"
      className="fixed inset-0 z-[1] pointer-events-none transition-opacity duration-300 ease-out"
      style={{ opacity: targetOpacity }}
    />
  );
}
