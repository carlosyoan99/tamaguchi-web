import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, test } from 'vitest';
import { SPECIES } from '../../src/sim/catalog';
import { createWorld } from '../../src/sim/world';
import { AnimalAnimator, animationForAction, clipNameFor } from '../../src/ui/3d/AnimalAnimator';
import {
  createAnimalAssets,
  createAnimalView,
  modelKeyFor,
  modelUrlsFor,
  modelVariantOf,
  startAnimalDeath,
  updateAnimalDeath,
} from '../../src/ui/3d/AnimalFactory';
import { animalLodFlags, animalLodLevel } from '../../src/ui/3d/AnimalLOD';
import { createAnimalMaterials, applyAnimalAppearance } from '../../src/ui/3d/AnimalMaterials';

const ROOT = resolve(import.meta.dirname, '../..');
const ANIMALS_DIR = resolve(ROOT, 'public/assets/animals');

interface ManifestAnimal {
  file: string;
  scale: number;
  locomotion: string;
  animations: string[];
  bytes: number;
}

interface ManifestVariant {
  file: string;
  scale: number;
  locomotion: string;
  animations: string[];
  bytes: number;
}

interface Manifest {
  version: number;
  source: string;
  license: string;
  animations: string[];
  animals: Record<string, ManifestAnimal>;
  variants: Record<string, Record<string, Record<string, ManifestVariant>>>;
}

async function readManifest(): Promise<Manifest> {
  return JSON.parse(await readFile(resolve(ANIMALS_DIR, 'manifest.json'), 'utf8')) as Manifest;
}

async function parseGlb(file: string) {
  const data = await readFile(resolve(ANIMALS_DIR, file));
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  return new GLTFLoader().parseAsync(buffer as ArrayBuffer, '');
}

describe('catálogo visual', () => {
  test('las ocho especies tienen configuración visual', () => {
    for (const species of Object.values(SPECIES)) {
      expect(species.visual.fallback).toBe('procedural');
      expect(species.visual.scale).toBeGreaterThan(0);
      expect(['ground', 'fly', 'swim']).toContain(species.visual.locomotion);
      expect(species.visual.animations.idle).toBe('idle');
      expect(species.visual.animations.sleep).toBe('sleep');
    }
  });

  test('las ocho especies usan GLB y el búho vuela', () => {
    for (const species of Object.values(SPECIES)) {
      expect(species.visual.model).toBe(`/assets/animals/${species.id}.glb`);
    }
    expect(SPECIES.buho.visual.locomotion).toBe('fly');
    expect(SPECIES.lobo.visual.locomotion).toBe('ground');
  });
});

