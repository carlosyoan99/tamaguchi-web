import * as THREE from 'three';
import type { Animal } from '../../sim/types';
import type { AnimalAnim } from './AnimalAnimator';
import { createAnimalMaterials, type AnimalMaterialSet } from './AnimalMaterials';

/**
 * Modelo procedural de respaldo. Se usa cuando una especie no tiene GLB o
 * cuando la carga del archivo falla. Comparte geometrías entre animales.
 */
export interface ProceduralAssets {
  body: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  ear: THREE.BufferGeometry;
  leg: THREE.BufferGeometry;
  ring: THREE.BufferGeometry;
}

export interface ProceduralParts {
  body: THREE.Mesh;
  head: THREE.Mesh;
  ears: THREE.Mesh[];
  legs: THREE.Mesh[];
  shadow: THREE.Mesh;
  ring: THREE.Mesh;
}

export interface ProceduralAnimal {
  group: THREE.Group;
  parts: ProceduralParts;
  materials: AnimalMaterialSet;
}

export function createProceduralAssets(): ProceduralAssets {
  return {
    body: new THREE.IcosahedronGeometry(0.34, 1),
    head: new THREE.IcosahedronGeometry(0.2, 1),
    ear: new THREE.ConeGeometry(0.09, 0.26, 4),
    leg: new THREE.CylinderGeometry(0.05, 0.06, 0.24, 4),
    ring: new THREE.RingGeometry(0.46, 0.56, 24),
  };
}

export function disposeProceduralAssets(assets: ProceduralAssets): void {
  for (const geometry of Object.values(assets)) geometry.dispose();
}

export function createProceduralAnimal(animal: Animal, assets: ProceduralAssets): ProceduralAnimal {
  const group = new THREE.Group();
  const materials = createAnimalMaterials(animal);

  const body = new THREE.Mesh(assets.body, materials.body);
  body.name = 'body';
  body.scale.set(1, 0.82, 1.3);
  body.castShadow = true;
  body.receiveShadow = true;
  body.userData.animalId = animal.id;
  group.add(body);

  const head = new THREE.Mesh(assets.head, materials.accent);
  head.name = 'head';
  head.position.set(0, 0.29, 0.31);
  head.castShadow = true;
  head.userData.animalId = animal.id;
  group.add(head);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.16), materials.legs);
  snout.position.set(0, 0.22, 0.47);
  snout.castShadow = true;
  group.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.6 }));
  nose.position.set(0, 0.24, 0.56);
  group.add(nose);

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3 });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeMat);
    eye.position.set(side * 0.07, 0.33, 0.47);
    group.add(eye);
  }

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 6), materials.accent);
  tail.position.set(0, 0.08, -0.45);
  tail.rotation.x = Math.PI / 2.4;
  tail.castShadow = true;
  group.add(tail);

  const ears: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(assets.ear, materials.accent);
    ear.name = side < 0 ? 'earL' : 'earR';
    ear.position.set(side * 0.12, 0.48, 0.24);
    ear.rotation.z = side * 0.18;
    ear.castShadow = true;
    ear.userData.animalId = animal.id;
    group.add(ear);
    ears.push(ear);
  }

  const legs: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    for (const front of [0.18, -0.18]) {
      const leg = new THREE.Mesh(assets.leg, materials.legs);
      leg.position.set(side * 0.16, -0.19, front);
      leg.castShadow = true;
      leg.userData.animalId = animal.id;
      group.add(leg);
      legs.push(leg);
    }
  }

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.34, 14), materials.shadow);
  shadow.name = 'shadow';
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.28;
  group.add(shadow);

  const ring = new THREE.Mesh(assets.ring, materials.ring);
  ring.name = 'selectionRing';
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.26;
  ring.visible = false;
  ring.userData.selectionRing = true;
  group.add(ring);

  group.userData.proceduralParts = { body, head, ears, legs, shadow, ring } satisfies ProceduralParts;
  return { group, parts: { body, head, ears, legs, shadow, ring }, materials };
}

/**
 * Animación del modelo procedural. Solo mueve las piezas que el estado de la
 * simulación permite: patas al caminar, cabeza al comer o dormir.
 */
export function updateProceduralAnimation(
  parts: ProceduralParts,
  anim: AnimalAnim,
  moving: boolean,
  time: number,
  seed: number,
): void {
  const swing =
    anim === 'run'
      ? Math.sin(time * 16 + seed) * 0.95
      : anim === 'walk'
        ? Math.sin(time * 12 + seed) * 0.62
        : Math.sin(time * 2 + seed) * 0.06;
  parts.legs[0].rotation.x = swing;
  parts.legs[1].rotation.x = -swing;
  parts.head.rotation.y = moving ? Math.sin(time * 6 + seed * 3) * 0.12 : Math.sin(time * 0.8 + seed * 3) * 0.08;
  parts.head.rotation.x = anim === 'eat' ? 0.55 : anim === 'sleep' ? 0.42 : 0;
  parts.body.rotation.z = anim === 'sleep' ? 0.32 : 0;
}
