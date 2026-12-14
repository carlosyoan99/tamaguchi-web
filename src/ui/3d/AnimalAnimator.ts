import * as THREE from 'three';
import type { SimActionId } from '../../sim/types';
import type { AnimalAnimationSet } from '../../sim/catalog';

/**
 * Animación visual derivada de la acción simulada. Si el modelo no tiene la
 * animación exacta se usa una compatible; nunca se inventa una acción.
 */
export type AnimalAnim = 'idle' | 'walk' | 'run' | 'sleep' | 'eat' | 'drink';

const SLEEP_ACTIONS: SimActionId[] = ['dormir', 'esconderse'];
const EAT_ACTIONS: SimActionId[] = ['comer'];
const DRINK_ACTIONS: SimActionId[] = ['beber'];
const RUN_ACTIONS: SimActionId[] = ['cazar', 'pelear', 'defender', 'robar'];
const IDLE_ACTIONS: SimActionId[] = ['descansar', 'curar'];

export function animationForAction(accion: SimActionId | null, moving: boolean): AnimalAnim {
  if (!accion) return moving ? 'walk' : 'idle';
  if (SLEEP_ACTIONS.includes(accion)) return 'sleep';
  if (DRINK_ACTIONS.includes(accion)) return 'drink';
  if (EAT_ACTIONS.includes(accion)) return 'eat';
  if (RUN_ACTIONS.includes(accion)) return 'run';
  if (IDLE_ACTIONS.includes(accion)) return 'idle';
  return moving ? 'walk' : 'idle';
}

/** Nombre de clip del modelo para una animación lógica. */
export function clipNameFor(animations: AnimalAnimationSet, anim: AnimalAnim): string {
  const preferred = animations[anim];
  if (preferred) return preferred;
  if (anim === 'drink') return animations.eat ?? animations.idle;
  if (anim === 'eat' || anim === 'sleep') return animations.idle;
  if (anim === 'run') return animations.walk;
  return animations.idle;
}

/** Animador basado en AnimationMixer con transiciones suaves. */
export class AnimalAnimator {
  readonly names: string[];
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private current: string | null = null;

  constructor(root: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.names = clips.map((clip) => clip.name);
    this.mixer = new THREE.AnimationMixer(root);
    for (const clip of clips) this.actions.set(clip.name, this.mixer.clipAction(clip));
  }

  play(name: string): void {
    const next = this.actions.get(name) ?? this.actions.get('idle');
    if (!next || this.current === next.getClip().name) return;
    const previous = this.current ? this.actions.get(this.current) : undefined;
    const lower = name.toLowerCase();
    const speed = lower.includes('run') ? 1.15 : lower.includes('walk') ? 1.0 : lower.includes('sleep') || lower.includes('idle') ? 0.85 : 1.0;
    next.reset();
    next.setLoop(THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = false;
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.setEffectiveTimeScale(speed);
    next.play();
    if (previous && previous !== next) {
      previous.crossFadeTo(next, 0.18, false);
    }
    this.current = next.getClip().name;
  }

  /** Reproduce un clip una sola vez (muerte, ataque) y lo deja congelado al final. */
  playOnce(name: string, fade = 0.14): boolean {
    const next = this.actions.get(name);
    if (!next) return false;
    const previous = this.current ? this.actions.get(this.current) : undefined;
    next.reset();
    next.setLoop(THREE.LoopOnce, 1);
    next.clampWhenFinished = true;
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.play();
    if (previous && previous !== next) previous.crossFadeTo(next, fade, false);
    this.current = next.getClip().name;
    return true;
  }

  has(name: string): boolean {
    return this.actions.has(name);
  }

  update(dt: number): void {
    this.mixer.update(dt);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
  }
}
