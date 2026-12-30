import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Group, Mesh, MeshStandardMaterial,
  PointLight, Quaternion, Scene, ShaderMaterial, Vector3, AdditiveBlending,
} from 'three';
import type { Blade } from '../game/bladeHit';
import { BLADE_LENGTH } from '../tracking/SwordFusion';

/** Distance from the guard to the tip in the katana model, in metres. */
const MODEL_BLADE = 0.69;
const TRAIL_SECONDS = 0.16;
const TRAIL_POINTS = 64;
const SUBSTEPS = 4;
/** The tip third, where a real katana cuts best. Hits here are critical. */
export const MONOUCHI = 0.64;

export class Sword {
  readonly blade: Blade = { base: new Vector3(), tip: new Vector3(0, 1, 0) };
  readonly previous: Blade = { base: new Vector3(), tip: new Vector3(0, 1, 0) };
  /** Tip speed in world units per second, smoothed. */
  speed = 0;

  private readonly group = new Group();
  private readonly light = new PointLight(0xcfe0ff, 0, 9, 1);
  private readonly trail: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly samples: { base: Vector3; tip: Vector3; age: number }[] = [];
  private readonly steel: MeshStandardMaterial[] = [];
  private readonly color = new Color('#cfe4ff');
  private scale = 1;
  private readonly lastHilt = new Vector3();
  private readonly lastRotation = new Quaternion();
  private started = false;

  constructor(scene: Scene, katana: Group) {
    katana.scale.setScalar(BLADE_LENGTH / MODEL_BLADE);
    katana.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      const material = mesh.material as MeshStandardMaterial;
      material.envMapIntensity = 2.2;
      this.steel.push(material);
    });
    this.group.add(katana);
    this.light.position.y = BLADE_LENGTH * 0.6;
    this.group.add(this.light);
    scene.add(this.group);
    this.trail = this.buildTrail();
    scene.add(this.trail);
  }

  set visible(on: boolean) {
    this.group.visible = on;
    this.trail.visible = on;
  }

  setStyle(color: string, targetScale: number, glow: number, dt: number): void {
    const k = 1 - Math.exp(-8 * dt);
    this.color.lerp(new Color(color), k);
    this.scale += (targetScale - this.scale) * k;
    this.group.scale.set(1 + (this.scale - 1) * 0.35, this.scale, 1 + (this.scale - 1) * 0.35);
    this.light.color.copy(this.color);
    this.light.intensity += (glow - this.light.intensity) * k;
    for (const m of this.steel) {
      m.emissive.copy(this.color);
      m.emissiveIntensity = 0.03 + (this.scale - 1) * 0.32;
    }
    this.trail.material.uniforms.color.value.copy(this.color);
  }

  update(hilt: Vector3, rotation: Quaternion, dt: number): void {
    if (!this.started) {
      this.lastHilt.copy(hilt);
      this.lastRotation.copy(rotation);
      this.started = true;
    }
    this.previous.base.copy(this.blade.base);
    this.previous.tip.copy(this.blade.tip);
    this.group.position.copy(hilt);
    this.group.quaternion.copy(rotation);
    const length = BLADE_LENGTH * this.scale;
    this.blade.base.copy(hilt);
    this.blade.tip.set(0, length, 0).applyQuaternion(rotation).add(hilt);

    const speed = dt > 0 ? this.blade.tip.distanceTo(this.previous.tip) / dt : 0;
    this.speed += (speed - this.speed) * (1 - Math.exp(-25 * dt));

    // Interpolate between frames, so that a fast slash leaves an arc and not a polygon.
    const q = new Quaternion();
    const h = new Vector3();
    for (const s of this.samples) s.age += dt;
    for (let i = 1; i <= SUBSTEPS; i++) {
      const t = i / SUBSTEPS;
      h.lerpVectors(this.lastHilt, hilt, t);
      q.slerpQuaternions(this.lastRotation, rotation, t);
      const axis = new Vector3(0, length, 0).applyQuaternion(q);
      this.samples.unshift({
        base: h.clone().addScaledVector(axis, 0.45),
        tip: h.clone().add(axis),
        age: (1 - t) * dt,
      });
    }
    while (this.samples.length > TRAIL_POINTS || (this.samples.at(-1)?.age ?? 0) > TRAIL_SECONDS) this.samples.pop();
    this.lastHilt.copy(hilt);
    this.lastRotation.copy(rotation);
    this.updateTrail();
  }

  private buildTrail(): Mesh<BufferGeometry, ShaderMaterial> {
    const geometry = new BufferGeometry();
    const position = new BufferAttribute(new Float32Array(TRAIL_POINTS * 6), 3).setUsage(DynamicDrawUsage);
    const data = new BufferAttribute(new Float32Array(TRAIL_POINTS * 4), 2).setUsage(DynamicDrawUsage);
    geometry.setAttribute('position', position);
    geometry.setAttribute('trail', data);
    const index: number[] = [];
    for (let i = 0; i < TRAIL_POINTS - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    geometry.setIndex(index);
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: { color: { value: this.color.clone() }, strength: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute vec2 trail;
        varying vec2 vTrail;
        void main() {
          vTrail = trail;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vTrail;
        uniform vec3 color;
        uniform float strength;
        void main() {
          // Interpolation can go slightly below 0, and pow() of that is NaN.
          float edge = pow(max(vTrail.y, 0.0), 2.5);
          float alpha = (1.0 - vTrail.x) * (0.1 + edge) * strength;
          gl_FragColor = vec4(mix(color, vec3(1.0), edge * 0.5) * alpha, alpha);
        }`,
    });
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    return mesh;
  }

  private updateTrail(): void {
    const { geometry, material } = this.trail;
    const position = geometry.getAttribute('position') as BufferAttribute;
    const data = geometry.getAttribute('trail') as BufferAttribute;
    this.samples.forEach((s, i) => {
      position.setXYZ(i * 2, s.base.x, s.base.y, s.base.z);
      position.setXYZ(i * 2 + 1, s.tip.x, s.tip.y, s.tip.z);
      const age = Math.min(1, s.age / TRAIL_SECONDS);
      data.setXY(i * 2, age, 0);
      data.setXY(i * 2 + 1, age, 1);
    });
    position.needsUpdate = true;
    data.needsUpdate = true;
    geometry.setDrawRange(0, Math.max(0, (this.samples.length - 1) * 6));
    material.uniforms.strength.value = Math.min(0.85, Math.max(0, (this.speed - 5) / 22));
  }
}
