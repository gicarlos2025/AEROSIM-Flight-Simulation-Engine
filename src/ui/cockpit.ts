import type { FlightState, PilotCommand, AutopilotMode } from '../core/contracts';
import { terrainHeight } from '../core/contracts';
import { COAST_EAST_M } from '../world/environment';

export interface CockpitCallbacks {
  action(name: string): void;
  command(patch: Partial<PilotCommand>): void;
  setting(name: string, value: string | number): void;
}
export interface Telemetry { fps: number; paused: boolean; camera: string; mode: string; drawCalls: number; audio: boolean; environment?: { phase: string; clock: string } }
const deg = (v: number) => v * 180 / Math.PI;
const heading = (v: number) => ((Math.round(deg(v)) % 360) + 360) % 360;
const fmt = (v: number, decimals = 0) => Number.isFinite(v) ? v.toFixed(decimals) : '—';
const planeIcon = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2 2 7 8 5v2l-8-2v5l3 2v1l-5-1-5 1v-1l3-2v-5l-8 2v-2l8-5z"/></svg>';

function pfdMarkup(): string {
  let ladder = '';
  for (let d = -60; d <= 60; d += 5) {
    if (!d) continue;
    const w = d % 10 === 0 ? 40 : 20;
    const y = -d * 3;
    ladder += `<path d="M${-w} ${y}h${w - 8}m16 0h${w - 8}"/><text x="${w + 6}" y="${y + 3}">${Math.abs(d)}</text>`;
  }
  let rose = '';
  for (let d = 0; d < 360; d += 10) {
    rose += `<g transform="rotate(${d})"><path d="M0 -83v${d % 30 === 0 ? 10 : 5}"/>${d % 30 === 0 ? `<text y="-66" transform="rotate(${-d} 0 -70)">${d === 0 ? 'N' : d === 90 ? 'E' : d === 180 ? 'S' : d === 270 ? 'W' : d / 10}</text>` : ''}</g>`;
  }
  return `<svg class="pfd-svg" viewBox="0 0 510 286" role="img" aria-label="Primary flight display: atitude, velocidade, altitude e rumo">
    <defs><clipPath id="attitude-clip"><rect x="76" y="12" width="326" height="157" rx="4"/></clipPath><clipPath id="ias-clip"><rect x="7" y="18" width="61" height="146"/></clipPath><clipPath id="alt-clip"><rect x="412" y="18" width="80" height="146"/></clipPath></defs>
    <g clip-path="url(#attitude-clip)"><g transform="translate(239 90)"><g id="attitude-rotate"><g id="attitude-pitch"><rect x="-500" y="-1000" width="1000" height="1000" fill="#247eaf"/><rect x="-500" y="0" width="1000" height="1000" fill="#866844"/><path d="M-500 0h1000" stroke="#fff" stroke-width="2"/><g stroke="#e9f6ff" stroke-width="1" fill="#fff" font-size="10" text-anchor="start">${ladder}</g></g></g></g></g>
    <g fill="none" stroke="#fff" stroke-width="1"><path d="M160 29A100 100 0 0 1 318 29"/><path d="m239 13-5 9h10z" fill="#fff"/>${[-60,-45,-30,-20,-10,10,20,30,45,60].map(d => `<path d="M239 14v${d % 30 === 0 ? 10 : 5}" transform="rotate(${d} 239 90)"/>`).join('')}</g>
    <path d="M185 91h35v7h9m64-7h-35v7h-9" fill="none" stroke="#10151b" stroke-width="7"/><path d="M185 90h35v7h9m64-7h-35v7h-9" fill="none" stroke="#ffe067" stroke-width="3"/><circle cx="239" cy="90" r="3" fill="#ffe067"/>
    <g clip-path="url(#ias-clip)"><rect x="7" y="18" width="61" height="146" fill="#192b35"/><g id="ias-ticks" fill="#fff" font-size="11" text-anchor="end"></g></g><rect x="9" y="76" width="66" height="28" fill="#080e14" stroke="#d7f1ff"/><text id="pfd-ias" x="56" y="96" text-anchor="end" font-size="21" fill="#fff">—</text><text x="10" y="12" fill="#90a8ba" font-size="9">IAS / KT</text>
    <g clip-path="url(#alt-clip)"><rect x="412" y="18" width="80" height="146" fill="#192b35"/><g id="alt-ticks" fill="#fff" font-size="11"></g></g><rect x="405" y="76" width="88" height="28" fill="#080e14" stroke="#d7f1ff"/><text id="pfd-alt" x="484" y="96" text-anchor="end" font-size="20" fill="#fff">—</text><text x="417" y="12" fill="#90a8ba" font-size="9">ALT / FT MSL</text>
    <rect x="497" y="18" width="10" height="146" fill="#16232c"/><path d="M497 90h10" stroke="#ddd"/><rect id="vsi-bar" x="499" y="90" width="6" height="1" fill="#60d5b6"/>
    <text id="pfd-vsi" x="493" y="181" text-anchor="end" fill="#60d5b6" font-size="10">0 FPM</text><text id="pfd-agl" x="82" y="182" fill="#e6f1f6" font-size="10">AGL — FT</text>
    <g transform="translate(239 255)"><g id="compass-rose" fill="#d2e1e8" stroke="#a2b9c5" stroke-width="1" font-size="11" text-anchor="middle">${rose}</g><path d="M0 -61v113m-26-26 26 10 26-10M-6 9H6" fill="none" stroke="#56c8e8" stroke-width="2"/><path d="m0-87-5-8h10z" fill="#ffe067"/></g>
    <rect x="212" y="188" width="54" height="22" rx="3" fill="#070e14" stroke="#4c6879"/><text id="pfd-heading" x="239" y="204" text-anchor="middle" fill="#fff" font-size="16">000°</text>
    <text id="pfd-tas" x="8" y="209" fill="#90a8ba" font-size="10">TAS — KT</text><text id="pfd-gs" x="8" y="225" fill="#90a8ba" font-size="10">GS — KT</text><text x="8" y="278" fill="#677f8f" font-size="9">BARO 1013 • STD</text><text id="pfd-wind" x="493" y="278" text-anchor="end" fill="#90a8ba" font-size="9">WIND —</text>
  </svg>`;
}

