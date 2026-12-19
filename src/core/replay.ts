import type { FlightState, PilotCommand } from './contracts';
/** Bounded in-memory recorder: 60 seconds at 120Hz. No wall-clock events in replay. */
export class FlightRecorder {
  private initial?: FlightState;
  private commands: PilotCommand[] = [];
  private index = 0;
  recording = false;
  replaying = false;
  get length(): number { return this.commands.length; }
  begin(state: FlightState): void {
    this.initial = structuredClone(state); this.commands = []; this.index = 0;
    this.recording = true; this.replaying = false;
  }
  stop(): void { this.recording = false; this.replaying = false; }
  capture(command: PilotCommand): void {
    if (!this.recording) return;
    this.commands.push(structuredClone(command));
    if (this.commands.length >= 7200) this.recording = false;
  }
  startReplay(): FlightState {
    if (!this.initial || !this.commands.length) throw new Error('Grave um trecho de voo primeiro.');
    this.recording = false; this.replaying = true; this.index = 0;
    return structuredClone(this.initial);
  }
  next(): PilotCommand | undefined {
    if (!this.replaying) return undefined;
    const value = this.commands[this.index++];
    if (!value) this.replaying = false;
    return value;
  }
}
