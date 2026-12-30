import RAPIER, { type Collider, type RigidBody, type World } from '@dimforge/rapier3d-compat';
import type { Object3D, Vector3 } from 'three';
import { GRAVITY } from '../game/trajectories';
import { FLOOR_Y } from './Stage';

// Rapier packs "what am I" (upper 16 bits) and "what do I hit" (lower 16 bits).
const FLOOR = 0b001;
const PIECE = 0b010;
const FLYER = 0b100;
const groups = (member: number, hits: number) => (member << 16) | hits;

export interface BodyOptions {
  position: Vector3;
  velocity?: Vector3;
  spin?: Vector3;
}

/** Thin wrapper around Rapier with the few body types the game needs. */
export class Physics {
  private constructor(private readonly world: World) {
    const floor = RAPIER.ColliderDesc.cuboid(13, 0.5, 17)
      .setTranslation(0, FLOOR_Y - 0.5, -8)
      .setCollisionGroups(groups(FLOOR, PIECE | FLYER))
      .setFriction(0.8);
    world.createCollider(floor);
  }

  static async create(): Promise<Physics> {
    await RAPIER.init();
    return new Physics(new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 }));
  }

  /** Whole fruit, bombs and shuriken. They pass through everything until land() is called. */
  addFlyer(radius: number, options: BodyOptions, gravityScale = 1): RigidBody {
    const body = this.addBody(options, gravityScale);
    this.world.createCollider(
      RAPIER.ColliderDesc.ball(radius * 0.85).setRestitution(0.45).setCollisionGroups(groups(FLYER, 0)),
      body,
    );
    return body;
  }

  /** From now on the flyer bounces off the floor. */
  land(body: RigidBody): void {
    const collider: Collider = body.collider(0);
    collider.setCollisionGroups(groups(FLYER, FLOOR));
  }

  /** A slice of fruit, approximated by the convex hull of its vertices. */
  addPiece(points: Float32Array, options: BodyOptions): RigidBody {
    const body = this.addBody(options, 1);
    // Lets the cut face turn towards the player and then stay there.
    body.setAngularDamping(1.6);
    const shape = RAPIER.ColliderDesc.convexHull(points) ?? RAPIER.ColliderDesc.ball(0.2);
    this.world.createCollider(
      shape.setRestitution(0.25).setFriction(0.7).setCollisionGroups(groups(PIECE, FLOOR | PIECE)),
      body,
    );
    return body;
  }

  remove(body: RigidBody): void {
    this.world.removeRigidBody(body);
  }

  /** Slow motion is simply a smaller step; everything here flies or bounces, so that stays stable. */
  step(dt: number): void {
    if (dt <= 0) return;
    this.world.timestep = Math.min(dt, 1 / 30);
    this.world.step();
  }

  static sync(object: Object3D, body: RigidBody): void {
    const p = body.translation();
    const r = body.rotation();
    object.position.set(p.x, p.y, p.z);
    object.quaternion.set(r.x, r.y, r.z, r.w);
  }

  private addBody({ position, velocity, spin }: BodyOptions, gravityScale: number): RigidBody {
    const desc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(position.x, position.y, position.z)
      .setGravityScale(gravityScale)
      .setCcdEnabled(false);
    if (velocity) desc.setLinvel(velocity.x, velocity.y, velocity.z);
    if (spin) desc.setAngvel({ x: spin.x, y: spin.y, z: spin.z });
    return this.world.createRigidBody(desc);
  }
}
