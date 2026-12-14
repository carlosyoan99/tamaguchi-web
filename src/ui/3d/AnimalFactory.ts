import * as THREE from 'three';
import { SPECIES } from '../../sim/catalog';
import type { Animal, SpeciesId } from '../../sim/types';
import {
  createProceduralAnimal,
  createProceduralAssets,
  updateProceduralAnimation,
  type ProceduralAnimal,
  type ProceduralAssets,
} from './AnimalFallback';
import { AnimalAnimator, animationForAction, clipNameFor, type AnimalAnim } from './AnimalAnimator';
import { animalLodFlags, type AnimalLodLevel } from './AnimalLOD';
import {
  applyAnimalAppearance,
  applyModelAppearance,
  disposeMaterials,
  type AnimalMaterialSet,
} from './AnimalMaterials';
import type { AnimalModelInstance } from './AnimalModelLoader';

/** Vista de un animal: modelo activo, respaldo, materiales y animación. */
export interface AnimalView {
  group: THREE.Group;
  animalId: string;
  species: SpeciesId;
  procedural: ProceduralAnimal;
  materials: AnimalMaterialSet;
  model: {
    object: THREE.Object3D;
    animator: AnimalAnimator;
    tinted: THREE.MeshStandardMaterial[];
  } | null;
  lod: AnimalLodLevel;
  anim: AnimalAnim;
  seed: number;
  /** Acumulador para actualizar animaciones de LOD 1 a mitad de frecuencia. */
  animAccumulator: number;
  /** Clave del último aspecto aplicado para no repetir trabajo por fotograma. */
  appearanceKey: string;
  /** Variante de modelo ya intentada (etapa/sexo) para no recargar cada fotograma. */
  modelKey: string | null;
  /** Variante que se está cargando ahora mismo, si hay una en curso. */
  modelPending: string | null;
  /** Permiso global de sombras para animales, según el presupuesto. */
  shadowsAllowed: boolean;
}

export function createAnimalAssets(): ProceduralAssets {
  return createProceduralAssets();
}

function stageScaleOf(animal: Animal): number {
  const base = animal.stage === 'cria' ? 0.58 : animal.stage === 'juvenil' ? 0.78 : animal.stage === 'anciano' ? 0.92 : 1;
  // Variación fenotípica individual basada en genes (Fase 6).
  const phenotype = 0.9 + (animal.genes.fuerza + animal.genes.velocidad) / 500;
  return base * phenotype;
}

function seedOf(animal: Animal): number {
  let h = 2166136261;
  for (let i = 0; i < animal.id.length; i++) {
    h ^= animal.id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) / 4294967296) * Math.PI * 2;
}

/** Etapa visual del modelo: la enfermedad tiene prioridad sobre la edad. */
export function modelVariantOf(animal: Animal): 'cria' | 'joven' | 'adulto' | 'viejo' | 'enfermo' {
  const sick = animal.salud.infeccion > 35 || animal.salud.vida < 25;
  if (sick) return 'enfermo';
  if (animal.stage === 'cria') return 'cria';
  if (animal.stage === 'juvenil') return 'joven';
  if (animal.stage === 'anciano' || animal.stage === 'muerto') return 'viejo';
  return 'adulto';
}

/** Clave estable de la variante deseada (para detectar cambios de etapa/sexo). */
export function modelKeyFor(animal: Animal): string {
  return `${modelVariantOf(animal)}-${animal.sexo}`;
}

/** Rutas de modelo a probar, de la variante más específica a la base. */
export function modelUrlsFor(animal: Animal): string[] {
  const base = SPECIES[animal.especie].visual.model;
  if (!base) return [];
  const variant = base.replace(/\.glb$/i, `-${modelKeyFor(animal)}.glb`);
  return variant === base ? [base] : [variant, base];
}

export function createAnimalView(animal: Animal, assets: ProceduralAssets): AnimalView {
  const group = new THREE.Group();
  const procedural = createProceduralAnimal(animal, assets);
  group.add(procedural.group);
  // El anillo de selección vive fuera del modelo para sobrevivir al cambio GLB.
  procedural.group.remove(procedural.parts.ring);
  group.add(procedural.parts.ring);
  group.name = `animal-${animal.id}`;
  group.userData.animalId = animal.id;
  group.userData.species = animal.especie;
  group.userData.proceduralGroup = procedural.group;
  const variantSeed = Array.from(animal.id).reduce((a,c)=>((a*33)^c.charCodeAt(0))>>>0, 5381);
  const variantScale = animal.fenotipo?.escala ?? (0.9 + ((variantSeed % 21) / 100));
  group.scale.setScalar(stageScaleOf(animal) * variantScale);
  group.userData.baseScale = group.scale.x;
  group.userData.variant = animal.fenotipo?.patron ?? (variantSeed % 5);
  const view: AnimalView = {
    group,
    animalId: animal.id,
    species: animal.especie,
    procedural,
    materials: procedural.materials,
    model: null,
    lod: 0,
    anim: 'idle',
    seed: seedOf(animal),
    animAccumulator: 0,
    appearanceKey: '',
    modelKey: null,
    modelPending: null,
    shadowsAllowed: true,
  };
  applyAnimalAppearance(view.materials, animal);
  return view;
}