describe('manifiesto y archivos GLB', () => {
  test('el manifiesto declara las ocho especies y sus animaciones', async () => {
    const manifest = await readManifest();
    expect(manifest.version).toBe(1);
    expect(manifest.license).toContain('Propio');
    expect(Object.keys(manifest.animals).sort()).toEqual(
      ['buho', 'castor', 'ciervo', 'conejo', 'lobo', 'mapache', 'oso', 'zorro'],
    );
    for (const entry of Object.values(manifest.animals)) {
      expect(entry.animations).toEqual(['idle', 'walk', 'run', 'sleep', 'eat', 'drink', 'death']);
      expect(entry.bytes).toBeGreaterThan(1000);
    }
  });

  test('cada especie tiene variantes por etapa y sexo', async () => {
    const manifest = await readManifest();
    const stages = ['cria', 'joven', 'adulto', 'viejo', 'enfermo'];
    for (const id of Object.keys(manifest.animals)) {
      expect(Object.keys(manifest.variants[id]).sort()).toEqual([...stages].sort());
      for (const stage of stages) {
        expect(Object.keys(manifest.variants[id][stage]).sort()).toEqual(['f', 'm']);
        for (const sex of ['f', 'm']) {
          const variant = manifest.variants[id][stage][sex];
          expect(variant.file).toBe(`${id}-${stage}-${sex}.glb`);
          expect(variant.animations).toEqual(manifest.animations);
          expect(variant.bytes).toBeGreaterThan(1000);
        }
      }
    }
  });

  test('el GLB base se parsea y trae todas las animaciones', async () => {
    const manifest = await readManifest();
    for (const entry of Object.values(manifest.animals)) {
      const gltf = await parseGlb(entry.file);
      expect(gltf.scene).toBeInstanceOf(THREE.Group);
      expect(gltf.animations.map((clip) => clip.name).sort()).toEqual(
        ['death', 'drink', 'eat', 'idle', 'run', 'sleep', 'walk'],
      );
      for (const clip of gltf.animations) expect(clip.duration).toBeGreaterThan(0);
      let meshes = 0;
      gltf.scene.traverse((object) => {
        if ((object as THREE.Mesh).isMesh) meshes += 1;
      });
      expect(meshes).toBeGreaterThanOrEqual(5);
    }
  });

  test('las variantes de etapa y sexo también se parsean', async () => {
    const manifest = await readManifest();
    const expected = ['death', 'drink', 'eat', 'idle', 'run', 'sleep', 'walk'];
    for (const id of Object.keys(manifest.animals)) {
      for (const stage of ['cria', 'viejo', 'enfermo']) {
        for (const sex of ['f', 'm']) {
          const gltf = await parseGlb(manifest.variants[id][stage][sex].file);
          expect(gltf.scene).toBeInstanceOf(THREE.Group);
          expect(gltf.animations.map((clip) => clip.name).sort()).toEqual(expected);
        }
      }
    }
  });
});

describe('materiales independientes', () => {
  test('el tinte de un animal no altera a otro de la misma especie', () => {
    const world = createWorld(7, 1);
    const animal = world.animales[0];
    const other = { ...animal, id: `${animal.id}-b` };

    const materialsA = createAnimalMaterials(animal);
    const materialsB = createAnimalMaterials(other);

    const before = materialsB.body.color.getHex();
    applyAnimalAppearance(materialsA, { ...animal, salud: { ...animal.salud, vida: 10 } });
    expect(materialsB.body.color.getHex()).toBe(before);
    expect(materialsA.body.color.getHex()).not.toBe(before);

    materialsA.body.dispose();
    materialsB.body.dispose();
  });

  test('un animal muerto pierde opacidad solo en sus materiales', () => {
    const world = createWorld(11, 1);
    const animal = world.animales[0];
    const materials = createAnimalMaterials(animal);
    applyAnimalAppearance(materials, { ...animal, viva: false });
    expect(materials.body.transparent).toBe(true);
    expect(materials.body.opacity).toBeCloseTo(0.6);
    materials.body.dispose();
  });
});

