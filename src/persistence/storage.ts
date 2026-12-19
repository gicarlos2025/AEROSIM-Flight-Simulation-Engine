import { DEFAULT_COMMAND, type FlightState, type PilotCommand } from '../core/contracts';
import type { EnvironmentMode } from '../world/environment';
export interface Preferences {
  version: 1; quality: 'low' | 'medium' | 'high'; sensitivity: number; deadzone: number;
  panelRatio: number; renderMode: 'auto' | '2d'; environmentMode: EnvironmentMode; keys: Record<string, string>;
}
export const DEFAULT_PREFERENCES: Preferences = {
  version: 1, quality: 'medium', sensitivity: 0.75, deadzone: 0.08, panelRatio: 65, renderMode: 'auto', environmentMode: 'auto',
  keys: { pitchUp: 'KeyS', pitchDown: 'KeyW', rollLeft: 'KeyA', rollRight: 'KeyD',
    yawLeft: 'KeyQ', yawRight: 'KeyE', throttleUp: 'ShiftLeft', throttleDown: 'ControlLeft',
    flaps: 'KeyF', gear: 'KeyG', brakes: 'KeyB', trim: 'KeyT', camera: 'KeyC',
    pause: 'KeyP', map: 'KeyM', panel: 'KeyH', reset: 'KeyR' },
};
export interface SavedSession { version: 1; state: FlightState; command: PilotCommand }
const maxSize = 128 * 1024;
export function readJson(key: string): unknown {
  try { const text = localStorage.getItem(`aerosim:${key}`); return text && text.length <= maxSize ? JSON.parse(text) : null; }
  catch { return null; }
}
export function writeJson(key: string, value: unknown): void {
  const text = JSON.stringify(value);
  if (text.length > maxSize) throw new Error('Dados excedem 128 KiB.');
  localStorage.setItem(`aerosim:${key}`, text);
}
export function loadPreferences(): Preferences {
  const p = readJson('preferences') as Partial<Preferences> | null;
  const base = structuredClone(DEFAULT_PREFERENCES);
  if (!p || p.version !== 1) return base;
  if (['low', 'medium', 'high'].includes(p.quality as string)) base.quality = p.quality!;
  if (p.renderMode === 'auto' || p.renderMode === '2d') base.renderMode = p.renderMode;
  if (['auto','sunset','twilight','night'].includes(p.environmentMode as string)) base.environmentMode = p.environmentMode!;
  if (Number.isFinite(p.sensitivity) && p.sensitivity! >= 0.1 && p.sensitivity! <= 2) base.sensitivity = p.sensitivity!;
  if (Number.isFinite(p.deadzone) && p.deadzone! >= 0 && p.deadzone! < 0.5) base.deadzone = p.deadzone!;
  if (Number.isFinite(p.panelRatio) && p.panelRatio! >= 40 && p.panelRatio! <= 85) base.panelRatio = p.panelRatio!;
  if (p.keys && typeof p.keys === 'object') for (const key of Object.keys(base.keys)) {
    const value = p.keys[key];
    if (typeof value === 'string' && /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Shift(Left|Right)|Control(Left|Right))$/.test(value)) base.keys[key] = value;
  }
  return base;
}
export function parseSession(value: unknown): SavedSession {
  if (!value || typeof value !== 'object') throw new Error('Sessão ausente.');
  const s = value as SavedSession;
  if (s.version !== 1 || !s.state || !s.command) throw new Error('Versão de sessão inválida.');
  const command = { ...DEFAULT_COMMAND, ...s.command };
  for (const key of ['sequence', 'pitch', 'roll', 'yaw', 'throttle', 'flaps', 'brakes', 'trim'] as const) {
    if (typeof command[key] !== 'number' || !Number.isFinite(command[key])) throw new Error('Comando salvo inválido.');
  }
  if (!command.targets || !Number.isFinite(command.targets.headingRad) || !Number.isFinite(command.targets.altitudeM)) throw new Error('Alvos inválidos.');
  if (typeof command.gearDown !== 'boolean' || !['off', 'heading', 'altitude', 'both'].includes(command.autopilotMode)
    || command.sequence < 0 || !Number.isInteger(command.sequence)
    || [command.pitch, command.roll, command.yaw, command.trim].some(v => Math.abs(v) > 1)
    || [command.throttle, command.flaps, command.brakes].some(v => v < 0 || v > 1)) throw new Error('Comando salvo fora da faixa.');
  return { version: 1, state: s.state, command };
}
