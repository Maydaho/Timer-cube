import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  BASE_FOV_DEG,
  buildViewMatrixFromBasisPx,
  evaluateUnifiedFlight,
  FlightStartState,
  FLUSH_DIST,
  getOrbitalBasis,
  getOrbitLayoutPx,
  getOrbitViewsForEvent,
  getTabFaceNormal,
  OrbitalBasis,
  sampleBasisFlight,
  shortestRingDelta,
  TAB_FACE_COLOR,
} from '../core/orbit';
import {
  getLatestCameraFrame,
  publishCameraFrame,
  SharedCameraFrame,
  subscribeCameraFrame,
} from '../core/orbitBus';
import { AppView, PuzzleEvent } from '../types/app';

interface SpaceTravelStageProps {
  activeView: AppView;
  activeEvent: PuzzleEvent;
  orbitStep: number;
  reducedMotion: boolean;
  renderView: (view: AppView) => ReactNode;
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

const CARD_LABELS: Record<AppView, string> = {
  timer: 'Timer',
  stats: 'Stats',
  trainer: 'Trainer',
  settings: 'Studio',
};

function ep(value: number): string {
  if (!Number.isFinite(value) || Math.abs(value) < 1e-10) return '0';
  return value.toFixed(6);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Converts Three.js column-major camera.matrixWorldInverse (Y-up, translation in px)
 * to CSS 3D matrix3d (Y-down) by negating row 1 (m[1], m[5], m[9], m[13]).
 */
function buildCameraMatrixCss(m: number[]): string {
  return (
    `matrix3d(` +
    `${ep(m[0])},${ep(-m[1])},${ep(m[2])},${ep(m[3])},` +
    `${ep(m[4])},${ep(-m[5])},${ep(m[6])},${ep(m[7])},` +
    `${ep(m[8])},${ep(-m[9])},${ep(m[10])},${ep(m[11])},` +
    `${ep(m[12])},${ep(-m[13])},${ep(m[14])},${ep(m[15])}` +
    `)`
  );
}

/**
 * Places a viewport-sized HTML card flush with its authentic 3D puzzle face plane.
 * Negates column 1 (-up) so CSS +Y (down) aligns with world -up.
 * `translate(-50%, -50%)` sits on the right so CSS centers the card before rotating.
 */
function buildFacePageMatrixCss(
  view: AppView,
  event: PuzzleEvent,
  pageRadiusPx: number,
): string {
  const { right, up, normal } = getOrbitalBasis(view, event);
  const px = normal[0] * pageRadiusPx;
  const py = normal[1] * pageRadiusPx;
  const pz = normal[2] * pageRadiusPx;
  return (
    `matrix3d(` +
    `${ep(right[0])},${ep(right[1])},${ep(right[2])},0,` +
    `${ep(-up[0])},${ep(-up[1])},${ep(-up[2])},0,` +
    `${ep(normal[0])},${ep(normal[1])},${ep(normal[2])},0,` +
    `${ep(px)},${ep(py)},${ep(pz)},1` +
    `) translate(-50%,-50%)`
  );
}

/**
 * Projects orbital pages (Timer, Stats, Trainer [FTO only], Studio) as persistently
 * mounted 3D world-space planes anchored to their authentic puzzle face normals,
 * synchronized sub-pixel for sub-pixel with the Three.js PerspectiveCamera.
 * Keeping pages mounted across rest/flight eliminates mount hitches and takeoff jumps.
 */
export function SpaceTravelStage({
  activeView,
  activeEvent,
  orbitStep,
  reducedMotion,
  renderView,
}: SpaceTravelStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Partial<Record<AppView, HTMLDivElement | null>>>({});
  const borderRefs = useRef<Partial<Record<AppView, HTMLDivElement | null>>>({});
  const badgeRefs = useRef<Partial<Record<AppView, HTMLDivElement | null>>>({});

  const [size, setSize] = useState(() => {
    if (typeof window !== 'undefined') {
      return {
        w: Math.max(1, window.innerWidth),
        h: Math.max(1, window.innerHeight),
      };
    }
    return { w: 1440, h: 900 };
  });
  const sizeRef = useRef(size);
  sizeRef.current = size;

  const [flightActive, setFlightActive] = useState(false);
  const flightActiveRef = useRef(false);
  flightActiveRef.current = flightActive;

  const initialFrameRef = useRef<SharedCameraFrame | null>(null);

  const prevViewRef = useRef<AppView>(activeView);
  const prevStepRef = useRef<number>(orbitStep);
  const prevEventRef = useRef<PuzzleEvent>(activeEvent);
  const seqRef = useRef(0);
  const rafRef = useRef(0);
  const settleTimerRef = useRef(0);

  const syncStageSize = () => {
    const el = stageRef.current;
    if (!el) return sizeRef.current;
    const w = Math.max(1, Math.round(el.clientWidth));
    const h = Math.max(1, Math.round(el.clientHeight));
    if (w !== sizeRef.current.w || h !== sizeRef.current.h) {
      const next = { w, h };
      sizeRef.current = next;
      setSize(next);
    }
    return sizeRef.current;
  };

  const applyFrame = (frame: SharedCameraFrame) => {
    const stage = stageRef.current;
    const camEl = cameraRef.current;
    if (!stage || !camEl) return;

    const w = Math.max(1, Math.round(stage.clientWidth || sizeRef.current.w));
    const h = Math.max(1, Math.round(stage.clientHeight || sizeRef.current.h));
    sizeRef.current = { w, h };

    const fovRad = (frame.fovDeg * Math.PI) / 180;
    const fovPx = (h / 2) / Math.tan(fovRad / 2);

    stage.style.perspective = `${ep(fovPx)}px`;
    camEl.style.left = '50%';
    camEl.style.top = '50%';
    camEl.style.width = '0px';
    camEl.style.height = '0px';
    camEl.style.transformStyle = 'preserve-3d';
    camEl.style.transform = `translateZ(${ep(fovPx)}px) ${buildCameraMatrixCss(frame.camMatrixWorldInverse)}`;

    const [cx, cy, cz] = frame.camPosPx;
    const chromeAlpha = Math.max(0, Math.min(1, frame.pullBack * 1.45));
    const views = getOrbitViewsForEvent(frame.event);

    for (const view of views) {
      const card = cardRefs.current[view];
      const badge = badgeRefs.current[view];
      if (!card) continue;

      const normal = getTabFaceNormal(view, frame.event);
      const px = normal[0] * frame.pageRadiusPx;
      const py = normal[1] * frame.pageRadiusPx;
      const pz = normal[2] * frame.pageRadiusPx;

      card.style.visibility = 'visible';
      card.style.width = `${w}px`;
      card.style.height = `${h}px`;
      card.style.transform = buildFacePageMatrixCss(view, frame.event, frame.pageRadiusPx);

      const vx = cx - px;
      const vy = cy - py;
      const vz = cz - pz;
      const dist = Math.hypot(vx, vy, vz) || 1;
      const facingDot = (normal[0] * vx + normal[1] * vy + normal[2] * vz) / dist;

      card.style.zIndex = String(Math.round(500 - Math.min(450, dist * 0.04)));

      const isDest = view === frame.activeView;
      const opacity =
        isDest && frame.pullBack < 0.08 ? 1 : smoothstep(-0.04, 0.22, facingDot);
      card.style.opacity = String(opacity);

      const faceColor = TAB_FACE_COLOR[view];
      const borderOverlay = borderRefs.current[view];
      if (borderOverlay) {
        borderOverlay.style.borderRadius = chromeAlpha > 0.02 ? '22px' : '0px';
        borderOverlay.style.borderColor =
          chromeAlpha > 0.04
            ? `color-mix(in srgb, ${faceColor} ${Math.round(chromeAlpha * 68)}%, transparent)`
            : 'transparent';
        borderOverlay.style.backgroundColor =
          chromeAlpha > 0.04
            ? `color-mix(in srgb, var(--ot-bg) ${Math.round(chromeAlpha * 64)}%, transparent)`
            : 'transparent';
        borderOverlay.style.boxShadow =
          chromeAlpha > 0.04
            ? `0 24px 80px -18px rgba(0,0,0,${(0.65 * chromeAlpha).toFixed(2)}), inset 0 0 60px color-mix(in srgb, ${faceColor} ${Math.round(chromeAlpha * 16)}%, transparent)`
            : 'none';
      }
      if (badge) {
        badge.style.opacity = String(chromeAlpha);
      }
    }
  };

  const applyRestStyles = (currentView: AppView, currentEvent: PuzzleEvent) => {
    const stage = stageRef.current;
    const camEl = cameraRef.current;
    if (!stage || !camEl) return;

    stage.style.perspective = '';
    camEl.style.left = '0px';
    camEl.style.top = '0px';
    camEl.style.width = '100%';
    camEl.style.height = '100%';
    camEl.style.transformStyle = 'flat';
    camEl.style.transform = '';

    const views = getOrbitViewsForEvent(currentEvent);
    for (const view of views) {
      const card = cardRefs.current[view];
      const borderOverlay = borderRefs.current[view];
      const badge = badgeRefs.current[view];
      if (!card) continue;

      const isActive = view === currentView;
      card.style.width = '100%';
      card.style.height = '100%';
      card.style.transform = '';
      card.style.opacity = isActive ? '1' : '0';
      card.style.visibility = isActive ? 'visible' : 'hidden';
      card.style.zIndex = isActive ? '10' : '0';

      if (borderOverlay) {
        borderOverlay.style.borderRadius = '0px';
        borderOverlay.style.borderColor = 'transparent';
        borderOverlay.style.backgroundColor = 'transparent';
        borderOverlay.style.boxShadow = 'none';
      }
      if (badge) {
        badge.style.opacity = '0';
      }
    }
  };

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    syncStageSize();
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        const w = Math.max(1, Math.round(rect.width));
        const h = Math.max(1, Math.round(rect.height));
        if (w !== sizeRef.current.w || h !== sizeRef.current.h) {
          const updated = { w, h };
          sizeRef.current = updated;
          setSize(updated);
        }
      }
    });
    ro.observe(el);
    window.addEventListener('resize', syncStageSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', syncStageSize);
    };
  }, []);

  // Synchronously snap camera + cards between exact rest layout and exact 3D flight matrix
  useLayoutEffect(() => {
    if (flightActive) {
      const frame = initialFrameRef.current ?? getLatestCameraFrame();
      applyFrame(frame);
    } else {
      applyRestStyles(activeView, activeEvent);
    }
  }, [flightActive, activeView, activeEvent]);

  // Subscribe to live camera frames while flying
  useEffect(() => {
    const unsub = subscribeCameraFrame((frame) => {
      if (flightActive) {
        applyFrame(frame);
        if (!isSoftwareGl && !frame.active) {
          const settleSeq = seqRef.current;
          window.clearTimeout(settleTimerRef.current);
          rafRef.current = requestAnimationFrame(() => {
            if (seqRef.current === settleSeq) {
              setFlightActive(false);
            }
          });
        }
      }
    });
    return unsub;
  }, [flightActive]);

  useLayoutEffect(() => {
    const prevView = prevViewRef.current;
    const prevStep = prevStepRef.current;
    const prevEvent = prevEventRef.current;
    if (prevView === activeView && prevStep === orbitStep) {
      prevEventRef.current = activeEvent;
      return;
    }

    prevViewRef.current = activeView;
    prevStepRef.current = orbitStep;
    prevEventRef.current = activeEvent;

    cancelAnimationFrame(rafRef.current);
    window.clearTimeout(settleTimerRef.current);

    if (reducedMotion) {
      setFlightActive(false);
      return;
    }

    seqRef.current += 1;
    const id = seqRef.current;

    const latest = getLatestCameraFrame();
    const interrupted = flightActiveRef.current && latest.active;

    // Continue directly from exact live mid-air camera pose if redirected mid-flight
    const fromBasis: OrbitalBasis = interrupted
      ? {
          right: [...latest.basis.right],
          up: [...latest.basis.up],
          normal: [...latest.basis.normal],
        }
      : getOrbitalBasis(prevView, prevEvent);
    const toBasis: OrbitalBasis = getOrbitalBasis(activeView, activeEvent);

    const startState: FlightStartState = interrupted
      ? {
          pullBack: latest.pullBack,
          edgeFactor: latest.edgeFactor,
          fovDeg: latest.fovDeg,
        }
      : {
          pullBack: 0,
          edgeFactor: 1,
          fovDeg: BASE_FOV_DEG,
        };

    const views = getOrbitViewsForEvent(activeEvent);
    const ringSize = views.length;
    const fromIdx = Math.max(0, views.indexOf(prevView));
    const toIdx = Math.max(0, views.indexOf(activeView));
    const orbitSign: 1 | -1 = shortestRingDelta(fromIdx, toIdx, ringSize) >= 0 ? 1 : -1;

    const live = syncStageSize();
    const { pageRadiusPx, pullBackDistPx, worldToPx } = getOrbitLayoutPx(live.w, live.h);
    const flushDistPx = FLUSH_DIST * worldToPx;

    const publishFromSample = (elapsedSec: number) => {
      const sample = evaluateUnifiedFlight(elapsedSec, interrupted, startState);
      const basis = sampleBasisFlight(
        fromBasis,
        toBasis,
        sample.camThetaT,
        orbitSign,
        activeEvent,
        interrupted,
      );
      const camDistPx = pageRadiusPx + flushDistPx + sample.pullBack * pullBackDistPx;
      const camPosPx: [number, number, number] = [
        basis.normal[0] * camDistPx,
        basis.normal[1] * camDistPx,
        basis.normal[2] * camDistPx,
      ];
      const frame: SharedCameraFrame = {
        active: sample.active,
        camMatrixWorldInverse: buildViewMatrixFromBasisPx(basis, camPosPx),
        camPosPx,
        fovDeg: sample.fovDeg,
        pullBack: sample.pullBack,
        edgeFactor: sample.edgeFactor,
        basis,
        pageRadiusPx,
        event: activeEvent,
        activeView,
      };
      initialFrameRef.current = frame;
      publishCameraFrame(frame);
      return sample;
    };

    const initialSample = publishFromSample(0);
    setFlightActive(true);

    if (isSoftwareGl) {
      let startMs: number | null = null;
      const tick = (now: number) => {
        if (seqRef.current !== id) return;
        if (startMs === null) startMs = now;
        const elapsedSec = (now - startMs) / 1000;
        const sample = publishFromSample(elapsedSec);
        if (sample.active) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          setFlightActive(false);
        }
      };
      rafRef.current = requestAnimationFrame(tick);
      return;
    }

    settleTimerRef.current = window.setTimeout(() => {
      if (seqRef.current === id) {
        setFlightActive(false);
      }
    }, initialSample.durationSec * 1000 + 260);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.clearTimeout(settleTimerRef.current);
    };
  }, [activeView, activeEvent, orbitStep, reducedMotion]);

  // Identical scrollbar gutter on both rest & flying cards eliminates Chromium's ~15px takeoff/landing jump
  const scrollClassFor = (view: AppView) =>
    view === 'timer'
      ? 'overflow-hidden pb-16'
      : 'overflow-y-scroll ot-thin-scroll pt-4 pb-16';

  const { pageRadiusPx } = getOrbitLayoutPx(size.w, size.h);
  const viewsToRender = getOrbitViewsForEvent(activeEvent);
  const initFrame = initialFrameRef.current;
  const initFovDeg = initFrame ? initFrame.fovDeg : BASE_FOV_DEG;
  const initFovPx = (size.h / 2) / Math.tan(((initFovDeg / 2) * Math.PI) / 180);
  const initCamTransform = initFrame
    ? `translateZ(${ep(initFovPx)}px) ${buildCameraMatrixCss(initFrame.camMatrixWorldInverse)}`
    : undefined;

  return (
    <div
      ref={stageRef}
      data-orbit-flight={flightActive ? 'flying' : 'rest'}
      className="relative h-full w-full flex-1 min-h-0 overflow-hidden"
      style={{ perspective: flightActive ? `${ep(initFovPx)}px` : undefined }}
    >
      <div
        ref={cameraRef}
        className="absolute"
        style={
          flightActive
            ? {
                left: '50%',
                top: '50%',
                width: '0px',
                height: '0px',
                transformStyle: 'preserve-3d',
                transform: initCamTransform,
                willChange: 'transform',
              }
            : {
                left: '0px',
                top: '0px',
                width: '100%',
                height: '100%',
                transformStyle: 'flat',
              }
        }
      >
        {viewsToRender.map((view) => {
          const faceColor = TAB_FACE_COLOR[view];
          const isActive = view === activeView;
          return (
            <div
              key={view}
              ref={(el) => {
                cardRefs.current[view] = el;
              }}
              data-orbit-card={view}
              aria-hidden={flightActive ? !isActive : !isActive}
              inert={!isActive || flightActive}
              className={`page-card absolute left-0 top-0 flex flex-col ${scrollClassFor(view)} ${
                !flightActive && isActive ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
              style={
                flightActive
                  ? {
                      width: `${size.w}px`,
                      height: `${size.h}px`,
                      transformOrigin: '0 0',
                      transform: buildFacePageMatrixCss(view, activeEvent, pageRadiusPx),
                      backfaceVisibility: 'hidden',
                      willChange: 'transform, opacity',
                      visibility: 'visible',
                    }
                  : {
                      width: '100%',
                      height: '100%',
                      transformOrigin: '0 0',
                      opacity: isActive ? 1 : 0,
                      visibility: isActive ? 'visible' : 'hidden',
                      zIndex: isActive ? 10 : 0,
                    }
              }
            >
              {/* Visual frame overlay kept out of flow so inner layout matches rest page to 0.0px */}
              <div
                ref={(el) => {
                  borderRefs.current[view] = el;
                }}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-0 border-[1.5px]"
                style={{
                  borderColor: 'transparent',
                  borderRadius: '0px',
                }}
              />
              {/* Floating face tag tucked cleanly inside bottom-right corner while zoomed out in deep space */}
              <div
                ref={(el) => {
                  badgeRefs.current[view] = el;
                }}
                aria-hidden="true"
                className="pointer-events-none absolute bottom-4 right-5 z-30 flex items-center gap-2 rounded-full border px-3.5 py-1 text-[11px] font-semibold tracking-wide uppercase whitespace-nowrap"
                style={{
                  opacity: 0,
                  backgroundColor: 'color-mix(in srgb, var(--ot-surface) 92%, transparent)',
                  borderColor: `color-mix(in srgb, ${faceColor} 72%, var(--ot-border))`,
                  color: 'var(--ot-text)',
                }}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: faceColor }}
                />
                {CARD_LABELS[view]}
              </div>
              {renderView(view)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
