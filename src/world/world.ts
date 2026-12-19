import * as T from 'three';
import { clamp, terrainHeight, type FlightState } from '../core/contracts';
import { Aircraft } from './aircraft';
import { SkyWater } from './sky-water';
import { CityScenery } from './city';
import { cityFootprintContains } from './city-layout';
import { environmentAt, type EnvironmentMode } from './environment';
import { FallbackScenery } from './fallback-scenery';

export type CameraMode = 'chase' | 'orbit' | 'side' | 'top';
export type Quality = 'low' | 'medium' | 'high';
const TILE = 2600;
const BASIS = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().set(
  0, 1, 0, 0, 0, 0, -1, 0, -1, 0, 0, 0, 0, 0, 0, 1));
const INVERSE_BASIS = BASIS.clone().invert();

export class WorldView {
  private readonly scene = new T.Scene();
  private readonly camera = new T.PerspectiveCamera(48, 1, 0.3, 36000);
  private renderer?: T.WebGLRenderer;
  private readonly canvas = document.createElement('canvas');
  private readonly fallback = document.createElement('canvas');
  private readonly diagnostic = document.createElement('div');
  private readonly aircraft = new Aircraft();
  private terrain = new T.Group();
  private readonly skyWater: SkyWater;
  private readonly city: CityScenery;
  private readonly fallbackScenery = new FallbackScenery();
  private readonly ambient = new T.HemisphereLight(0xffd1a2, 0x172437, 1.15);
  private readonly sunlight = new T.DirectionalLight(0xffb45c, 2.8);
  private readonly runwayLights = new T.PointsMaterial({ color: 0xffd398, size: 7, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
  private environmentMode: EnvironmentMode = 'auto';
  private environmentSample = environmentAt(0);
  private readonly observer: ResizeObserver;
  private cameraMode: CameraMode = 'chase';
  private quality: Quality = 'medium';
  private activeMode: '3d' | '2d' = '2d';
  private forced2d = false;
  private tileNorth = Infinity;
  private tileEast = Infinity;
  private width = 1;
  private height = 1;
  private cameraReady = false;
  private orbitAngle = 0;
  private orbitPitch = 0.22;
  private drag = false;
  private lastX = 0;
  private lastY = 0;
  private readonly aircraftPosition = new T.Vector3();
  private readonly quaternion = new T.Quaternion();
  private readonly previousQuaternion = new T.Quaternion();
  private readonly desiredCamera = new T.Vector3();
  private readonly lookTarget = new T.Vector3();
  private session = '';
  private readonly terrainMaterial = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  private readonly treeMaterial = new T.MeshStandardMaterial({ color: 0x264e3b, roughness: 1, flatShading: true });

  get mode(): '3d' | '2d' { return this.activeMode; }
  get drawCalls(): number { return this.activeMode === '3d' ? this.renderer?.info.render.calls ?? 0 : 0; }
  get environment() { const e = this.environmentSample; return { mode: this.environmentMode, progress: e.progress, cityLights: e.cityLights, phase: e.label, clock: e.clock }; }

  constructor(private readonly host: HTMLElement) {
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    for (const canvas of [this.canvas, this.fallback]) {
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
      canvas.setAttribute('aria-label', 'Ambiente de voo AeroSim'); host.append(canvas);
    }
    this.diagnostic.style.cssText = 'position:absolute;left:16px;bottom:60px;padding:8px 12px;background:#121e26e8;color:#ffc778;font:12px monospace;border:1px solid #9a7439;pointer-events:none;max-width:75%';
    host.append(this.diagnostic);
    this.scene.fog = new T.FogExp2(0x8c6142, 0.000065);
    this.scene.add(this.ambient, this.sunlight, this.aircraft.group, this.terrain);
    this.skyWater = new SkyWater(this.scene);
    this.city = new CityScenery(this.scene);
    this.buildAirport();
    this.canvas.addEventListener('webglcontextlost', this.onContextLost);
    this.canvas.addEventListener('webglcontextrestored', this.onContextRestored);
    this.host.addEventListener('pointerdown', this.onPointerDown);
    this.host.addEventListener('pointermove', this.onPointerMove);
    this.host.addEventListener('pointerup', this.onPointerUp);
    this.host.addEventListener('pointercancel', this.onPointerUp);
    try {
      const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: false });
      if (!gl) throw new Error('WebGL2 indisponível');
      this.renderer = new T.WebGLRenderer({ canvas: this.canvas, context: gl, antialias: true });
      this.renderer.outputColorSpace = T.SRGBColorSpace;
      this.renderer.toneMapping = T.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.05;
      this.activate3d();
    } catch (error) {
      this.activate2d(`Modo alternativo 2D · ${error instanceof Error ? error.message : 'WebGL2 indisponível'}`);
    }
    this.observer = new ResizeObserver(this.resize); this.observer.observe(host); this.resize();
  }

