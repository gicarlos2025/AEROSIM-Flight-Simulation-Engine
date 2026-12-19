import type { FlightState } from '../core/contracts';
export class FlightAudio {
  private context?: AudioContext;
  private engine?: OscillatorNode;
  private gain?: GainNode;
  private alarm?: OscillatorNode;
  private alarmGain?: GainNode;
  enabled = false;
  async toggle(): Promise<boolean> {
    if (!this.context) {
      this.context = new AudioContext();
      this.engine = this.context.createOscillator(); this.engine.type = 'sawtooth';
      this.gain = this.context.createGain(); this.gain.gain.value = 0;
      const filter = this.context.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
      this.engine.connect(filter).connect(this.gain).connect(this.context.destination); this.engine.start();
      this.alarm = this.context.createOscillator(); this.alarm.frequency.value = 820;
      this.alarmGain = this.context.createGain(); this.alarmGain.gain.value = 0;
      this.alarm.connect(this.alarmGain).connect(this.context.destination); this.alarm.start();
    }
    await this.context.resume(); this.enabled = !this.enabled; return this.enabled;
  }
  update(state: FlightState, paused: boolean): void {
    if (!this.context || !this.gain || !this.engine || !this.alarmGain) return;
    const time = this.context.currentTime;
    const power = state.engines.reduce((sum, e) => sum + e.power01, 0) / state.engines.length;
    const rpm = state.engines.reduce((sum, e) => sum + e.rpm, 0) / state.engines.length;
    this.engine.frequency.setTargetAtTime(Math.max(25, rpm / 30), time, 0.15);
    this.gain.gain.setTargetAtTime(this.enabled && !paused ? 0.012 + power * 0.028 : 0, time, 0.12);
    const stall = state.alerts.some(a => /stall|estol/i.test(a));
    this.alarmGain.gain.setTargetAtTime(this.enabled && !paused && stall ? 0.018 : 0, time, 0.06);
  }
  dispose(): void { this.engine?.stop(); this.alarm?.stop(); void this.context?.close(); }
}
