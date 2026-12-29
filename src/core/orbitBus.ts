import { AppView, PuzzleEvent } from '../types/app';
import { OrbitalBasis } from './orbit';

export interface SharedCameraFrame {
  active: boolean;
  camMatrixWorldInverse: number[];
  camPosPx: [number, number, number];
  fovDeg: number;
  pullBack: number;
  edgeFactor: number;
  basis: OrbitalBasis;
  pageRadiusPx: number;
  event: PuzzleEvent;
  activeView: AppView;
}

type FrameListener = (frame: SharedCameraFrame) => void;
const listeners = new Set<FrameListener>();

let latestFrame: SharedCameraFrame = {
  active: false,
  camMatrixWorldInverse: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  camPosPx: [0, 0, 1472],
  fovDeg: 34,
  pullBack: 0,
  edgeFactor: 1,
  basis: {
    right: [1, 0, 0],
    up: [0, 1, 0],
    normal: [0, 0, 1],
  },
  pageRadiusPx: 920,
  event: 'fto',
  activeView: 'timer',
};

export function publishCameraFrame(frame: SharedCameraFrame): void {
  latestFrame = frame;
  for (const fn of listeners) fn(frame);
}

export function subscribeCameraFrame(fn: FrameListener): () => void {
  listeners.add(fn);
  fn(latestFrame);
  return () => {
    listeners.delete(fn);
  };
}

export function getLatestCameraFrame(): SharedCameraFrame {
  return latestFrame;
}