export class Cockpit {
  readonly worldHost: HTMLElement;
  private readonly root: HTMLElement;
  private readonly callbacks: CockpitCallbacks;
  private readonly nodes = new Map<string, HTMLElement | SVGElement>();
  private readonly map: HTMLCanvasElement;
  private readonly dialog: HTMLDialogElement;
  private radar = false;
  private panelVisible = true;
  private lastMap = 0;
  private lastTick = -1;
  private tickTime = performance.now();
  private targets = { headingRad: 0, altitudeM: 900 };

  constructor(root: HTMLElement, callbacks: CockpitCallbacks) {
    this.root = root;
    this.callbacks = callbacks;
    root.innerHTML = `<div class="sim-shell">
      <header class="topbar"><a class="brand" href="#" aria-label="AeroSim início">${planeIcon}<span>AERO<span class="brand-light">SIM</span><small>FLIGHT SIMULATION ENGINE</small></span></a><span class="project-tag">TWIN TURBOPROP <b>EXPERIMENTAL</b></span><div class="top-spacer"></div><span class="offline-badge"><i></i> LOCAL / OFFLINE</span><button data-action="audio" id="audio-button" title="Ativar áudio">♪ <span>Áudio</span></button><button data-action="settings" title="Configurações">⚙ <span>Ajustes</span></button><button data-action="pause" id="pause-button" class="pause-button" title="P — Pausa">Ⅱ <span>Pausar</span></button></header>
      <main class="flight-workspace"><section class="world-section" aria-label="Visualização externa"><div class="world-host"></div><div class="view-top"><div class="view-label"><span class="cyan-dot"></span><span>EXTERNAL VIEW</span><b id="camera-name">CHASE CAMERA</b></div><span class="flight-label">AS-200 <span> / </span> EXPLORER</span></div><div class="world-left"><div class="flight-chip"><span>FLIGHT STATUS</span><b id="flight-status">EM VOO</b></div><div class="weather-chip"><span>ATMOSFERA</span><b id="weather-value">ISA • VENTO 2 KT</b></div></div><div class="world-right"><span>ALTITUDE MSL</span><strong id="world-altitude">—<small>FT</small></strong><span>GROUND SPEED</span><strong id="world-speed">—<small>KT</small></strong></div><div id="paused-overlay" class="paused-overlay" hidden><span>Ⅱ</span><h1>Voo pausado</h1><p>Pressione P ou selecione Retomar.</p></div><div id="data-warning" class="data-warning" hidden>DADOS INDISPONÍVEIS</div><div class="view-bottom"><div class="camera-switch"><button data-action="camera" title="C — Alternar câmera">◉ <span id="camera-label">Traseira</span> <kbd>C</kbd></button><button data-action="reset" title="Reiniciar em voo">↺ <span>Reiniciar voo</span></button><button data-action="runway" title="Iniciar na pista">↗ <span>Na pista</span></button></div><span class="world-caption">PROCEDURAL LANDSCAPE <i>•</i> EDUCATIONAL FLIGHT MODEL</span></div></section>
      <div class="splitter"><span>FLIGHT DECK</span><label title="Ajustar proporção da visualização">VISUALIZAÇÃO <input id="split-range" type="range" min="45" max="78" value="65" aria-label="Proporção da visualização em porcentagem"/></label><button data-action="panel" aria-label="Ocultar instrumentos">⌄</button></div>
      <section class="flight-deck" aria-label="Instrumentação aeronáutica"><article class="instrument pfd"><div class="instrument-header"><span><i></i>PRIMARY FLIGHT DISPLAY</span><b id="ap-status">AP OFF</b></div><div class="pfd-container">${pfdMarkup()}<div id="pfd-invalid" class="pfd-invalid" hidden>ATT / AIR DATA INVALID</div></div></article>
      <article class="instrument mfd"><div class="instrument-header"><span><i></i>MULTIFUNCTION DISPLAY</span><button data-action="map" id="map-mode">MAP / WX</button></div><div class="map-container"><canvas id="nav-map" width="560" height="320" aria-label="Mapa local de navegação; norte para cima"></canvas><div class="map-badges"><span id="map-title">NAVIGATION</span><span>N ↑ &nbsp; 5 KM</span></div><span id="map-caption" class="map-caption">LOCAL TERRAIN • RWY 18 / 36</span></div><div class="map-footer"><span id="map-position">N 0.00 / E 0.00 KM</span><span id="map-time">00:00:00</span></div></article>
      <article class="instrument systems"><div class="instrument-header"><span><i></i>ENGINE & SYSTEMS</span><b>2 × TP</b></div><div class="engine-grid"><span class="engine-label">ENGINE</span><span class="engine-name">L</span><span class="engine-name">R</span><span class="engine-label">POWER</span><strong id="engine-power-0">—</strong><strong id="engine-power-1">—</strong><span></span><meter id="engine-meter-0" min="0" max="100" value="0" aria-label="Potência motor esquerdo"></meter><meter id="engine-meter-1" min="0" max="100" value="0" aria-label="Potência motor direito"></meter><span class="engine-label">PROP RPM</span><b id="engine-rpm-0">—</b><b id="engine-rpm-1">—</b><span class="engine-label">FUEL KG</span><b id="engine-fuel-0">—</b><b id="engine-fuel-1">—</b></div><div class="system-row"><span>GEAR <b id="gear-status">UP</b></span><span>FLAPS <b id="flap-status">0%</b></span></div><div id="annunciator" class="annunciator" role="status">● SYSTEMS NORMAL</div><div class="system-footer"><button data-action="save">↓ Salvar</button><button data-action="load">↑ Carregar</button></div><div class="system-footer replay-controls"><button data-action="record" title="Iniciar/parar gravação determinística">● Gravar</button><button data-action="replay" title="Reproduzir comandos gravados">▶ Replay</button></div></article>
      <article class="instrument control-panel"><div class="instrument-header"><span><i></i>FLIGHT CONTROLS</span><b>VIRTUAL</b></div><div class="control-main"><label class="throttle-label">POWER <output id="throttle-value">62%</output><input data-command="throttle" type="range" min="0" max="1" step="0.01" value="0.62" aria-label="Potência"/></label><div class="config-buttons"><label><input data-command="gearDown" type="checkbox"/> GEAR</label><label>FLAPS <select data-command="flaps" aria-label="Flaps"><option value="0">0°</option><option value="0.5">15°</option><option value="1">30°</option></select></label><button id="brake-button" aria-label="Freios enquanto pressionado">BRAKE</button></div></div><div class="autopilot-row"><label>AP <select data-command="autopilotMode" aria-label="Modo do piloto automático"><option value="off">OFF</option><option value="heading">HDG</option><option value="altitude">ALT</option><option value="both">HDG+ALT</option></select></label><label>HDG <input id="target-heading" type="number" min="0" max="359" value="0" step="1" aria-label="Rumo selecionado graus"/></label><label>ALT FT <input id="target-altitude" type="number" min="0" max="30000" value="2953" step="100" aria-label="Altitude selecionada pés"/></label></div><div class="axis-controls">${['pitch','roll','yaw','trim'].map((n,i) => `<label>${['PITCH','ROLL','YAW','TRIM'][i]}<input data-command="${n}" type="range" min="-1" max="1" step="0.01" value="0" aria-label="${n}"/></label>`).join('')}</div><div class="key-hints"><kbd>W S</kbd> PITCH <kbd>A D</kbd> ROLL <kbd>Q E</kbd> YAW <kbd>⇧ Ctrl</kbd> POWER</div></article></section></main>
      <footer class="statusbar"><span class="status-brand">AEROSIM <b>EDUCATIONAL SIMULATION</b></span><span id="notice" role="status">Modelo experimental • sem certificação aeronáutica</span><span class="status-metrics"><b id="render-mode">3D</b><span id="fps-value">— FPS</span><span id="tick-value">TICK 0</span><i class="cyan-dot"></i>120 HZ</span></footer>
      <dialog id="settings-dialog"><form method="dialog"><div class="dialog-heading"><div><span class="eyebrow">AEROSIM / PREFERÊNCIAS</span><h2>Configurações de voo</h2></div><button aria-label="Fechar configurações">✕</button></div><div class="settings-grid"><label>Qualidade gráfica<select data-setting="quality"><option value="low">Baixa</option><option value="medium" selected>Média</option><option value="high">Alta</option></select></label><label>Sensibilidade<input data-setting="sensitivity" type="range" min="0.2" max="2" step="0.1" value="1"/></label><label>Zona morta joystick<input data-setting="deadzone" type="range" min="0" max="0.4" step="0.01" value="0.12"/></label><label>Proporção mundo / painel<input data-setting="split" type="range" min="45" max="78" value="65"/></label></div><h3>Remapeamento de teclado</h3><p class="muted">Clique em uma tecla e pressione a nova tecla. Os códigos seguem o padrão KeyboardEvent.code.</p><div class="key-grid">${[['pitchUp','KeyS','Nariz acima'],['pitchDown','KeyW','Nariz abaixo'],['rollLeft','KeyA','Rolar esquerda'],['rollRight','KeyD','Rolar direita'],['yawLeft','KeyQ','Leme esquerda'],['yawRight','KeyE','Leme direita'],['throttleUp','ShiftLeft','Mais potência'],['throttleDown','ControlLeft','Menos potência']].map(([name,key,label]) => `<label>${label}<input data-key="${name}" value="${key}" readonly aria-label="Remapear ${label}"/></label>`).join('')}</div><div class="settings-actions"><button type="button" data-action="calibrate">◎ Calibrar joystick</button><button type="button" data-action="reset">↺ Reiniciar voo</button></div><p class="muted">F: flaps · G: trem · B: freios · T: trim · C: câmera · P: pausa · M: mapa/radar · H: painel.<br/>Mouse: controles virtuais. Joystick: eixos 0/1/2 para rolagem, pitch e leme; potência por teclado ou controle virtual. Calibre com manche centralizado.<br/>Radar é uma visualização meteorológica sintética, sem dados operacionais ou conexão externa.</p><button class="primary-button">Concluir</button></form></dialog></div>`;
    root.querySelector('.settings-grid')!.insertAdjacentHTML('beforeend', '<label>Visualização<select data-setting="renderMode"><option value="auto">3D automático</option><option value="2d">2D alternativo (leve)</option></select></label>');
    root.querySelector('.settings-grid')!.insertAdjacentHTML('beforeend', '<label>Iluminação do cenário<select data-setting="environmentMode"><option value="auto">Pôr do sol → noite (4 min)</option><option value="sunset">Pôr do sol</option><option value="twilight">Crepúsculo</option><option value="night">Noite iluminada</option></select></label>');
    root.querySelector('.world-left')!.insertAdjacentHTML('beforeend', '<div class="weather-chip"><span>CENÁRIO COSTEIRO</span><b id="environment-phase" role="status">PÔR DO SOL · 18:00</b></div>');
    this.worldHost = root.querySelector('.world-host')!;
    this.map = root.querySelector('#nav-map')!;
    this.dialog = root.querySelector('#settings-dialog')!;
    root.querySelectorAll<HTMLElement | SVGElement>('[id]').forEach(el => this.nodes.set(el.id, el));
    root.querySelectorAll<HTMLButtonElement>('[data-action]').forEach(button => button.addEventListener('click', event => {
      event.preventDefault();
      const name = button.dataset.action!;
      callbacks.action(name);
    }));
    root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-command]').forEach(input => input.addEventListener('input', () => {
      const key = input.dataset.command!;
      const value = key === 'gearDown' ? (input as HTMLInputElement).checked : key === 'autopilotMode' ? input.value as AutopilotMode : Number(input.value);
      callbacks.command({ [key]: value });
      if (key === 'throttle') this.text('throttle-value', `${Math.round(Number(value) * 100)}%`);
    }));
    for (const key of ['pitch','roll','yaw']) {
      const slider = root.querySelector<HTMLInputElement>(`[data-command="${key}"]`)!;
      const release = () => { slider.value = '0'; callbacks.command({ [key]: 0 }); };
      slider.addEventListener('pointerup', release);
      slider.addEventListener('pointercancel', release);
      slider.addEventListener('blur', release);
      slider.addEventListener('keyup', release);
    }
    root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-setting]').forEach(input => input.addEventListener('input', () => {
      const name = input.dataset.setting!;
      const value = input.type === 'range' ? Number(input.value) : input.value;
      if (name === 'split') this.setSplit(Number(value));
      callbacks.setting(name, value);
    }));
    root.querySelectorAll<HTMLInputElement>('[data-key]').forEach(input => input.addEventListener('keydown', e => {
      if (e.code === 'Tab' || e.code === 'Escape') return;
      e.preventDefault(); e.stopPropagation(); input.value = e.code;
      callbacks.setting(`key:${input.dataset.key!}`, e.code);
    }));
    root.querySelector<HTMLInputElement>('#split-range')!.addEventListener('input', e => {
      const value = Number((e.target as HTMLInputElement).value); this.setSplit(value); callbacks.setting('split', value);
    });
    for (const id of ['target-heading','target-altitude']) root.querySelector<HTMLInputElement>(`#${id}`)!.addEventListener('change', () => {
      const hdg = Number(root.querySelector<HTMLInputElement>('#target-heading')!.value);
      const alt = Number(root.querySelector<HTMLInputElement>('#target-altitude')!.value);
      this.targets = { headingRad: Math.min(359, Math.max(0, hdg)) * Math.PI / 180, altitudeM: Math.max(0, Math.min(30000, alt)) / 3.28084 };
      callbacks.command({ targets: { ...this.targets } });
    });
    const brake = root.querySelector<HTMLButtonElement>('#brake-button')!;
    brake.addEventListener('pointerdown', e => { brake.setPointerCapture(e.pointerId); callbacks.command({ brakes: 1 }); brake.classList.add('active'); });
    const releaseBrake = () => { callbacks.command({ brakes: 0 }); brake.classList.remove('active'); };
    brake.addEventListener('pointerup', releaseBrake); brake.addEventListener('pointercancel', releaseBrake); brake.addEventListener('blur', releaseBrake);
    brake.addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); callbacks.command({ brakes: 1 }); } });
    brake.addEventListener('keyup', releaseBrake);
  }

  private text(id: string, value: string): void { const el = this.nodes.get(id); if (el && el.textContent !== value) el.textContent = value; }
  setNotice(message: string): void { this.text('notice', message); }
  handleAction(name: string): void {
    if (name === 'map') this.toggleMap();
    else if (name === 'panel') this.togglePanel();
    else if (name === 'settings') this.showSettings();
  }
  applyPreferences(p: { quality: string; sensitivity: number; deadzone: number; panelRatio: number; renderMode?: string; environmentMode?: string; keys: Record<string,string> }): void {
    this.setSplit(p.panelRatio);
    const entries: [string,string | number][] = [['quality',p.quality],['sensitivity',p.sensitivity],['deadzone',p.deadzone],['split',p.panelRatio],['renderMode',p.renderMode ?? 'auto'],['environmentMode',p.environmentMode ?? 'auto']];
    for (const [name,value] of entries) {
      const input = this.root.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-setting="${name}"]`);
      if (input) input.value = String(value);
    }
    (this.nodes.get('split-range') as HTMLInputElement).value = String(p.panelRatio);
    this.root.querySelectorAll<HTMLInputElement>('[data-key]').forEach(input => { if (p.keys[input.dataset.key!]) input.value = p.keys[input.dataset.key!]; });
  }
  syncCommand(command: PilotCommand): void {
    this.root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-command]').forEach(input => {
      if (document.activeElement === input) return;
      const name = input.dataset.command as keyof PilotCommand;
      if (name === 'gearDown') (input as HTMLInputElement).checked = command.gearDown;
      else input.value = String(command[name]);
    });
    this.text('throttle-value', `${Math.round(command.throttle*100)}%`);
    this.targets = { ...command.targets };
    const hdg = this.nodes.get('target-heading') as HTMLInputElement, alt = this.nodes.get('target-altitude') as HTMLInputElement;
    if (document.activeElement !== hdg) hdg.value = String(heading(command.targets.headingRad));
    if (document.activeElement !== alt) alt.value = String(Math.round(command.targets.altitudeM*3.28084));
  }
  toggleMap(): void { this.radar = !this.radar; this.lastMap = 0; this.text('map-title', this.radar ? 'WX / SYNTHETIC' : 'NAVIGATION'); this.text('map-caption', this.radar ? 'RADAR METEOROLÓGICO SINTÉTICO • NÃO OPERACIONAL' : 'LOCAL TERRAIN • RWY 18 / 36'); }
  togglePanel(): void { this.panelVisible = !this.panelVisible; this.root.querySelector('.sim-shell')!.classList.toggle('panel-hidden', !this.panelVisible); }
  showSettings(): void { if (!this.dialog.open) this.dialog.showModal(); }
  setSplit(value: number): void { this.root.style.setProperty('--world-ratio', `${Math.max(45, Math.min(78, value))}%`); }

  update(state: FlightState, telemetry: Telemetry): void {
    if (state.tick !== this.lastTick) { this.tickTime = performance.now(); this.lastTick = state.tick; }
    const stale = !telemetry.paused && performance.now() - this.tickTime > 2000;
    const valid = state.validity === 'valid' && [state.pitchRad,state.rollRad,state.headingRad,state.iasMps,state.altitudeMslM,state.verticalSpeedMps].every(Number.isFinite);
    const warning = this.nodes.get('data-warning') as HTMLElement;
    warning.hidden = valid && !stale;
    warning.textContent = !valid ? 'DADOS INVÁLIDOS • INSTRUMENTOS INDISPONÍVEIS' : 'DADOS OBSOLETOS • SEM NOVO SNAPSHOT';
    (this.nodes.get('pfd-invalid') as HTMLElement).hidden = valid && !stale;
    (this.nodes.get('paused-overlay') as HTMLElement).hidden = !telemetry.paused;
    this.text('pause-button', telemetry.paused ? '▶ Retomar' : 'Ⅱ Pausar');
    this.text('audio-button', telemetry.audio ? '♪ Áudio ligado' : '♪ Áudio');
    const names: Record<string,string> = { chase: 'Traseira', orbit: 'Orbital', side: 'Lateral', top: 'Superior' };
    this.text('camera-name', `${telemetry.camera.toUpperCase()} CAMERA`);
    this.text('camera-label', names[telemetry.camera] ?? telemetry.camera);
    this.text('render-mode', telemetry.mode === '2d' ? '2D FALLBACK' : 'WEBGL 2');
    this.text('fps-value', `${fmt(telemetry.fps)} FPS`);
    this.text('tick-value', `TICK ${state.tick} / ${telemetry.drawCalls} DC`);
    this.text('flight-status', telemetry.paused ? 'PAUSADO' : state.onGround ? 'NO SOLO' : 'EM VOO');
    this.text('world-altitude', valid ? `${fmt(state.altitudeMslM * 3.28084)} FT` : '— FT');
    this.text('world-speed', valid ? `${fmt(state.groundSpeedMps * 1.943844)} KT` : '— KT');
    this.text('weather-value', `ISA • VENTO ${fmt(Math.hypot(...state.weather.windNedMps) * 1.943844)} KT`);
    if (telemetry.environment) this.text('environment-phase', `${telemetry.environment.phase} · ${telemetry.environment.clock}`);
    this.text('ap-status', `AP ${state.autopilot.mode === 'off' ? 'OFF' : state.autopilot.mode.toUpperCase()}`);
    if (valid) {
      this.nodes.get('attitude-rotate')!.setAttribute('transform', `rotate(${-deg(state.rollRad)})`);
      this.nodes.get('attitude-pitch')!.setAttribute('transform', `translate(0 ${deg(state.pitchRad) * 3})`);
      this.nodes.get('compass-rose')!.setAttribute('transform', `rotate(${-deg(state.headingRad)})`);
      const knots = state.iasMps * 1.943844, feet = state.altitudeMslM * 3.28084;
      this.text('pfd-ias', fmt(knots)); this.text('pfd-alt', fmt(feet)); this.text('pfd-heading', `${heading(state.headingRad).toString().padStart(3, '0')}°`);
      this.text('pfd-vsi', `${state.verticalSpeedMps > 0 ? '+' : ''}${fmt(state.verticalSpeedMps * 196.8504)} FPM`);
      this.text('pfd-agl', `AGL ${fmt(state.altitudeAglM * 3.28084)} FT`);
      this.text('pfd-tas', `TAS ${fmt(state.tasMps * 1.943844)} KT`); this.text('pfd-gs', `GS ${fmt(state.groundSpeedMps * 1.943844)} KT`);
      this.text('pfd-wind', `WIND N ${fmt(state.weather.windNedMps[0],1)} / E ${fmt(state.weather.windNedMps[1],1)} M/S`);
      const vsi = Math.max(-70, Math.min(70, state.verticalSpeedMps * 196.8504 / 30));
      this.nodes.get('vsi-bar')!.setAttribute('y', String(vsi > 0 ? 90 - vsi : 90)); this.nodes.get('vsi-bar')!.setAttribute('height', String(Math.abs(vsi)));
      this.drawTape('ias-ticks', knots, 10, 2.1, true); this.drawTape('alt-ticks', feet, 100, 0.21, false);
    }
    for (let i = 0; i < 2; i++) {
      const e = state.engines[i];
      this.text(`engine-power-${i}`, e ? `${fmt(e.power01 * 100)}%` : '—');
      this.text(`engine-rpm-${i}`, e ? fmt(e.rpm) : '—'); this.text(`engine-fuel-${i}`, e ? fmt(e.fuelKg,1) : '—');
      (this.nodes.get(`engine-meter-${i}`) as HTMLMeterElement).value = e ? e.power01 * 100 : 0;
    }
    this.text('gear-status', state.gear > 0.98 ? 'DOWN' : state.gear < 0.02 ? 'UP' : 'TRANSIT');
    this.text('flap-status', `${fmt(state.flaps01 * 30)}°`);
    const alerts = state.alerts.length ? state.alerts.join(' • ') : '● SYSTEMS NORMAL';
    this.text('annunciator', valid ? alerts : 'AIR DATA INVALID');
    this.nodes.get('annunciator')!.classList.toggle('warning', !valid || state.alerts.length > 0);
    this.text('map-position', `N ${fmt(state.positionNedM[0] / 1000,2)} / E ${fmt(state.positionNedM[1] / 1000,2)} KM`);
    const seconds = Math.floor(state.simTimeS); this.text('map-time', `${String(Math.floor(seconds/3600)).padStart(2,'0')}:${String(Math.floor(seconds/60)%60).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`);
    if (valid && performance.now() - this.lastMap > 180) { this.drawMap(state); this.lastMap = performance.now(); }
  }

  private drawTape(id: string, value: number, interval: number, scale: number, airspeed: boolean): void {
    // Reuse a fixed group of tick nodes; only positions/text change.
    const group = this.nodes.get(id)!;
    if (!group.childElementCount) {
      for (let i = 0; i < 11; i++) {
        const row = document.createElementNS('http://www.w3.org/2000/svg','g');
        const line = document.createElementNS('http://www.w3.org/2000/svg','path');
        line.setAttribute('d', airspeed ? 'M56 0h10' : 'M413 0h10'); line.setAttribute('stroke','#d2e1e8');
        const label = document.createElementNS('http://www.w3.org/2000/svg','text'); label.setAttribute('x', airspeed ? '51' : '427'); label.setAttribute('y','4');
        row.append(line,label); group.append(row);
      }
    }
    Array.from(group.children).forEach((row,i) => {
      const tick = (Math.floor(value / interval) + i - 5) * interval;
      row.setAttribute('transform',`translate(0 ${90 - (tick-value) * scale})`);
      row.lastElementChild!.textContent = tick >= 0 ? String(tick) : '';
    });
  }

  private drawMap(state: FlightState): void {
    const ctx = this.map.getContext('2d'); if (!ctx) return;
    const w = this.map.width, h = this.map.height, cx = w/2, cy = h/2, scale = 0.032;
    ctx.fillStyle = '#0b1920'; ctx.fillRect(0,0,w,h);
    if (this.radar) {
      ctx.strokeStyle = '#204634'; ctx.lineWidth = 1;
      for (let r = 50; r < 300; r += 50) { ctx.beginPath(); ctx.arc(cx,cy,r,0,2*Math.PI); ctx.stroke(); }
      // Entirely synthetic deterministic field, attached to local world coordinates.
      for (let x = 0; x < w; x += 9) for (let y = 0; y < h; y += 9) {
        const n = state.positionNedM[0] - (y-cy)/scale, e = state.positionNedM[1] + (x-cx)/scale;
        const cell = Math.sin(n/1800)*Math.sin(e/2100)+0.5*Math.sin((n+e)/850);
        if (cell > 0.55) { ctx.fillStyle = cell > 1.1 ? '#b49631' : cell > 0.85 ? '#369b4e' : '#195b3e'; ctx.fillRect(x,y,8,8); }
      }
    } else {
      for (let x = 0; x < w; x += 8) for (let y = 0; y < h; y += 8) {
        const n = state.positionNedM[0] - (y-cy)/scale, e = state.positionNedM[1] + (x-cx)/scale;
        const z = terrainHeight(n,e); const level = Math.min(1,z/700);
        ctx.fillStyle = e < COAST_EAST_M ? '#173b4c' : `rgb(${18+level*32},${35+level*34},${35+level*25})`; ctx.fillRect(x,y,8,8);
      }
      ctx.strokeStyle = '#244c56'; ctx.lineWidth = 4; ctx.beginPath();
      const riverX = cx + (-250-state.positionNedM[1])*scale; ctx.moveTo(riverX,0); ctx.lineTo(riverX,h); ctx.stroke();
      ctx.strokeStyle = '#81a2ad'; ctx.lineWidth = 3; ctx.beginPath();
      const rwx = cx-state.positionNedM[1]*scale; ctx.moveTo(rwx,cy- (1600-state.positionNedM[0])*scale); ctx.lineTo(rwx,cy-(-1600-state.positionNedM[0])*scale); ctx.stroke();
      ctx.fillStyle = '#adc4cf'; ctx.font = '11px monospace'; ctx.fillText('ASIM',rwx+8,cy+state.positionNedM[0]*scale);
    }
    ctx.strokeStyle = '#3b59664d'; ctx.lineWidth = 1;
    for (let x = cx % 64; x < w; x+=64) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,h); ctx.stroke(); }
    for (let y = cy % 64; y < h; y+=64) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(w,y); ctx.stroke(); }
    ctx.save(); ctx.translate(cx,cy); ctx.rotate(state.headingRad); ctx.fillStyle = '#69d8ec'; ctx.shadowColor='#69d8ec'; ctx.shadowBlur=8;
    ctx.beginPath(); ctx.moveTo(0,-13); ctx.lineTo(4,-2); ctx.lineTo(15,5); ctx.lineTo(15,8); ctx.lineTo(3,4); ctx.lineTo(3,11); ctx.lineTo(7,14); ctx.lineTo(0,12); ctx.lineTo(-7,14); ctx.lineTo(-3,11); ctx.lineTo(-3,4); ctx.lineTo(-15,8); ctx.lineTo(-15,5); ctx.lineTo(-4,-2); ctx.closePath(); ctx.fill(); ctx.restore();
  }
}
