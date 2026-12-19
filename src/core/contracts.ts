/** SI, NED world / FRD body; quaternion [w,x,y,z], body -> NED. */
export type Vec3 = readonly [number, number, number];
export type Quat = readonly [number, number, number, number];
export type AutopilotMode = 'off' | 'heading' | 'altitude' | 'both';
export interface PilotCommand {
  sequence: number; pitch: number; roll: number; yaw: number; throttle: number;
  flaps: number; gearDown: boolean; brakes: number; trim: number;
  autopilotMode: AutopilotMode;
  targets: { headingRad: number; altitudeM: number };
}
export interface FlightState {
  readonly schemaVersion: 1; readonly sessionId: string; readonly tick: number; readonly simTimeS: number;
  readonly positionNedM: Vec3; readonly velocityNedMps: Vec3; readonly attitudeWxyz: Quat;
  readonly bodyRatesRadps: Vec3; readonly pitchRad: number; readonly rollRad: number; readonly headingRad: number;
  readonly iasMps: number; readonly tasMps: number; readonly groundSpeedMps: number;
  readonly altitudeMslM: number; readonly altitudeAglM: number; readonly verticalSpeedMps: number;
  readonly engines: readonly { readonly rpm: number; readonly power01: number; readonly fuelKg: number }[];
  readonly gear: number; readonly flaps01: number; readonly onGround: boolean;
  readonly weather: { readonly windNedMps: Vec3; readonly densityKgM3: number };
  readonly autopilot: { readonly mode: AutopilotMode; readonly headingRad: number; readonly altitudeM: number };
  readonly alerts: readonly string[]; readonly validity: 'valid' | 'invalid';
}
export const FIXED_DT = 1 / 120;
export const ORIGIN_ALTITUDE_M = 0;
export const DEFAULT_COMMAND: PilotCommand = {
  sequence: 0, pitch: 0, roll: 0, yaw: 0, throttle: 0.62, flaps: 0,
  gearDown: false, brakes: 0, trim: 0, autopilotMode: 'off',
  targets: { headingRad: 0, altitudeM: 900 },
};
export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
export function terrainHeight(north: number, east: number): number {
  // Flat airport corridor at east=0, runway north -1600..1600. Same geometry for physics and world.
  // Coastal region: sea-level ground to the west, hills inland to the east.
  const valley = clamp((east - 420) / 2100, 0, 1);
  const hills = 180 + 160 * Math.sin(north * 0.00043 + east * 0.00031)
    + 110 * Math.sin(east * 0.0011) * Math.cos(north * 0.00071);
  return Math.max(0, hills * valley + 620 * valley * valley * Math.pow(Math.sin(north * 0.00025 + east * 0.0004), 2));
}
