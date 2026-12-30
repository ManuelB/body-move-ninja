import {
  Color, DynamicDrawUsage, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
  PlaneGeometry, RingGeometry, Scene, SphereGeometry, Vector3, type Material, type Texture,
} from 'three';
import { mulberry32 } from '../game/catalog';
import { canvasTexture } from './flesh';
import { additive, EYE, FLOOR_Y } from './Stage';

interface Particle {
  p: Vector3;
  v: Vector3;
  size: number;
  life: number;
  age: number;
}

/** Fixed-size pool of small spheres that fly, fall and shrink. */
class ParticlePool {
  private readonly mesh: InstancedMesh;
  private readonly particles: Particle[] = [];
  private cursor = 0;
  private readonly dummy = new Object3D();

  constructor(
    scene: Scene,
    material: Material,
    private readonly capacity: number,
    private readonly gravity: number,
  ) {
    this.mesh = new InstancedMesh(new SphereGeometry(1, 7, 5), material, capacity);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < capacity; i++) {
      this.particles.push({ p: new Vector3(), v: new Vector3(), size: 0, life: 1, age: 1 });
      this.mesh.setColorAt(i, new Color(1, 1, 1));
    }
    scene.add(this.mesh);
  }

  emit(p: Vector3, v: Vector3, size: number, life: number, color: Color): void {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.capacity;
    const particle = this.particles[i];
    particle.p.copy(p);
    particle.v.copy(v);
    Object.assign(particle, { size, life, age: 0 });
    this.mesh.setColorAt(i, color);
    this.mesh.instanceColor!.needsUpdate = true;
  }

  update(dt: number): void {
    const o = this.dummy;
    this.particles.forEach((q, i) => {
      if (q.age < q.life) {
        q.age += dt;
        q.v.y -= this.gravity * dt;
        q.p.addScaledVector(q.v, dt);
        if (q.p.y < FLOOR_Y + 0.02) {
          q.p.y = FLOOR_Y + 0.02;
          q.v.set(0, 0, 0);
        }
        o.position.copy(q.p);
        // Stretch along the flight path, so drops look like splashes.
        const speed = q.v.length();
        o.scale.setScalar(q.size * Math.max(0, 1 - (q.age / q.life) ** 2));
        o.scale.y *= 1 + Math.min(2.2, speed * 0.16);
        if (speed > 0.01) o.quaternion.setFromUnitVectors(UP, q.v.clone().divideScalar(speed));
      } else {
        o.scale.setScalar(0);
      }
      o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const UP = new Vector3(0, 1, 0);

interface Decal {
  mesh: Mesh<PlaneGeometry | RingGeometry, MeshBasicMaterial>;
  age: number;
  life: number;
  size: number;
  /** Rings expand, splats drip. */
  kind: 'splat' | 'ring' | 'flash';
}

export class Effects {
  private readonly juice: ParticlePool;
  private readonly sparks: ParticlePool;
  private readonly decals: Decal[] = [];
  private readonly splats: Texture[] = [];
  private readonly glow: Texture;

  constructor(private readonly scene: Scene) {
    this.juice = new ParticlePool(scene, new MeshStandardMaterial({ roughness: 0.15 }), 420, 9);
    this.sparks = new ParticlePool(scene, new MeshBasicMaterial({ ...additive }), 220, 5);
    for (let i = 0; i < 4; i++) this.splats.push(splatTexture(i));
    this.glow = canvasTexture(128, 128, (g) => {
      const fill = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      fill.addColorStop(0, 'rgba(255,255,255,1)');
      fill.addColorStop(0.3, 'rgba(255,255,255,.55)');
      fill.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = fill;
      g.fillRect(0, 0, 128, 128);
    });
  }

  splash(p: Vector3, swing: { x: number; y: number }, hex: number, amount = 1): void {
    const color = new Color(hex);
    const v = new Vector3();
    for (let i = 0; i < 26 * amount; i++) {
      const push = 1.5 + Math.random() * 5;
      v.set(
        swing.x * push + (Math.random() - 0.5) * 5,
        swing.y * push + (Math.random() - 0.2) * 4.5,
        (Math.random() - 0.35) * 4,
      );
      this.juice.emit(p, v, 0.025 + Math.random() * 0.055, 0.7 + Math.random() * 0.7, color);
    }
    const material = new MeshBasicMaterial({
      map: this.splats[Math.floor(Math.random() * this.splats.length)],
      color: color.clone().multiplyScalar(0.85),
      transparent: true,
      depthWrite: false,
    });
    const mesh = new Mesh(new PlaneGeometry(1, 1), material);
    mesh.position.set(p.x, p.y, p.z - 1.4);
    mesh.rotation.z = Math.atan2(swing.y, swing.x);
    this.addDecal({ mesh, age: 0, life: 2.2, size: 2.1 * Math.sqrt(amount), kind: 'splat' });
  }

  ring(p: Vector3, hex: number, size = 1.6): void {
    const mesh = new Mesh(new RingGeometry(0.86, 1, 48), new MeshBasicMaterial({ color: hex, ...additive }));
    mesh.position.copy(p);
    this.addDecal({ mesh, age: 0, life: 0.45, size, kind: 'ring' });
  }

  sparkle(p: Vector3, hex: number, count = 24, power = 6): void {
    const color = new Color(hex);
    for (let i = 0; i < count; i++) {
      const v = new Vector3().randomDirection().multiplyScalar(power * (0.3 + Math.random()));
      this.sparks.emit(p, v, 0.02 + Math.random() * 0.03, 0.3 + Math.random() * 0.5, color);
    }
  }

  explosion(p: Vector3): void {
    this.sparkle(p, 0xffa040, 90, 11);
    this.ring(p, 0xffd080, 4);
    const mesh = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: this.glow, color: 0xffb060, ...additive }));
    mesh.position.copy(p);
    this.addDecal({ mesh, age: 0, life: 0.5, size: 9, kind: 'flash' });
  }

  update(dt: number): void {
    this.juice.update(dt);
    this.sparks.update(dt);
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.age += dt;
      const t = d.age / d.life;
      if (t >= 1) {
        this.decals.splice(i, 1);
        this.scene.remove(d.mesh);
        d.mesh.geometry.dispose();
        d.mesh.material.dispose();
        continue;
      }
      if (d.kind === 'splat') {
        d.mesh.scale.setScalar(d.size * (1 - Math.exp(-d.age * 26)));
        d.mesh.position.y -= dt * 0.12;
        d.mesh.material.opacity = 0.8 * (1 - t * t);
      } else {
        const grow = d.kind === 'ring' ? 1 - (1 - t) ** 3 : 0.4 + t * 0.6;
        d.mesh.scale.setScalar(d.size * grow);
        d.mesh.material.opacity = (1 - t) ** 2;
        d.mesh.lookAt(EYE);
      }
    }
  }

  private addDecal(decal: Decal): void {
    decal.mesh.scale.setScalar(0.01);
    this.decals.push(decal);
    this.scene.add(decal.mesh);
  }
}

function splatTexture(seed: number): Texture {
  return canvasTexture(256, 256, (g) => {
    const rng = mulberry32(100 + seed);
    g.fillStyle = '#fff';
    g.beginPath();
    const lobes = 22;
    for (let i = 0; i <= lobes; i++) {
      const a = (i / lobes) * Math.PI * 2;
      const r = 34 + (i % 2 ? 22 + rng() * 26 : rng() * 10);
      const x = 128 + Math.cos(a) * r * 1.25;
      const y = 128 + Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y);
      else g.quadraticCurveTo(128 + Math.cos(a - 0.14) * 32, 128 + Math.sin(a - 0.14) * 32, x, y);
    }
    g.fill();
    for (let i = 0; i < 30; i++) {
      const a = rng() * Math.PI * 2;
      const r = 50 + rng() * 70;
      g.beginPath();
      g.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 2 + rng() * 8, 1.5 + rng() * 4, a, 0, 7);
      g.fill();
    }
  });
}
