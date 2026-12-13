import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { cloneModelMaterials } from './AnimalMaterials';

export interface LoadedAnimalModel {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

export interface AnimalModelInstance {
  object: THREE.Object3D;
  animations: THREE.AnimationClip[];
  /** Materiales propios del animal que reciben el tinte de estado. */
  tinted: THREE.MeshStandardMaterial[];
}

/**
 * Carga cada GLB una sola vez y crea clones independientes. Si el archivo
 * falta o falla, devuelve `null` y el animal usa el modelo procedural.
 */
export class AnimalModelLoader {
  private readonly loader = new GLTFLoader();
  private readonly cache = new Map<string, Promise<LoadedAnimalModel | null>>();
  private readonly materialCache = new Map<string, THREE.Material>();
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();

  load(url: string): Promise<LoadedAnimalModel | null> {
    const cached = this.cache.get(url);
    if (cached) return cached;
    const request = this.loader
      .loadAsync(url)
      .then((gltf) => {
        const model: LoadedAnimalModel = {
          scene: gltf.scene,
          animations: gltf.animations,
        };
        gltf.scene.traverse((object) => {
          const mesh = object as THREE.Mesh;
          if (mesh.isMesh) this.geometries.add(mesh.geometry);
        });
        return model;
      })
      .catch((error: unknown) => {
        console.warn(`No se pudo cargar el modelo ${url}; se usa el modelo procedural.`, error);
        return null;
      });
    this.cache.set(url, request);
    return request;
  }

  async instantiate(url: string): Promise<AnimalModelInstance | null> {
    const model = await this.load(url);
    if (!model) return null;
    const object = cloneSkeleton(model.scene);
    object.name = 'animal-model';
    const tinted = cloneModelMaterials(object, this.materialCache, url);
    for (const material of this.materialCache.values()) this.materials.add(material);
    return { object, animations: model.animations, tinted };
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.geometries.clear();
    this.materials.clear();
    this.materialCache.clear();
    this.cache.clear();
  }
}
