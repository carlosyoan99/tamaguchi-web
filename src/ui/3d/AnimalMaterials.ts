import * as THREE from 'three';
import type { Animal } from '../../sim/types';
import { SPECIES } from '../../sim/catalog';

/**
 * Materiales del animal. El material del cuerpo es propio de cada animal para
 * que salud, embarazo o muerte no alteren a otros animales. El resto de
 * materiales se comparte por especie.
 */
export interface AnimalMaterialSet {
  body: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  legs: THREE.MeshStandardMaterial;
  shadow: THREE.MeshBasicMaterial;
  ring: THREE.MeshBasicMaterial;
  /** Materiales propios del animal que reciben el tinte de estado. */
  tinted: THREE.MeshStandardMaterial[];
}

const LEG_DARKEN = 0.62;
const RED_TINT = new THREE.Color(0xaa2222);
const PREGNANT_TINT = new THREE.Color(0xff88aa);
const BASE_COLOR = new THREE.Color();

function variantTint(animal: Animal): THREE.Color {
  const color = new THREE.Color(SPECIES[animal.especie].color);
  const seed = Array.from(animal.id).reduce((a,c)=>((a*33)^c.charCodeAt(0))>>>0, 5381);
  const hsl = { h: 0, s: 0, l: 0 };
  color.getHSL(hsl);
  const tono = animal.fenotipo?.tono ?? ((seed % 13) - 6) * 0.01;
  const sat = animal.fenotipo?.saturacion ?? ((seed % 9) - 4) * 0.02;
  const lum = animal.fenotipo?.luminosidad ?? ((Math.floor(seed / 7) % 9) - 4) * 0.02;
  hsl.h = (hsl.h + tono + 1) % 1;
  hsl.s = Math.max(0.15, Math.min(0.9, hsl.s + sat));
  hsl.l = Math.max(0.2, Math.min(0.75, hsl.l + lum));
  color.setHSL(hsl.h, hsl.s, hsl.l);
  return color;
}

export function createAnimalMaterials(animal: Animal): AnimalMaterialSet {
  const color = variantTint(animal);
  const body = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.72,
    metalness: 0.03,
  });
  return {
    body,
    accent: body,
    legs: new THREE.MeshStandardMaterial({
      color: color.clone().multiplyScalar(LEG_DARKEN),
      roughness: 0.9,
    }),
    shadow: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }),
    ring: new THREE.MeshBasicMaterial({
      color: 0xffd479,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    }),
    tinted: [body],
  };
}

/** Aplica el estado del animal a sus materiales propios. */
export function applyAnimalAppearance(materials: AnimalMaterialSet, animal: Animal): void {
  const base = BASE_COLOR.copy(variantTint(animal));
  const material = materials.body;
  if (!animal.viva) {
    material.color.copy(base).multiplyScalar(0.35);
    material.opacity = 0.6;
    material.transparent = true;
  } else {
    if (animal.salud.vida < 40) material.color.copy(base).lerp(RED_TINT, 0.45);
    else if (animal.salud.embarazoDias > 0) material.color.copy(base).lerp(PREGNANT_TINT, 0.25);
    else material.color.copy(base);
    material.opacity = 1;
    material.transparent = false;
  }
}

/**
 * Asigna materiales a una instancia GLB. Las mallas del cuerpo y la cabeza
 * reciben un material propio del animal; el resto comparte material por
 * especie. Devuelve los materiales que reciben el tinte de estado.
 */
export function cloneModelMaterials(
  root: THREE.Object3D,
  cache: Map<string, THREE.Material>,
  cacheKey: string,
): THREE.MeshStandardMaterial[] {
  const tinted: THREE.MeshStandardMaterial[] = [];
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const source = mesh.material as THREE.Material | THREE.Material[];
    const own = /body|head/i.test(mesh.name);
    const polish = (material: THREE.MeshStandardMaterial) => {
      if ('roughness' in material) material.roughness = Math.min(1, Math.max(0.25, material.roughness ?? 0.8));
      if ('metalness' in material) material.metalness = Math.min(0.25, material.metalness ?? 0);
      material.envMapIntensity = 0.6;
      material.needsUpdate = true;
    };
    const assign = (material: THREE.Material): THREE.Material => {
      if (own) {
        const clone = material.clone() as THREE.MeshStandardMaterial;
        polish(clone);
        tinted.push(clone);
        return clone;
      }
      const key = `${cacheKey}:${material.name || material.uuid}`;
      const cached = cache.get(key);
      if (cached) return cached;
      polish(material as THREE.MeshStandardMaterial);
      cache.set(key, material);
      return material;
    };
    mesh.material = Array.isArray(source) ? source.map(assign) : assign(source);
  });
  return tinted;
}

/** Aplica el estado del animal a los materiales individuales del modelo GLB. */
export function applyModelAppearance(materials: THREE.MeshStandardMaterial[], animal: Animal): void {
  if (materials.length === 0) return;
  const base = BASE_COLOR.copy(variantTint(animal));
  for (const material of materials) {
    if (!animal.viva) {
      material.color.copy(base).multiplyScalar(0.35);
      material.transparent = true;
      material.opacity = 0.6;
    } else if (animal.salud.vida < 40) {
      material.color.copy(base).lerp(RED_TINT, 0.45);
      material.transparent = false;
      material.opacity = 1;
    } else if (animal.salud.embarazoDias > 0) {
      material.color.copy(base).lerp(PREGNANT_TINT, 0.25);
      material.transparent = false;
      material.opacity = 1;
    } else {
      material.color.copy(base);
      material.transparent = false;
      material.opacity = 1;
    }
  }
}

export function disposeMaterials(materials: AnimalMaterialSet): void {
  materials.body.dispose();
  materials.legs.dispose();
  materials.shadow.dispose();
  materials.ring.dispose();
}
