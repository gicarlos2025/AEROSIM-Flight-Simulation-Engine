import { clamp, DEFAULT_COMMAND, type PilotCommand } from '../core/contracts';
import type { Preferences } from '../persistence/storage';
export function axisValue(value: number, center: number, deadzone: number, sensitivity: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(center)) return 0;
  const shifted = clamp(value - center, -1, 1);
  return Math.abs(shifted) <= deadzone ? 0 : clamp(Math.sign(shifted) * (Math.abs(shifted) - deadzone) / (1 - deadzone) * sensitivity, -1, 1);
}
export class InputManager {
  command: PilotCommand = structuredClone(DEFAULT_COMMAND);
  private pressed = new Set<string>();
  private centers: number[] = [];
  private connected = false;
  private active = true;
  private virtual = { pitch: 0, roll: 0, yaw: 0, brakes: 0 };
  private handlers = new AbortController();
  constructor(public preferences: Preferences, private action: (name: string) => void) {
    const opts = { signal: this.handlers.signal };
    window.addEventListener('keydown', e => this.keyDown(e), opts);
    window.addEventListener('keyup', e => this.pressed.delete(e.code), opts);
    window.addEventListener('blur', () => { this.active = false; this.neutralize(); }, opts);
    window.addEventListener('focus', () => { this.active = true; }, opts);
    window.addEventListener('gamepaddisconnected', () => this.neutralize(), opts);
  }
  private keyDown(e: KeyboardEvent): void {
    if (e.target instanceof Element && e.target.closest('input,select,textarea,dialog,[role=dialog]')) return;
    const item = Object.entries(this.preferences.keys).find(([, code]) => code === e.code)?.[0];
    if (!item) return;
    e.preventDefault(); this.pressed.add(e.code);
    if (e.repeat) return;
    if (item === 'flaps') this.patch({ flaps: (this.command.flaps + 0.5) % 1.5 });
    else if (item === 'gear') this.patch({ gearDown: !this.command.gearDown });
    else if (item === 'trim') this.patch({ trim: clamp(this.command.trim + (e.shiftKey ? -0.025 : 0.025), -1, 1) });
    else if (['camera', 'pause', 'map', 'panel', 'reset'].includes(item)) this.action(item);
  }
  patch(patch: Partial<PilotCommand>): void {
    for (const key of ['pitch', 'roll', 'yaw', 'brakes', 'throttle', 'flaps', 'trim'] as const) {
      if (patch[key] !== undefined && (!Number.isFinite(patch[key]) || patch[key]! < (['pitch', 'roll', 'yaw', 'trim'].includes(key) ? -1 : 0) || patch[key]! > 1)) return;
    }
    if (patch.gearDown !== undefined && typeof patch.gearDown !== 'boolean') return;
    if (patch.autopilotMode !== undefined && !['off', 'heading', 'altitude', 'both'].includes(patch.autopilotMode)) return;
    if (patch.targets && (!Number.isFinite(patch.targets.headingRad) || !Number.isFinite(patch.targets.altitudeM)
      || Math.abs(patch.targets.headingRad) > 1000 || patch.targets.altitudeM < 0 || patch.targets.altitudeM > 15000)) return;
    for (const key of ['pitch', 'roll', 'yaw', 'brakes'] as const) if (patch[key] !== undefined) {
      this.virtual[key] = clamp(patch[key]!, key === 'brakes' ? 0 : -1, 1);
    }
    this.command = { ...this.command, ...patch, sequence: this.command.sequence + 1,
      targets: { ...this.command.targets, ...patch.targets } };
  }
  neutralize(): void {
    this.pressed.clear(); this.virtual = { pitch: 0, roll: 0, yaw: 0, brakes: 0 };
    this.patch({ pitch: 0, roll: 0, yaw: 0, brakes: 0 });
  }
  calibrate(): boolean {
    const pad = Array.from(navigator.getGamepads?.() ?? []).find(Boolean);
    this.centers = pad ? [...pad.axes] : [];
    return !!pad;
  }
  poll(dt: number): PilotCommand {
    if (!this.active) return this.command;
    const held = (name: string) => this.pressed.has(this.preferences.keys[name]) ? 1 : 0;
    let pitch = (held('pitchUp') - held('pitchDown')) * this.preferences.sensitivity + this.virtual.pitch;
    let roll = (held('rollRight') - held('rollLeft')) * this.preferences.sensitivity + this.virtual.roll;
    let yaw = (held('yawRight') - held('yawLeft')) * this.preferences.sensitivity + this.virtual.yaw;
    const pad = Array.from(navigator.getGamepads?.() ?? []).find(Boolean);
    if (this.connected && !pad) { this.neutralize(); pitch = roll = yaw = 0; }
    this.connected = !!pad;
    if (pad) {
      const axis = (i: number) => axisValue(pad.axes[i] ?? 0, this.centers[i] ?? 0, this.preferences.deadzone, this.preferences.sensitivity);
      roll += axis(0); pitch -= axis(1); yaw += axis(2);
    }
    const manual = Math.max(Math.abs(pitch), Math.abs(roll), Math.abs(yaw)) > 0.1;
    this.command = { ...this.command, sequence: this.command.sequence + 1,
      pitch: clamp(pitch, -1, 1), roll: clamp(roll, -1, 1), yaw: clamp(yaw, -1, 1),
      throttle: clamp(this.command.throttle + (held('throttleUp') - held('throttleDown')) * dt * 0.25, 0, 1),
      brakes: Math.max(held('brakes'), this.virtual.brakes),
      autopilotMode: manual ? 'off' : this.command.autopilotMode };
    return this.command;
  }
  reset(): void { this.neutralize(); this.command = structuredClone(DEFAULT_COMMAND); }
  dispose(): void { this.handlers.abort(); this.neutralize(); }
}