  private activate3d() {
    this.activeMode = '3d'; this.canvas.style.display = 'block'; this.fallback.style.display = 'none'; this.diagnostic.hidden = true;
  }
  private activate2d(message: string) {
    this.activeMode = '2d'; this.canvas.style.display = 'none'; this.fallback.style.display = 'block';
    this.diagnostic.hidden = false; this.diagnostic.textContent = message;
  }
  private readonly onContextLost = (event: Event) => { event.preventDefault(); this.activate2d('Modo alternativo 2D · contexto WebGL perdido; aguardando recuperação'); };
  private readonly onContextRestored = () => { if (this.renderer && !this.forced2d) { this.activate3d(); this.resize(); this.cameraReady = false; } };
  private readonly onPointerDown = (e: PointerEvent) => {
    if (this.cameraMode !== 'orbit') return;
    this.drag = true; this.lastX = e.clientX; this.lastY = e.clientY; this.host.setPointerCapture(e.pointerId);
  };
  private readonly onPointerMove = (e: PointerEvent) => {
    if (!this.drag) return;
    this.orbitAngle -= (e.clientX - this.lastX) * 0.007;
    this.orbitPitch = clamp(this.orbitPitch + (e.clientY - this.lastY) * 0.005, -0.15, 1.35);
    this.lastX = e.clientX; this.lastY = e.clientY;
  };
  private readonly onPointerUp = () => { this.drag = false; };
  private readonly resize = () => {
    this.width = Math.max(1, this.host.clientWidth); this.height = Math.max(1, this.host.clientHeight);
    this.camera.aspect = this.width / this.height; this.camera.updateProjectionMatrix();
    const ratio = Math.min(window.devicePixelRatio || 1, this.quality === 'high' ? 1.75 : this.quality === 'medium' ? 1.25 : 1);
    this.renderer?.setPixelRatio(ratio); this.renderer?.setSize(this.width, this.height, false);
    this.fallback.width = Math.round(this.width * ratio); this.fallback.height = Math.round(this.height * ratio);
  };
  setCamera(mode: CameraMode) { this.cameraMode = mode; this.cameraReady = false; }
  setEnvironment(mode: EnvironmentMode): void {
    if (['auto','sunset','twilight','night'].includes(mode)) this.environmentMode = mode;
  }
  setRenderMode(mode: 'auto' | '2d'): void {
    this.forced2d = mode === '2d';
    if (this.forced2d) this.activate2d('Modo alternativo 2D selecionado · física e instrumentos ativos');
    else if (this.renderer && !this.renderer.getContext().isContextLost()) { this.activate3d(); this.cameraReady = false; }
    else this.activate2d('Modo alternativo 2D · WebGL2 indisponível');
  }
  setQuality(profile: Quality) {
    if (profile === this.quality) return;
    this.quality = profile; this.tileEast = Infinity;
    this.skyWater.setQuality(profile); this.city.setQuality(profile); this.resize();
  }