/** Retira y libera el modelo GLB activo, si lo hay. */
function detachModel(view: AnimalView): void {
  if (!view.model) return;
  view.group.remove(view.model.object);
  view.model.animator.dispose();
  for (const material of view.model.tinted) material.dispose();
  view.model = null;
}

/** Sustituye el modelo procedural (o el GLB anterior) por una nueva variante. */
export function attachAnimalModel(view: AnimalView, animal: Animal, instance: AnimalModelInstance): void {
  const visual = SPECIES[animal.especie].visual;
  detachModel(view);
  instance.object.position.y = -0.3;
  // La escala de especie se aplica aquí una sola vez; la etapa la aplica el grupo.
  instance.object.scale.setScalar(visual.scale);
  instance.object.userData.animalId = animal.id;
  view.procedural.group.visible = false;
  view.group.add(instance.object);
  applyModelAppearance(instance.tinted, animal);
  view.model = {
    object: instance.object,
    animator: new AnimalAnimator(instance.object, instance.animations),
    tinted: instance.tinted,
  };
  view.anim = 'idle';
  view.appearanceKey = '';
  view.model.animator.play(clipNameFor(visual.animations, 'idle'));
  applyAnimalLod(view, view.lod, true);
}

/** Prepara la vista para la secuencia de muerte: tono apagado y clip de caída. */
export function startAnimalDeath(view: AnimalView, animal: Animal): boolean {
  const dead = { ...animal, viva: false };
  view.procedural.parts.ring.visible = false;
  if (view.model) {
    applyModelAppearance(view.model.tinted, dead);
    const clip = SPECIES[animal.especie].visual.animations.death ?? 'death';
    return view.model.animator.playOnce(clip);
  }
  applyAnimalAppearance(view.materials, dead);
  return false;
}

/** Aplica el avance de la caída/desvanecimiento a una vista que está muriendo. */
export function updateAnimalDeath(
  view: AnimalView,
  elapsedMs: number,
  fallMs: number,
  fadeMs: number,
  clipHandlesFall: boolean,
  side: number,
  groundY: number,
): number {
  const group = view.group;
  const fade = Math.min(1, Math.max(0, (elapsedMs - fallMs) / Math.max(1, fadeMs)));
  if (!clipHandlesFall) {
    const fall = Math.min(1, elapsedMs / Math.max(1, fallMs));
    const target = view.model ? group : view.procedural.group;
    target.rotation.z = side * fall * Math.PI * 0.42;
  }
  const base = (group.userData.baseScale as number | undefined) ?? group.scale.x;
  group.scale.setScalar(base * (1 - 0.4 * fade));
  group.position.y = groundY + 0.32 - 0.3 * fade;
  return fade;
}

/** Aplica el nivel de detalle. Solo cambia el estado visual, no la simulación. */
export function applyAnimalLod(
  view: AnimalView,
  level: AnimalLodLevel,
  force = false,
  allowShadows = true,
): boolean {
  if (view.lod === level && view.shadowsAllowed === allowShadows && !force) return false;
  view.lod = level;
  view.shadowsAllowed = allowShadows;
  const flags = animalLodFlags(level);
  const shadow = flags.shadow && allowShadows;
  view.group.visible = flags.visible;
  for (const leg of view.procedural.parts.legs) leg.visible = flags.legs;
  for (const ear of view.procedural.parts.ears) ear.visible = flags.ears;
  view.procedural.parts.shadow.visible = shadow;
  view.procedural.parts.body.castShadow = shadow;
  view.procedural.parts.head.castShadow = shadow;
  if (view.model) {
    view.model.object.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh) mesh.castShadow = shadow;
    });
  }
  return true;
}

function appearanceKeyOf(animal: Animal): string {
  return `${animal.viva ? 1 : 0}:${animal.salud.vida < 40 ? 1 : 0}:${animal.salud.embarazoDias > 0 ? 1 : 0}`;
}

/** Actualiza la apariencia y la animación del animal en un fotograma. */
export function updateAnimalView(view: AnimalView, animal: Animal, moving: boolean, time: number, dt: number): void {
  const key = appearanceKeyOf(animal);
  if (key !== view.appearanceKey) {
    view.appearanceKey = key;
    applyAnimalAppearance(view.materials, animal);
    if (view.model) applyModelAppearance(view.model.tinted, animal);
  }
  const nextAnim = animationForAction(animal.accion, moving);
  view.anim = nextAnim;
  if (view.model) {
    view.model.animator.play(clipNameFor(SPECIES[animal.especie].visual.animations, nextAnim));
    if (view.lod === 1) {
      view.animAccumulator += dt;
      if (view.animAccumulator >= 1 / 30) {
        view.model.animator.update(view.animAccumulator);
        view.animAccumulator = 0;
      }
    } else if (view.lod === 0) {
      view.model.animator.update(dt);
    }
  } else {
    updateProceduralAnimation(view.procedural.parts, nextAnim, moving, time, view.seed);
  }
}

export function disposeAnimalView(view: AnimalView): void {
  detachModel(view);
  disposeMaterials(view.materials);
}
