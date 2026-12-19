import { describe, expect, it, vi, afterEach } from 'vitest';
import { FixedClock } from '../src/core/clock';
import { DEFAULT_COMMAND, FIXED_DT, terrainHeight } from '../src/core/contracts';
import { axisValue, InputManager } from '../src/controls/input';
import { DEFAULT_PREFERENCES, loadPreferences, parseSession, readJson, writeJson } from '../src/persistence/storage';

afterEach(() => vi.unstubAllGlobals());
describe('fixed simulation clock', () => {
  it('runs 120 fixed steps per second independently of render frequency', () => {
    for (const frames of [30, 60, 144]) {
      const clock = new FixedClock(); let ticks = 0;
      for (let i = 0; i < frames; i++) clock.advance(1 / frames, false, () => ticks++);
      expect(ticks).toBeGreaterThanOrEqual(119); expect(ticks).toBeLessThanOrEqual(120);
    }
  });
  it('freezes paused time and bounds catch-up after stalls', () => {
    const clock = new FixedClock(); const step = vi.fn();
    clock.advance(10, true, step); expect(step).not.toHaveBeenCalled();
    clock.advance(10, false, step); expect(step.mock.calls.length).toBeLessThanOrEqual(24);
    const count = step.mock.calls.length;
    clock.advance(NaN, false, step); expect(step).toHaveBeenCalledTimes(count);
    clock.reset(); expect(clock.advance(0, false, step)).toBe(0);
    clock.advance(FIXED_DT, false, step); expect(step).toHaveBeenCalledTimes(count + 1);
  });
});
describe('calibrated controls', () => {
  it('ignores invalid virtual controls before they can reach the physics loop', () => {
    vi.stubGlobal('window', new EventTarget());
    const input = new InputManager(structuredClone(DEFAULT_PREFERENCES), () => {});
    const initial = structuredClone(input.command);
    input.patch({ pitch: NaN }); input.patch({ throttle: 8 });
    input.patch({ targets: { headingRad: Infinity, altitudeM: 900 } });
    expect(input.command).toEqual(initial);
    input.patch({ pitch: 0.25, throttle: 0.8 });
    expect(input.command.pitch).toBe(0.25); expect(input.command.throttle).toBe(0.8);
    input.dispose();
  });
  it('removes center offset and deadzone, saturates axes, rejects nonfinite inputs', () => {
    expect(axisValue(0.15, 0.1, 0.08, 1)).toBe(0);
    expect(axisValue(1, 0, 0.08, 2)).toBe(1);
    expect(axisValue(-1, 0, 0.08, 2)).toBe(-1);
    expect(axisValue(NaN, 0, 0.08, 1)).toBe(0);
    expect(axisValue(0.7, 0.2, 0, 1)).toBeCloseTo(0.5);
  });
});
describe('shared terrain and units', () => {
  it('keeps entire runway corridor flat and landscape deterministic and finite', () => {
    for (let n = -2000; n < 2000; n += 100) expect(terrainHeight(n, 0)).toBe(0);
    for (let n = -10000; n < 10000; n += 137) {
      expect(Number.isFinite(terrainHeight(n, n * 0.7))).toBe(true);
      expect(terrainHeight(n, n * 0.7)).toBe(terrainHeight(n, n * 0.7));
    }
  });
});
describe('versioned persistence', () => {
  const mockStore = () => {
    const values = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => values.set(k,v) });
    return values;
  };
  it('roundtrips preferences and rejects corrupt/out-of-range settings', () => {
    const values = mockStore();
    expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);
    writeJson('preferences', { ...DEFAULT_PREFERENCES, sensitivity: 1.4, quality: 'low', renderMode: '2d' });
    expect(loadPreferences().sensitivity).toBe(1.4);
    expect(loadPreferences().quality).toBe('low');
    expect(loadPreferences().renderMode).toBe('2d');
    writeJson('preferences', { version: 1, deadzone: 4, sensitivity: 'bad', keys: { pause: '<script>' } });
    expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);
    values.set('aerosim:preferences', '{bad json'); expect(readJson('preferences')).toBeNull();
  });
  it('handles denied storage and bounds JSON sizes and session command ranges', () => {
    mockStore(); expect(() => writeJson('session', 'x'.repeat(140000))).toThrow();
    expect(() => parseSession(null)).toThrow();
    expect(() => parseSession({ version: 1, state: {}, command: { ...DEFAULT_COMMAND, pitch: 8 } })).toThrow();
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('denied'); } });
    expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);
  });
});