  render(previous: FlightState, current: FlightState, alpha: number, realDt: number) {
    if (this.session !== current.sessionId) { this.session = current.sessionId; this.cameraReady = false; previous = current; }
    alpha = clamp(alpha, 0, 1);
    this.environmentSample = environmentAt(current.simTimeS, this.environmentMode);
    if (this.activeMode === '2d') { this.render2d(current); return; }
    const p = current.positionNedM, old = previous.positionNedM;
    const north = T.MathUtils.lerp(old[0], p[0], alpha), east = T.MathUtils.lerp(old[1], p[1], alpha), down = T.MathUtils.lerp(old[2], p[2], alpha);
    this.aircraftPosition.set(east, -down, -north);
    const q = current.attitudeWxyz, oq = previous.attitudeWxyz;
    this.quaternion.set(q[1], q[2], q[3], q[0]); this.previousQuaternion.set(oq[1], oq[2], oq[3], oq[0]);
    this.previousQuaternion.slerp(this.quaternion, alpha);
    this.quaternion.copy(BASIS).multiply(this.previousQuaternion).multiply(INVERSE_BASIS);
    this.aircraft.group.position.copy(this.aircraftPosition); this.aircraft.group.quaternion.copy(this.quaternion);
    this.aircraft.update(current, current.simTimeS);
    this.ensureTerrain(north, east);
    const heading = current.headingRad;
    if (this.cameraMode === 'top') this.desiredCamera.set(0, 165, 0.01);
    else if (this.cameraMode === 'side') this.desiredCamera.set(Math.cos(heading) * 48, 12, Math.sin(heading) * 48);
    else if (this.cameraMode === 'orbit') this.desiredCamera.set(Math.sin(this.orbitAngle) * 55 * Math.cos(this.orbitPitch), Math.sin(this.orbitPitch) * 55, Math.cos(this.orbitAngle) * 55 * Math.cos(this.orbitPitch));
    else this.desiredCamera.set(-Math.sin(heading) * 44, 12, Math.cos(heading) * 44);
    this.desiredCamera.add(this.aircraftPosition);
    const ground = terrainHeight(-this.desiredCamera.z, this.desiredCamera.x);
    this.desiredCamera.y = Math.max(this.desiredCamera.y, ground + 3);
    if (!this.cameraReady) { this.camera.position.copy(this.desiredCamera); this.cameraReady = true; }
    else this.camera.position.lerp(this.desiredCamera, 1 - Math.exp(-Math.min(realDt, 0.1) * 5));
    this.lookTarget.copy(this.aircraftPosition); this.lookTarget.y += 1.5;
    this.camera.lookAt(this.lookTarget);
    const env = this.environmentSample;
    this.ambient.intensity = env.ambientIntensity;
    this.ambient.color.setRGB(0.75 + env.night * 0.05, 0.70 + env.night * 0.10, 0.68 + env.night * 0.32);
    this.sunlight.color.setRGB(...env.sunColor); this.sunlight.intensity = env.sunIntensity;
    this.sunlight.position.set(-4200, Math.max(150, Math.sin(env.sunElevation) * 10000) + env.night * 6500, -5600);
    (this.scene.fog as T.FogExp2).color.setRGB(...env.fogColor);
    this.runwayLights.opacity = 0.15 + env.cityLights * 0.85;
    if (this.renderer) this.renderer.toneMappingExposure = env.exposure;
    this.skyWater.update(env, current.simTimeS, this.camera.position);
    this.city.update(env, north, east);
    this.renderer?.render(this.scene, this.camera);
  }

  private ensureTerrain(north: number, east: number) {
    const tn = Math.round(north / TILE), te = Math.round(east / TILE);
    if (tn === this.tileNorth && te === this.tileEast) return;
    this.tileNorth = tn; this.tileEast = te;
    this.terrain.traverse(o => { if (o instanceof T.Mesh) o.geometry.dispose(); });
    this.terrain.clear();
    for (let n = -2; n <= 2; n++) for (let e = -2; e <= 2; e++) {
      const segments = (Math.max(Math.abs(n), Math.abs(e)) < 2 ? 40 : 20) * (this.quality === 'high' ? 2 : this.quality === 'low' ? 0.5 : 1);
      const geometry = new T.PlaneGeometry(TILE, TILE, segments, segments); geometry.rotateX(-Math.PI / 2);
      const vertices = geometry.attributes.position!;
      const colors = new Float32Array(vertices.count * 3);
      const color = new T.Color();
      const cn = (tn + n) * TILE, ce = (te + e) * TILE;
      for (let i = 0; i < vertices.count; i++) {
        const x = vertices.getX(i) + ce, z = vertices.getZ(i) - cn;
        const y = terrainHeight(-z, x); vertices.setXYZ(i, x, y, z);
        const variation = Math.sin(x * 0.002 + z * 0.0017) * 0.035;
        color.setHSL(y > 490 ? 0.12 : 0.23, y > 490 ? 0.16 : 0.24, clamp(0.31 + variation + y * 0.00012, 0.25, 0.55));
        colors[i * 3] = color.r; colors[i * 3 + 1] = color.g; colors[i * 3 + 2] = color.b;
      }
      geometry.setAttribute('color', new T.BufferAttribute(colors, 3)); geometry.computeVertexNormals(); geometry.computeBoundingSphere();
      this.terrain.add(new T.Mesh(geometry, this.terrainMaterial));
    }
    this.populateTrees(tn * TILE, te * TILE);
  }

