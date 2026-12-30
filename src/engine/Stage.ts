import {
  ACESFilmicToneMapping, AdditiveBlending, BackSide, BoxGeometry, CanvasTexture, Color, CylinderGeometry,
  DirectionalLight, DoubleSide, DynamicDrawUsage, Fog, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, MeshStandardMaterial, Object3D, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight,
  RepeatWrapping, Scene, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, Sprite, SpriteMaterial, Vector2,
  Vector3, WebGLRenderer, WebGLRenderTarget, HalfFloatType, type Material,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { mulberry32 } from '../game/catalog';
import { canvasTexture } from './flesh';

export const FLOOR_Y = -1.7;
export const EYE = new Vector3(0, 1.6, 6.2);
const PETALS = 140;
const SUN = 3;
const LANTERN = 9;

/** Renderer, camera and the dojo at dusk. */
export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(55, 16 / 9, 0.1, 160);
  readonly renderer: WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;

  private readonly sun = new DirectionalLight(0xffe9d2, SUN);
  private readonly rim = new DirectionalLight(0x7c8cff, 1.1);
  private readonly sky = new HemisphereLight(0xa9b4ff, 0x54321f, 0.7);
  private readonly lanterns: PointLight[] = [];
  private readonly lanternMaterial = new MeshStandardMaterial({ color: 0xc97a45, emissive: 0xff7a2c, emissiveIntensity: 1 });
  private readonly skyMaterial = skyMaterial();
  private readonly backdrop: MeshBasicMaterial[] = [];
  private readonly moonMaterial: SpriteMaterial;
  private readonly petals: InstancedMesh;
  private readonly petalState: { p: Vector3; spin: Vector3; speed: number }[] = [];

  /** 1 = dusk, 0 = blackout; eased towards the target every frame. */
  private light = 1;
  lightTarget = 1;
  private shake = 0;
  private slowFrames = 0;
  private pixelRatio = Math.min(devicePixelRatio, 1.5);

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.8;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;

    const pmrem = new PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();
    this.scene.fog = new Fog(0x5a3a5e, 16, 70);

    this.moonMaterial = new SpriteMaterial({ map: glowTexture(), color: 0xfff0d2, fog: false, transparent: true, depthWrite: false });
    this.buildLights();
    this.buildBackdrop();
    this.buildDojo();
    this.buildTorii();
    this.buildBamboo();
    this.petals = this.buildPetals();

    this.composer = new EffectComposer(
      this.renderer,
      new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 2 }),
    );
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new Vector2(256, 256), 0.32, 0.45, 0.95);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  addShake(amount: number): void {
    this.shake = Math.min(0.5, this.shake + amount);
  }

  update(dt: number, head: { x: number; y: number }): void {
    // Moving the head moves the camera, which makes the screen feel like a window.
    this.camera.position.set(EYE.x + head.x * 0.55, EYE.y + head.y * 0.35, EYE.z);
    if (this.shake > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.shake *= Math.exp(-7 * dt);
    }
    this.camera.lookAt(head.x * 0.2, 1.6, 0);
    this.camera.updateMatrixWorld();

    this.light += (this.lightTarget - this.light) * (1 - Math.exp(-3.5 * dt));
    const l = this.light;
    this.sun.intensity = SUN * l;
    this.rim.intensity = 0.12 + 0.98 * l;
    this.sky.intensity = 0.7 * l;
    this.scene.environmentIntensity = 0.42 * l;
    this.skyMaterial.uniforms.light.value = 0.06 + 0.94 * l;
    this.moonMaterial.opacity = 0.25 + 0.75 * l;
    for (const m of this.backdrop) m.color.copy(m.userData.color as Color).multiplyScalar(0.06 + 0.94 * l);
    (this.scene.fog as Fog).color.setHex(0x5a3a5e).multiplyScalar(0.05 + 0.95 * l);
    for (const lamp of this.lanterns) lamp.intensity = LANTERN * l;
    this.lanternMaterial.emissiveIntensity = 0.1 + 0.9 * l;
    this.updatePetals(dt);
  }

  /** Compiles shaders ahead of time; otherwise the first cut of each fruit stutters. */
  async prewarm(materials: Material[]): Promise<void> {
    const geometry = new SphereGeometry(0.001, 3, 2);
    const samples = materials.map((material) => {
      const mesh = new Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.position.set(0, 1.6, 0);
      return mesh;
    });
    this.scene.add(...samples);
    await this.renderer.compileAsync(this.scene, this.camera);
    this.composer.render(); // also uploads the textures
    this.scene.remove(...samples);
    geometry.dispose();
  }

  render(frameSeconds: number): void {
    this.composer.render();
    this.adaptQuality(frameSeconds);
  }

  /** Projects a world position to CSS pixels, for HTML labels. */
  toScreen(p: Vector3): { x: number; y: number } {
    const v = p.clone().project(this.camera);
    return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
  }

  private resize(): void {
    this.camera.aspect = innerWidth / innerHeight;
    // Keep the playing field visible on narrow windows.
    this.camera.fov = this.camera.aspect < 1.5 ? Math.min(85, 55 * (1.5 / this.camera.aspect)) : 55;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.setSize(innerWidth, innerHeight);
    // Bloom is blurry anyway, so it runs at half the resolution.
    this.bloom.setSize((innerWidth * this.pixelRatio) / 2, (innerHeight * this.pixelRatio) / 2);
  }

  /** Trades resolution for frame rate; a laggy sword is worse than a soft image. */
  private adaptQuality(frameSeconds: number): void {
    this.slowFrames = frameSeconds > 1 / 45 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 0.5);
    if (this.slowFrames < 45) return;
    this.slowFrames = 0;
    if (this.pixelRatio > 1) this.pixelRatio = Math.max(1, this.pixelRatio * 0.8);
    else if (this.composer.renderTarget1.samples > 0) this.disableMultisampling();
    else if (this.pixelRatio > 0.75) this.pixelRatio = Math.max(0.75, this.pixelRatio * 0.85);
    else if (this.bloom.enabled) this.bloom.enabled = false;
    else return;
    this.resize();
  }

  private disableMultisampling(): void {
    for (const target of [this.composer.renderTarget1, this.composer.renderTarget2]) {
      target.samples = 0;
      target.dispose(); // three.js allocates it again with the new setting
    }
  }

  private buildLights(): void {
    this.sun.position.set(-5, 9, 7);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.03;
    Object.assign(this.sun.shadow.camera, { left: -8, right: 8, top: 7, bottom: -7, near: 1, far: 30 });
    this.rim.position.set(4, 5, -10);
    this.scene.add(this.sun, this.rim, this.sky);
  }

  private buildBackdrop(): void {
    const dome = new Mesh(new SphereGeometry(140, 32, 20), this.skyMaterial);
    this.scene.add(dome);
    const moon = new Sprite(this.moonMaterial);
    moon.position.set(0, 19, -110);
    moon.scale.setScalar(62);
    this.scene.add(moon);

    const rng = mulberry32(11);
    const layers: [number, number, number][] = [[-95, 15, 0x6a3f68], [-75, 10, 0x482d55], [-56, 6.5, 0x2d1f42]];
    for (const [z, height, color] of layers) {
      const material = new MeshBasicMaterial({ color, fog: false });
      material.userData.color = new Color(color);
      this.backdrop.push(material);
      const shape = new Shape();
      shape.moveTo(-130, -30);
      const a = rng() * 6;
      for (let x = -130; x <= 130; x += 3) {
        const ridge = 0.5 + 0.3 * Math.sin(x * 0.045 + a) + 0.2 * Math.sin(x * 0.12 + a * 2) + (rng() - 0.5) * 0.09;
        shape.lineTo(x, FLOOR_Y + ridge * height);
      }
      shape.lineTo(130, -30);
      const ridge = new Mesh(new ShapeGeometry(shape), material);
      ridge.position.z = z;
      this.scene.add(ridge);
    }
  }

  private buildDojo(): void {
    const wood = plankTexture();
    wood.repeat.set(3, 4);
    const floor = new Mesh(
      new PlaneGeometry(26, 34),
      new MeshStandardMaterial({ map: wood, roughness: 0.55, color: 0xc99a72, envMapIntensity: 0.6 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, FLOOR_Y, -8);
    floor.receiveShadow = true;
    this.scene.add(floor);

    const ground = new Mesh(new PlaneGeometry(300, 200), new MeshStandardMaterial({ color: 0x2c2236, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, FLOOR_Y - 0.6, -60);
    this.scene.add(ground);

    // Rows of paper lanterns lead the eye to the gate and give depth cues.
    const paper = new CylinderGeometry(0.34, 0.34, 0.85, 20, 1);
    const cap = new CylinderGeometry(0.24, 0.36, 0.1, 20);
    const post = new BoxGeometry(0.13, 3.2, 0.13);
    const dark = new MeshStandardMaterial({ color: 0x2a1712, roughness: 0.8 });
    for (const z of [-3.5, -9, -14.5]) {
      for (const side of [-1, 1]) {
        const lamp = new Group();
        const pole = new Mesh(post, dark);
        pole.position.y = 1.6;
        const arm = new Mesh(new BoxGeometry(0.8, 0.1, 0.1), dark);
        arm.position.set(-side * 0.3, 3.1, 0);
        const body = new Mesh(paper, this.lanternMaterial);
        body.position.set(-side * 0.6, 2.5, 0);
        const lid = new Mesh(cap, dark);
        lid.position.set(-side * 0.6, 2.97, 0);
        lamp.add(pole, arm, body, lid);
        lamp.position.set(side * 6.6, FLOOR_Y, z);
        lamp.traverse((o) => (o.castShadow = o !== body));
        this.scene.add(lamp);
      }
    }
    for (const side of [-1, 1]) {
      const light = new PointLight(0xff9a4d, LANTERN, 13, 1.8);
      light.position.set(side * 5.6, FLOOR_Y + 2.5, -3.2);
      this.lanterns.push(light);
      this.scene.add(light);
    }
  }

  private buildTorii(): void {
    const red = new MeshStandardMaterial({ color: 0xc3321f, roughness: 0.5 });
    const black = new MeshStandardMaterial({ color: 0x1d1416, roughness: 0.6 });
    const gate = new Group();
    const add = (geometry: BoxGeometry | CylinderGeometry, material: MeshStandardMaterial, x: number, y: number, tilt = 0) => {
      const mesh = new Mesh(geometry, material);
      mesh.position.set(x, y, 0);
      mesh.rotation.z = tilt;
      gate.add(mesh);
    };
    for (const side of [-1, 1]) {
      add(new CylinderGeometry(0.42, 0.5, 9, 20), red, side * 4.3, 4.5, side * 0.035);
      add(new CylinderGeometry(0.62, 0.66, 0.8, 20), black, side * 4.45, 0.4);
      // The top beam sweeps up towards both ends.
      add(new BoxGeometry(6.6, 0.62, 1), red, side * 3.05, 9.05, side * 0.05);
      add(new BoxGeometry(6.9, 0.32, 1.3), black, side * 3.15, 9.5, side * 0.05);
    }
    add(new BoxGeometry(10.4, 0.55, 0.6), red, 0, 7.4);
    add(new BoxGeometry(0.7, 1.3, 0.35), black, 0, 8.25);
    gate.position.set(0, FLOOR_Y, -20);
    this.scene.add(gate);
  }

  private buildBamboo(): void {
    const rng = mulberry32(23);
    const count = 90;
    const stems = new InstancedMesh(
      new CylinderGeometry(0.1, 0.13, 13, 6, 1, true),
      new MeshLambertMaterial({ color: 0x59783a }),
      count,
    );
    const perStem = 11;
    const leaves = new InstancedMesh(
      leafGeometry(),
      new MeshLambertMaterial({ color: 0x5c8a3e, side: DoubleSide }),
      count * perStem,
    );
    const o = new Object3D();
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (8.6 + rng() * 9);
      const z = 1 - rng() * 27;
      o.position.set(x, FLOOR_Y + 6, z);
      o.rotation.set((rng() - 0.5) * 0.12, 0, (rng() - 0.5) * 0.16);
      o.scale.setScalar(0.8 + rng() * 0.5);
      o.updateMatrix();
      stems.setMatrixAt(i, o.matrix);
      const stem = o.matrix.clone();
      for (let k = 0; k < perStem; k++) {
        o.position.set((rng() - 0.5) * 1.8, -2 + rng() * 8, (rng() - 0.5) * 1.8);
        o.rotation.set(rng() * 0.8 - 0.9, rng() * 6.3, rng() * 0.6);
        o.scale.setScalar(0.8 + rng());
        o.updateMatrix();
        leaves.setMatrixAt(i * perStem + k, new Matrix4().multiplyMatrices(stem, o.matrix));
      }
    }
    this.scene.add(stems, leaves);
  }

  private buildPetals(): InstancedMesh {
    const petals = new InstancedMesh(
      new PlaneGeometry(0.11, 0.075),
      new MeshLambertMaterial({ color: 0xffb8cc, side: DoubleSide }),
      PETALS,
    );
    petals.instanceMatrix.setUsage(DynamicDrawUsage);
    petals.frustumCulled = false;
    const rng = mulberry32(31);
    for (let i = 0; i < PETALS; i++) {
      this.petalState.push({
        p: new Vector3((rng() - 0.5) * 20, FLOOR_Y + rng() * 9, 3 - rng() * 18),
        spin: new Vector3(rng() * 6, rng() * 6, rng() * 6),
        speed: 0.35 + rng() * 0.4,
      });
    }
    this.scene.add(petals);
    return petals;
  }

  private readonly dummy = new Object3D();

  private updatePetals(dt: number): void {
    const o = this.dummy;
    this.petalState.forEach((s, i) => {
      s.p.y -= s.speed * dt;
      s.p.x += (0.5 + Math.sin(s.p.y * 1.7 + i) * 0.5) * dt;
      s.spin.x += dt * 1.4 * s.speed;
      s.spin.z += dt * 0.9;
      if (s.p.y < FLOOR_Y) s.p.y = FLOOR_Y + 9;
      if (s.p.x > 10) s.p.x = -10;
      o.position.copy(s.p);
      o.rotation.set(s.spin.x, s.spin.y, s.spin.z);
      o.updateMatrix();
      this.petals.setMatrixAt(i, o.matrix);
    });
    this.petals.instanceMatrix.needsUpdate = true;
  }
}

function skyMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { light: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDirection;
      uniform float light;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        float h = clamp(normalize(vDirection).y, 0.0, 1.0);
        vec3 horizon = vec3(0.78, 0.24, 0.1);
        vec3 middle = vec3(0.2, 0.06, 0.17);
        vec3 zenith = vec3(0.016, 0.014, 0.065);
        vec3 color = mix(horizon, middle, smoothstep(0.0, 0.2, h));
        color = mix(color, zenith, smoothstep(0.14, 0.62, h));
        vec2 cell = floor(vDirection.xy * 260.0);
        float star = step(0.9975, hash(cell)) * smoothstep(0.2, 0.5, h);
        gl_FragColor = vec4(color * light + star * 0.9, 1.0);
      }`,
  });
}

function glowTexture(): CanvasTexture {
  return canvasTexture(512, 512, (g) => {
    const halo = g.createRadialGradient(256, 256, 60, 256, 256, 256);
    halo.addColorStop(0, 'rgba(255,214,160,.75)');
    halo.addColorStop(0.35, 'rgba(255,170,110,.22)');
    halo.addColorStop(1, 'rgba(255,140,90,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#fff6e2';
    g.beginPath();
    g.arc(256, 256, 88, 0, 7);
    g.fill();
    const rng = mulberry32(2);
    g.save();
    g.clip();
    for (let i = 0; i < 16; i++) {
      g.fillStyle = `rgba(214,170,130,${0.08 + rng() * 0.14})`;
      g.beginPath();
      g.arc(168 + rng() * 176, 168 + rng() * 176, 8 + rng() * 26, 0, 7);
      g.fill();
    }
    g.restore();
  });
}

function plankTexture(): CanvasTexture {
  const texture = canvasTexture(1024, 1024, (g) => {
    const rng = mulberry32(77);
    const planks = 8;
    const w = 1024 / planks;
    for (let i = 0; i < planks; i++) {
      const tone = 96 + rng() * 34;
      g.fillStyle = `rgb(${tone + 34},${tone * 0.82 + 8},${tone * 0.55})`;
      g.fillRect(i * w, 0, w, 1024);
      for (let k = 0; k < 46; k++) {
        const x = i * w + rng() * w;
        g.strokeStyle = `rgba(${rng() < 0.7 ? '50,24,12' : '230,180,130'},${0.05 + rng() * 0.14})`;
        g.lineWidth = 0.8 + rng() * 2.4;
        g.beginPath();
        g.moveTo(x, 0);
        g.bezierCurveTo(x + rng() * 14 - 7, 340, x + rng() * 14 - 7, 680, x, 1024);
        g.stroke();
      }
      g.fillStyle = 'rgba(18,8,4,.85)';
      g.fillRect(i * w, 0, 3, 1024);
      g.fillRect(i * w, rng() * 1000, w, 4);
    }
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

function leafGeometry(): ShapeGeometry {
  const leaf = new Shape();
  leaf.moveTo(0, 0);
  leaf.quadraticCurveTo(0.09, 0.3, 0, 0.95);
  leaf.quadraticCurveTo(-0.09, 0.3, 0, 0);
  return new ShapeGeometry(leaf, 2);
}

export const additive = { blending: AdditiveBlending, transparent: true, depthWrite: false } as const;
