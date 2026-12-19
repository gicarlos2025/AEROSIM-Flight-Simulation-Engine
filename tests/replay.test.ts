import { expect, it } from 'vitest';
import { FlightEngine } from '../src/physics/engine';
import { FlightRecorder } from '../src/core/replay';
import { DEFAULT_COMMAND } from '../src/core/contracts';

it('replays the same commands from the same snapshot with identical physical results', () => {
  const engine = new FlightEngine(); const recorder = new FlightRecorder();
  recorder.begin(engine.snapshot());
  for (let i = 0; i < 600; i++) {
    const command = { ...DEFAULT_COMMAND, sequence: i, roll: i < 120 ? 0.1 : 0, throttle: 0.7 };
    recorder.capture(command); engine.step(command);
  }
  const expected = engine.snapshot();
  engine.restore(recorder.startReplay());
  let command;
  while ((command = recorder.next())) engine.step(command);
  expect(engine.snapshot()).toEqual(expected);
  expect(recorder.replaying).toBe(false);
});
it('requires a recording and isolates capture from later command mutation', () => {
  const recorder = new FlightRecorder();
  expect(() => recorder.startReplay()).toThrow();
  recorder.begin(new FlightEngine().snapshot());
  const command = structuredClone(DEFAULT_COMMAND);
  recorder.capture(command); command.pitch = 1;
  recorder.startReplay(); expect(recorder.next()?.pitch).toBe(0);
  recorder.stop(); expect(recorder.next()).toBeUndefined();
});