  private populateTrees(north: number, east: number) {
    const count = this.quality === 'low' ? 500 : this.quality === 'high' ? 2600 : 1400;
    const trees = new T.InstancedMesh(new T.ConeGeometry(1, 1, 5), this.treeMaterial, count);
    const dummy = new T.Object3D();
    let seed = (Math.imul(this.tileNorth, 73856093) ^ Math.imul(this.tileEast, 19349663) ^ 41837) >>> 0;
    const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < count; i++) {
      let x = east + (random() - 0.5) * TILE * 4.8;
      const n = north + (random() - 0.5) * TILE * 4.8;
      if (x < 80 || cityFootprintContains(n, x)) x = east + 5400 + random() * 1600;
      const h = 8 + random() * 17;
      dummy.position.set(x, terrainHeight(n, x) + h / 2, -n); dummy.scale.set(h * 0.3, h, h * 0.3); dummy.rotation.y = random() * Math.PI;
      dummy.updateMatrix(); trees.setMatrixAt(i, dummy.matrix);
    }
    trees.computeBoundingSphere(); this.terrain.add(trees);
  }

  private buildAirport() {
    const asphalt = new T.MeshStandardMaterial({ color: 0x394345, roughness: 0.94 });
    const paint = new T.MeshBasicMaterial({ color: 0xf3eed7 });
    const slab = (width: number, length: number, x: number, z: number, material: T.Material, y = 0.04) => {
      const mesh = new T.Mesh(new T.PlaneGeometry(width, length), material); mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, y, z); this.scene.add(mesh); return mesh;
    };
    slab(52, 3200, 0, 0, asphalt); slab(180, 320, 160, 350, asphalt); slab(100, 24, 75, 350, asphalt);
    slab(1, 3200, -24, 0, paint, 0.06); slab(1, 3200, 24, 0, paint, 0.06);
    // One instanced draw for centre-line and threshold markings.
    const marks: [number, number, number, number][] = [];
    for (let z = -1500; z <= 1500; z += 90) marks.push([0, z, 1.2, 35]);
    for (const z of [-1530, 1530]) for (let x = -19; x <= 19; x += 5.4) marks.push([x, z, 2.7, 40]);
    const markings = new T.InstancedMesh(new T.PlaneGeometry(1, 1), paint, marks.length);
    const dummy = new T.Object3D(); dummy.rotation.x = -Math.PI / 2;
    marks.forEach(([x, z, w, l], i) => { dummy.position.set(x, 0.07, z); dummy.scale.set(w, l, 1); dummy.updateMatrix(); markings.setMatrixAt(i, dummy.matrix); });
    this.scene.add(markings);
    for (let i = 0; i < 4; i++) {
      const hangar = new T.Mesh(new T.BoxGeometry(45, 15, 32), new T.MeshStandardMaterial({ color: i % 2 ? 0xc2bca3 : 0x8e9b96, roughness: 0.8 }));
      hangar.position.set(220, 7.5, 240 + i * 65); this.scene.add(hangar);
      const door = new T.Mesh(new T.BoxGeometry(1, 12, 23), new T.MeshStandardMaterial({ color: 0x425354 }));
      door.position.set(197, 6, 240 + i * 65); this.scene.add(door);
    }
    const tower = new T.Mesh(new T.BoxGeometry(10, 30, 10), new T.MeshStandardMaterial({ color: 0xd6d1b9 })); tower.position.set(125, 15, 520); this.scene.add(tower);
    const cab = new T.Mesh(new T.BoxGeometry(17, 7, 17), new T.MeshStandardMaterial({ color: 0x356170, metalness: 0.4, roughness: 0.3 })); cab.position.set(125, 33, 520); this.scene.add(cab);
    const lightPositions: number[] = [];
    for (let n = -1600; n <= 1600; n += 65) for (const e of [-27,27]) lightPositions.push(e, 0.8, -n);
    const lightGeometry = new T.BufferGeometry(); lightGeometry.setAttribute('position', new T.Float32BufferAttribute(lightPositions,3));
    this.scene.add(new T.Points(lightGeometry, this.runwayLights));
  }

  private render2d(s: FlightState) {
    const ctx = this.fallback.getContext('2d'); if (!ctx) return;
    this.fallbackScenery.render(ctx, this.fallback.width, this.fallback.height, s, this.environmentSample);
  }

  dispose() {
    this.skyWater.dispose(); this.city.dispose(); this.fallbackScenery.dispose();
    this.observer.disconnect();
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost); this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.host.removeEventListener('pointerdown', this.onPointerDown); this.host.removeEventListener('pointermove', this.onPointerMove);
    this.host.removeEventListener('pointerup', this.onPointerUp); this.host.removeEventListener('pointercancel', this.onPointerUp);
    const geometries = new Set<T.BufferGeometry>(), materials = new Set<T.Material>();
    this.scene.traverse(o => { if (o instanceof T.Mesh || o instanceof T.Points) { geometries.add(o.geometry); for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m); } });
    geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose());
    this.renderer?.dispose(); this.scene.clear(); this.canvas.remove(); this.fallback.remove(); this.diagnostic.remove();
  }
}
