import { clamp } from '../core/contracts';

export type EnvironmentMode = 'auto' | 'sunset' | 'twilight' | 'night';
export type Rgb = readonly [number, number, number];
export interface EnvironmentSample {
  readonly progress: number;
  readonly night: number;
  readonly cityLights: number;
  readonly sunElevation: number;
  readonly skyTop: Rgb;
  readonly skyHorizon: Rgb;
  readonly fogColor: Rgb;
  readonly sunColor: Rgb;
  readonly ambientIntensity: number;
  readonly sunIntensity: number;
  readonly exposure: number;
  readonly label: string;
  readonly clock: string;
}
export const DUSK_DURATION_S = 240;
export const COAST_EAST_M = -140;
export const smoothstep = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t);
};
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t, a[2] + (b[2]-a[2])*t];
const palette = (day: Rgb, dusk: Rgb, night: Rgb, progress: number): Rgb => progress < 0.5
  ? mix(day, dusk, smoothstep(0, 0.5, progress)) : mix(dusk, night, smoothstep(0.5, 1, progress));
/** Visual accelerated dusk, driven only by snapshot time. No physical clock or weather changes. */
export function environmentAt(simTimeS: number, mode: EnvironmentMode = 'auto'): EnvironmentSample {
  const time = Number.isFinite(simTimeS) ? Math.max(0, simTimeS) : 0;
  const progress = mode === 'sunset' ? 0 : mode === 'twilight' ? 0.52 : mode === 'night' ? 1 : clamp(time / DUSK_DURATION_S, 0, 1);
  const night = smoothstep(0.3, 0.95, progress);
  const minute = 18 * 60 + Math.round(progress * 120);
  return {
    progress, night, cityLights: smoothstep(0.08, 0.78, progress),
    sunElevation: 0.075 - progress * 0.26,
    skyTop: palette([0.08,0.27,0.39], [0.075,0.10,0.22], [0.006,0.013,0.033], progress),
    skyHorizon: palette([1,0.47,0.10], [0.63,0.22,0.25], [0.025,0.047,0.09], progress),
    fogColor: palette([0.55,0.38,0.26], [0.23,0.20,0.29], [0.018,0.034,0.065], progress),
    sunColor: palette([1,0.57,0.24], [1,0.30,0.13], [0.28,0.39,0.67], progress),
    ambientIntensity: 1.15 * (1-night) + 0.23 * night,
    sunIntensity: 2.8 * (1-smoothstep(0, 0.52, progress)) + 0.12 * night,
    exposure: 1.05 - night * 0.12,
    label: progress < 0.3 ? 'PÔR DO SOL' : progress < 0.82 ? 'CREPÚSCULO' : 'NOITE · CIDADE ILUMINADA',
    clock: `${String(Math.floor(minute/60)).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}`,
  };
}
export const rgbCss = (color: Rgb): string => `rgb(${color.map(v=>Math.round(clamp(v,0,1)*255)).join(',')})`;