describe('animación y LOD', () => {
  test('la acción simulada decide la animación', () => {
    expect(animationForAction('comer', false)).toBe('eat');
    expect(animationForAction('beber', false)).toBe('drink');
    expect(animationForAction('dormir', true)).toBe('sleep');
    expect(animationForAction('cazar', true)).toBe('run');
    expect(animationForAction('explorar', true)).toBe('walk');
    expect(animationForAction('explorar', false)).toBe('idle');
    expect(animationForAction(null, false)).toBe('idle');
  });

  test('sin animación exacta se usa una compatible', () => {
    const basic = { idle: 'idle', walk: 'walk', run: 'run', sleep: 'sleep' };
    expect(clipNameFor(basic, 'eat')).toBe('idle');
    expect(clipNameFor(basic, 'drink')).toBe('idle');
    expect(clipNameFor(basic, 'sleep')).toBe('sleep');
    expect(clipNameFor({ ...basic, eat: 'eat' }, 'eat')).toBe('eat');
    expect(clipNameFor({ ...basic, eat: 'eat' }, 'drink')).toBe('eat');
    expect(clipNameFor({ ...basic, eat: 'eat', drink: 'drink' }, 'drink')).toBe('drink');
  });

  test('la variante visual sigue etapa, salud y sexo', () => {
    const world = createWorld(9, 1);
    const adult = { ...world.animales[0], stage: 'adulto' as const, sexo: 'm' as const };
    expect(modelVariantOf(adult)).toBe('adulto');
    expect(modelKeyFor(adult)).toBe('adulto-m');
    expect(modelUrlsFor(adult)[0]).toContain('-adulto-m.glb');

    const baby = { ...adult, stage: 'cria' as const };
    expect(modelVariantOf(baby)).toBe('cria');
    expect(modelUrlsFor(baby)[0]).toContain('-cria-m.glb');

    const sick = { ...adult, salud: { ...adult.salud, vida: 10 } };
    expect(modelVariantOf(sick)).toBe('enfermo');
    expect(modelKeyFor(sick)).toBe('enfermo-m');
  });

  test('el LOD baja el detalle con la distancia y mantiene visible el lejano', () => {
    expect(animalLodLevel(5)).toBe(0);
    expect(animalLodLevel(30)).toBe(1);
    expect(animalLodLevel(55)).toBe(2);
    expect(animalLodLevel(90)).toBe(3);
    expect(animalLodLevel(90, true)).toBe(0);
    expect(animalLodFlags(1).shadow).toBe(false);
    expect(animalLodFlags(1).animated).toBe(true);
    expect(animalLodFlags(2).animated).toBe(false);
    expect(animalLodFlags(2).visible).toBe(true);
    expect(animalLodFlags(3).visible).toBe(false);
  });
});

describe('vista de animal', () => {
  test('crea el respaldo procedural con anillo de selección', () => {
    const world = createWorld(3, 1);
    const animal = world.animales[0];
    const view = createAnimalView(animal, createAnimalAssets());
    expect(view.group.userData.animalId).toBe(animal.id);
    expect(view.procedural.parts.ring.visible).toBe(false);
    expect(view.procedural.parts.legs).toHaveLength(2);
    expect(view.procedural.parts.ears).toHaveLength(2);
    expect(view.model).toBeNull();
  });

  test('una cría es más pequeña que un adulto', () => {
    const world = createWorld(5, 1);
    const adult = { ...world.animales[0], stage: 'adulto' as const };
    const baby = { ...adult, stage: 'cria' as const };
    const assets = createAnimalAssets();
    const adultView = createAnimalView(adult, assets);
    const babyView = createAnimalView(baby, assets);
    expect(babyView.group.scale.x).toBeLessThan(adultView.group.scale.x);
  });
});

describe('secuencia de muerte', () => {
  test('playOnce reproduce el clip una sola vez y devuelve si existe', () => {
    const root = new THREE.Group();
    root.name = 'root';
    const clip = new THREE.AnimationClip('death', 1, [
      new THREE.VectorKeyframeTrack('root.position', [0, 1], [0, 0, 0, 0.2, 0, 0]),
    ]);
    const animator = new AnimalAnimator(root, [clip]);
    expect(animator.has('death')).toBe(true);
    expect(animator.playOnce('death')).toBe(true);
    expect(animator.playOnce('missing')).toBe(false);
  });

  test('la vista se apaga y se hunde al terminar la muerte', () => {
    const world = createWorld(13, 1);
    const animal = world.animales[0];
    const view = createAnimalView(animal, createAnimalAssets());
    const baseScale = view.group.scale.x;
    expect(startAnimalDeath(view, animal)).toBe(false);
    const fade = updateAnimalDeath(view, 1200 + 600, 1200, 600, false, 1, 0);
    expect(fade).toBe(1);
    expect(view.group.scale.x).toBeLessThan(baseScale);
    expect(view.group.position.y).toBeLessThan(0.32);
    expect(view.procedural.group.rotation.z).not.toBe(0);
  });
});
