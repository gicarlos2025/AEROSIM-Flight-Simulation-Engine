import './styles.css';
import { FlightEngine } from './physics/engine';
import { FixedClock } from './core/clock';
import { FlightRecorder } from './core/replay';
import { InputManager } from './controls/input';
import { FlightAudio } from './audio/audio';
import { loadPreferences, parseSession, readJson, writeJson } from './persistence/storage';
import { Cockpit } from './ui/cockpit';
import { WorldView } from './world/world';

const root = document.querySelector<HTMLElement>('#app')!;
const engine = new FlightEngine();
const clock = new FixedClock();
const recorder = new FlightRecorder();
const preferences = loadPreferences();
const audio = new FlightAudio();
let paused = false;
let cameraIndex = 0;
const cameras = ['chase', 'orbit', 'side', 'top'] as const;
let previous = engine.snapshot();
let current = previous;
let cockpit: Cockpit;
let world: WorldView;
const input = new InputManager(preferences, action);
function notify(message: string): void { cockpit?.setNotice(message); }
function reset(runway: boolean): void {
  recorder.stop();
  engine.reset(runway ? 'runway' : 'flight'); input.reset();
  if (runway) input.patch({ throttle: 0, gearDown: true });
  current = previous = engine.snapshot(); clock.reset(); paused = false;
  notify(runway ? 'Na cabeceira: aplique potência para decolar.' : 'Nova sessão de voo iniciada.');
}
function action(name: string): void {
  try {
    switch (name) {
      case 'pause': paused = !paused; clock.reset(); input.neutralize(); break;
      case 'reset': reset(false); break;
      case 'runway': reset(true); break;
      case 'camera': cameraIndex = (cameraIndex + 1) % cameras.length; world.setCamera(cameras[cameraIndex]); break;
      case 'audio': void audio.toggle().catch(() => notify('Áudio indisponível neste dispositivo.')); break;
      case 'save': writeJson('session', { version: 1, state: current, command: input.command }); notify('Sessão salva neste dispositivo.'); break;
      case 'record':
        if (recorder.recording) { recorder.stop(); notify(`Gravação pronta: ${(recorder.length / 120).toFixed(1)} s.`); }
        else { recorder.begin(current); notify('Gravando comandos (máximo 60 s). Clique Gravar para encerrar.'); }
        break;
      case 'replay':
        engine.restore(recorder.startReplay()); current = previous = engine.snapshot();
        input.neutralize(); clock.reset(); paused = false; notify('Reproduzindo comandos gravados.'); break;
      case 'load': {
        const saved = parseSession(readJson('session'));
        engine.restore(saved.state); recorder.stop(); input.neutralize(); input.command = structuredClone(saved.command);
        current = previous = engine.snapshot(); clock.reset(); paused = true;
        notify('Sessão restaurada em pausa. Pressione P para continuar.'); break;
      }
      case 'calibrate': notify(input.calibrate() ? 'Joystick calibrado. Centro dos eixos registrado.' : 'Conecte o joystick e pressione um botão.'); break;
      case 'map': case 'panel': case 'settings': cockpit?.handleAction(name); break;
    }
  } catch (error) { notify(error instanceof Error ? error.message : 'Operação indisponível.'); }
}
cockpit = new Cockpit(root, {
  action,
  command: patch => input.patch(patch),
  setting: (name, value) => {
    if (name === 'quality' && ['low', 'medium', 'high'].includes(String(value))) {
      preferences.quality = value as typeof preferences.quality; world?.setQuality(preferences.quality);
    } else if (name === 'renderMode' && (value === 'auto' || value === '2d')) {
      preferences.renderMode = value; world?.setRenderMode(value);
    } else if (name === 'environmentMode' && ['auto','sunset','twilight','night'].includes(String(value))) {
      preferences.environmentMode = value as typeof preferences.environmentMode; world?.setEnvironment(preferences.environmentMode);
    } else if (name === 'sensitivity' && Number(value) >= 0.1 && Number(value) <= 2) preferences.sensitivity = Number(value);
    else if (name === 'deadzone' && Number(value) >= 0 && Number(value) < 0.5) preferences.deadzone = Number(value);
    else if ((name === 'panelRatio' || name === 'split') && Number(value) >= 40 && Number(value) <= 85) preferences.panelRatio = Number(value);
    else if (name.startsWith('key:') && name.slice(4) in preferences.keys) preferences.keys[name.slice(4)] = String(value);
    try { writeJson('preferences', preferences); } catch { notify('Preferências não puderam ser salvas.'); }
  },
});
world = new WorldView(cockpit.worldHost); world.setQuality(preferences.quality);
world.setRenderMode(preferences.renderMode);
world.setEnvironment(preferences.environmentMode);
cockpit.applyPreferences(preferences);
let last = performance.now();
let fps = 60;
let frameCount = 0;
let perfStart = last;
let animation = 0;
function frame(now: number): void {
  const elapsed = Math.max(0, (now - last) / 1000); last = now;
  const command = input.poll(Math.min(elapsed, 0.1));
  const alpha = clock.advance(elapsed, paused, () => {
    if (paused) return;
    let activeCommand = command;
    if (recorder.replaying) {
      const replayCommand = recorder.next();
      if (!replayCommand) { paused = true; notify('Replay concluído. Voo pausado.'); return; }
      activeCommand = replayCommand;
    }
    recorder.capture(activeCommand);
    previous = current; engine.step(activeCommand); current = engine.snapshot();
  });
  world.render(previous, current, alpha, Math.min(elapsed, 0.1));
  frameCount++;
  if (now - perfStart >= 500) { fps = frameCount * 1000 / (now - perfStart); frameCount = 0; perfStart = now; }
  cockpit.update(current, { fps, paused, camera: cameras[cameraIndex], mode: world.mode, drawCalls: world.drawCalls, audio: audio.enabled, environment: world.environment });
  cockpit.syncCommand(command);
  audio.update(current, paused);
  animation = requestAnimationFrame(frame);
}
window.addEventListener('blur', () => { paused = true; clock.reset(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { paused = true; input.neutralize(); clock.reset(); }
  last = performance.now();
});
window.addEventListener('beforeunload', () => {
  cancelAnimationFrame(animation); input.dispose(); world.dispose(); audio.dispose();
});
// Read-only diagnostics for reproducible browser validation; no mutable state is exposed.
Object.defineProperty(window, '__aerosim', { value: Object.freeze({
  snapshot: () => engine.snapshot(), metrics: () => ({ fps, drawCalls: world.drawCalls, mode: world.mode, paused, environment: world.environment }),
}) });
animation = requestAnimationFrame(frame);
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('./sw.js').catch(() => {
    notify('Cache web indisponível; use o aplicativo desktop para execução offline.');
  });
}
