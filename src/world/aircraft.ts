import * as T from 'three';
import type { FlightState } from '../core/contracts';

/** Original, generic twin turboprop. Dimensions are metres; nose points -Z. */
export class Aircraft {
  readonly group = new T.Group();
  private readonly props: T.Group[] = [];
  private readonly wheels = new T.Group();
  private readonly flaps: T.Group[] = [];
  private readonly elevators: T.Group[] = [];
  private readonly rudder = new T.Group();
  private readonly materials = {
    white: new T.MeshStandardMaterial({ color: 0xe5e8dd, roughness: 0.42, metalness: 0.18 }),
    dark: new T.MeshStandardMaterial({ color: 0x183139, roughness: 0.35, metalness: 0.3 }),
    glass: new T.MeshStandardMaterial({ color: 0x163e4b, roughness: 0.18, metalness: 0.6 }),
    orange: new T.MeshStandardMaterial({ color: 0xf2a148, roughness: 0.4 }),
    rubber: new T.MeshStandardMaterial({ color: 0x162023, roughness: 0.95 }),
  };

  constructor() {
    const m = this.materials;
    this.ellipsoid(this.group, m.white, [0, 0, 0], [0.9, 1, 6.8]);
    this.ellipsoid(this.group, m.dark, [0, -0.25, 0.3], [0.91, 0.77, 6.1]);
    this.ellipsoid(this.group, m.glass, [0, 0.68, -3.3], [0.83, 0.5, 1.65]);
    this.box(this.group, m.white, [0, 0.15, 0], [18, 0.22, 2.1]);
    this.box(this.group, m.orange, [-8.6, 0.2, 0], [0.7, 0.25, 2.15]);
    this.box(this.group, m.orange, [8.6, 0.2, 0], [0.7, 0.25, 2.15]);
    this.box(this.group, m.white, [0, 0.9, 5.3], [6.7, 0.15, 1.45]);
    this.box(this.group, m.dark, [0, 2, 5.15], [0.16, 3.3, 1.8]);
    this.box(this.group, m.orange, [0, 3.5, 5.15], [0.18, 0.45, 1.8]);
    for (const x of [-3.15, 3.15]) {
      this.ellipsoid(this.group, m.white, [x, -0.05, -0.85], [0.62, 0.7, 2.65]);
      this.ellipsoid(this.group, m.dark, [x, 0, -2.6], [0.61, 0.65, 0.35]);
      const prop = new T.Group(); prop.position.set(x, 0, -3.1);
      for (let i = 0; i < 4; i++) {
        const blade = this.box(prop, m.dark, [0, 0, 0], [0.13, 3.7, 0.08]);
        blade.rotation.z = i * Math.PI / 4;
      }
      this.ellipsoid(prop, m.white, [0, 0, -0.08], [0.22, 0.22, 0.42]);
      this.group.add(prop); this.props.push(prop);
      const flap = new T.Group(); flap.position.set(x * 1.75, 0.12, 0.9);
      this.box(flap, m.white, [0, 0, 0.22], [4, 0.12, 0.55]);
      this.flaps.push(flap); this.group.add(flap);
      const elevator = new T.Group(); elevator.position.set(x * 0.58, 0.92, 5.9);
      this.box(elevator, m.white, [0, 0, 0.22], [2.8, 0.12, 0.5]);
      this.elevators.push(elevator); this.group.add(elevator);
    }
    this.rudder.position.set(0, 2.1, 5.9);
    this.box(this.rudder, m.dark, [0, 0, 0.18], [0.15, 2.5, 0.45]);
    this.group.add(this.rudder);
    for (const [x, z] of [[-2.8, 0.4], [2.8, 0.4], [0, -4.1]]) {
      this.box(this.wheels, m.white, [x!, -1.1, z!], [0.12, 1.5, 0.12]);
      const wheel = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 0.22, 12), m.rubber);
      wheel.rotation.z = Math.PI / 2; wheel.position.set(x!, -1.8, z!); this.wheels.add(wheel);
    }
    this.group.add(this.wheels);
    // Cabin windows, navigation lights: original procedural resources, no textures.
    for (const side of [-1, 1]) for (let i = 0; i < 5; i++)
      this.ellipsoid(this.group, m.glass, [side * 0.86, 0.35, -1.7 + i * 0.95], [0.07, 0.24, 0.28]);
    for (const [x, color] of [[-9, 0xff4433], [9, 0x44ffaa]]) {
      const light = new T.Mesh(new T.SphereGeometry(0.09, 8, 6), new T.MeshBasicMaterial({ color }));
      light.position.set(x!, 0.25, 0); this.group.add(light);
    }
    this.group.traverse(o => { if (o instanceof T.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
  }
  private box(parent: T.Group, material: T.Material, position: number[], size: number[]) {
    const mesh = new T.Mesh(new T.BoxGeometry(size[0], size[1], size[2]), material);
    mesh.position.set(position[0]!, position[1]!, position[2]!); parent.add(mesh); return mesh;
  }
  private ellipsoid(parent: T.Group, material: T.Material, position: number[], size: number[]) {
    const mesh = new T.Mesh(new T.SphereGeometry(1, 16, 10), material);
    mesh.position.set(position[0]!, position[1]!, position[2]!); mesh.scale.set(size[0]!, size[1]!, size[2]!); parent.add(mesh);
  }
  update(state: FlightState, elapsed: number) {
    this.props.forEach((p, i) => { p.rotation.z = (elapsed * (state.engines[i]?.rpm ?? 0) * Math.PI / 30) % (2 * Math.PI); });
    this.wheels.scale.y = Math.max(0.001, state.gear);
    this.wheels.visible = state.gear > 0.01;
    this.flaps.forEach(f => { f.rotation.x = state.flaps01 * 0.65; });
    this.elevators.forEach(f => { f.rotation.x = T.MathUtils.clamp(state.bodyRatesRadps[1] * 0.35, -0.3, 0.3); });
    this.rudder.rotation.y = T.MathUtils.clamp(state.bodyRatesRadps[2] * 0.4, -0.3, 0.3);
  }
}
