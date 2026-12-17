import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { LOCATIONS, SPECIES, SPECIES_LIST } from '../sim/catalog';
import { playSpeciesSound } from './worldSound';
import type { Animal, LocationId, SpeciesId, World } from '../sim/types';
import { MAP_SCALE, configureTerrain, seededRandom, terrainHeight as baseTerrainHeight } from '../sim/map3d';
import { resolveSceneStep, SCENE_FENCE_OBSTACLES, type Obstacle } from '../sim/collision';
import { animalLodLevel } from './3d/AnimalLOD';
import {
  applyAnimalLod,
  attachAnimalModel,
  createAnimalAssets,
  createAnimalView,
  disposeAnimalView,
  modelKeyFor,
  modelUrlsFor,
  startAnimalDeath,
  updateAnimalDeath,
  updateAnimalView,
  type AnimalView,
} from './3d/AnimalFactory';
import { AnimalModelLoader } from './3d/AnimalModelLoader';
import { disposeProceduralAssets } from './3d/AnimalFallback';

interface Props {
  world: World;
  selectedId: string | null;
  selectedLocation: LocationId;
  followId?: string | null;
  soundEnabled?: boolean;
  cine?: boolean;
  libre?: boolean;
  onSelect: (id: string | null) => void;
  onSelectLocation: (id: LocationId) => void;
  onFps?: (fps: number) => void;
  onStats?: (stats: {
    drawCalls: number;
    visibleAnimals: number;
    totalAnimals: number;
    modelsLoaded: number;
    lods: [number, number, number, number];
    frameMsAvg: number;
    frameMsP95: number;
    frameMsMax: number;
  }) => void;
}

interface SceneHandle {
  sync: (world: World, selectedId: string | null, selectedLocation: LocationId) => void;
  dispose: () => void;
}

function makeLocationVectors(seed: number): Record<LocationId, THREE.Vector3> {
  const rnd = seededRandom((seed ^ 0x9e3779b9) >>> 0);
  return Object.fromEntries(
    Object.values(LOCATIONS).map((loc) => {
      const jitterX = (rnd() - 0.5) * 6.5;
      const jitterZ = (rnd() - 0.5) * 6.5;
      return [
        loc.id,
        new THREE.Vector3(((loc.x - 50) + jitterX) / (MAP_SCALE * 0.88), 0, ((loc.y - 50) + jitterZ) / (MAP_SCALE * 0.88)),
      ];
    }),
  ) as Record<LocationId, THREE.Vector3>;
}

let LOCATION_VECTOR: Record<LocationId, THREE.Vector3> = makeLocationVectors(1);

const EDGES: [LocationId, LocationId][] = [
  ['pradera', 'bosque'],
  ['pradera', 'aldea2'],
  ['pradera', 'escuela'],
  ['bosque', 'escuela'],
  ['bosque', 'rio'],
  ['bosque', 'caza'],
  ['escuela', 'rio'],
  ['escuela', 'caza'],
  ['rio', 'caza'],
  ['rio', 'aldea'],
  ['rio', 'aldea2'],
  ['caza', 'cueva'],
  ['caza', 'mercado'],
  ['caza', 'aldea'],
  ['cueva', 'mercado'],
  ['aldea', 'aldea2'],
  ['aldea', 'bosque2'],
  ['aldea', 'caza2'],
  ['aldea', 'clinica'],
  ['aldea', 'mercado'],
  ['aldea2', 'bosque2'],
  ['bosque2', 'caza2'],
  ['bosque2', 'rio2'],
  ['mercado', 'clinica'],
  ['clinica', 'pradera2'],
  ['clinica', 'caza2'],
  ['pradera2', 'caza2'],
  ['caza2', 'rio2'],
  ['caza2', 'cueva2'],
  ['rio2', 'cueva2'],
];

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

function makeLabel(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(8, 8, 18, 0.76)';
    ctx.beginPath();
    ctx.roundRect(18, 10, 284, 50, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 212, 121, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f4f1e8';
    ctx.fillText(text, 160, 37);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.9, 0.66, 1);
  sprite.position.y = 1.6;
  return sprite;
}

const FLAT_PLATEAU = 2.2;
const FLAT_FALLOFF = 3.6;
const FLAT_HEIGHT = 0.05;
const LOCATION_GROUND = Object.values(LOCATIONS).map((loc) => ({
  x: (loc.x - 50) / MAP_SCALE,
  z: (loc.y - 50) / MAP_SCALE,
}));
import { biomeForLocation } from '../sim/biomes';
const LOCATION_COLORS = Object.values(LOCATIONS).map((loc) => ({
  vector: LOCATION_VECTOR[loc.id],
  color: new THREE.Color(biomeForLocation(loc.id).id === 'montana' ? '#6a6070' : loc.color),
}));
const BASE_GROUND_COLOR = new THREE.Color(0x35553c);

/** Color de bioma del suelo: mezcla suave de las locaciones cercanas. */
function groundColorAt(x: number, z: number, out: THREE.Color): THREE.Color {
  out.copy(BASE_GROUND_COLOR);
  let total = 0;
  let r = 0;
  let g = 0;
  let b = 0;
  for (const spot of LOCATION_COLORS) {
    const dx = x - spot.vector.x;
    const dz = z - spot.vector.z;
    const weight = 1 / (dx * dx + dz * dz + 6);
    r += spot.color.r * weight;
    g += spot.color.g * weight;
    b += spot.color.b * weight;
    total += weight;
  }
  if (total > 0) {
    out.lerp(new THREE.Color(r / total, g / total, b / total), 0.82);
  }
  return out;
}

/**
 * Altura del terreno. Cerca de una locación el terreno se aplana para que la
 * plataforma, los edificios y los animales apoyen sin hundirse.
 */
function terrainHeight(x: number, z: number): number {
  let flatten = 0;
  for (const spot of LOCATION_GROUND) {
    const distance = Math.hypot(x - spot.x, z - spot.z);
    if (distance >= FLAT_FALLOFF) continue;
    const t =
      distance <= FLAT_PLATEAU
        ? 1
        : 1 - (distance - FLAT_PLATEAU) / (FLAT_FALLOFF - FLAT_PLATEAU);
    const smooth = t * t * (3 - 2 * t);
    flatten = Math.max(flatten, smooth);
  }
  return baseTerrainHeight(x, z) * (1 - flatten) + FLAT_HEIGHT * flatten;
}

function animalPosition(animal: Animal, indexAtLocation: number): THREE.Vector3 {
  const base = LOCATION_VECTOR[animal.ubicacion];
  const angle = indexAtLocation * 2.399963 + hash(animal.id) * Math.PI * 2;
  const radius = 1.9 + Math.sqrt(indexAtLocation + 1) * 0.55;
  const x = base.x + Math.cos(angle) * radius;
  const z = base.z + Math.sin(angle) * radius;
  return new THREE.Vector3(x, terrainHeight(x, z) + 0.32, z);
}

function findAnimalId(object: THREE.Object3D | null): string | null {
  let current: THREE.Object3D | null = object;
  while (current) {
    const id = current.userData.animalId;
    if (typeof id === 'string') return id;
    current = current.parent;
  }
  return null;
}

function addTree(scene: THREE.Scene, x: number, z: number, scale: number, trunk: THREE.Material, leaves: THREE.Material): THREE.Group {
  const t = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.6, 5), trunk);
  stem.position.y = 0.3;
  stem.castShadow = true;
  t.add(stem);
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 6), leaves);
  crown.position.y = 0.95;
  crown.castShadow = true;
  t.add(crown);
  t.position.set(x, terrainHeight(x, z), z);
  t.scale.setScalar(scale);
  scene.add(t);
  return t;
}

function addHut(scene: THREE.Scene, x: number, z: number, baseMat: THREE.Material, roofMat: THREE.Material) {
  const hut = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.45, 7), baseMat);
  base.position.y = 0.22;
  base.castShadow = true;
  base.receiveShadow = true;
  hut.add(base);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.45, 7), roofMat);
  roof.position.y = 0.66;
  roof.castShadow = true;
  hut.add(roof);
  hut.position.set(x, terrainHeight(x, z), z);
  scene.add(hut);
}

/** Cinta de agua que sigue el relieve entre dos o más puntos. */
function addRiver(scene: THREE.Scene, points: [number, number][], width: number, material: THREE.Material): void {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'catmullrom',
    0.4,
  );
  const steps = 56;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const point = curve.getPoint(t);
    const tangent = curve.getTangent(t);
    const nx = -tangent.z;
    const nz = tangent.x;
    const half = width * (0.78 + 0.22 * Math.sin(t * Math.PI * 4));
    const y = terrainHeight(point.x, point.z) + 0.045;
    positions.push(point.x + nx * half, y, point.z + nz * half);
    positions.push(point.x - nx * half, y, point.z - nz * half);
  }
  for (let i = 0; i < steps; i++) {
    const a = i * 2;
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const river = new THREE.Mesh(geometry, material);
  river.receiveShadow = true;
  scene.add(river);
}

/** Lago o charca plana sobre una locación aplanada. */
function addLake(scene: THREE.Scene, x: number, z: number, radius: number, material: THREE.Material): THREE.Mesh {
  const lake = new THREE.Mesh(new THREE.CircleGeometry(radius, 24), material);
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(x, terrainHeight(x, z) + 0.04, z);
  lake.receiveShadow = true;
  scene.add(lake);
  return lake;
}

/** Montaña lejana con cumbre nevada. */
function addMountain(
  scene: THREE.Scene,
  x: number,
  z: number,
  height: number,
  radius: number,
  rockMat: THREE.Material,
  snowMat: THREE.Material,
  obstacles?: Array<{x:number;z:number;r:number}>,
): void {
  const baseY = terrainHeight(x, z);
  const rock = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 7), rockMat);
  rock.position.set(x, baseY + height * 0.5 - 0.05, z);
  rock.rotation.y = x + z;
  rock.castShadow = true;
  rock.receiveShadow = true;
  scene.add(rock);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.34, height * 0.28, 7), snowMat);
  cap.position.set(x, baseY + height * 0.86, z);
  cap.castShadow = true;
  scene.add(cap);
  obstacles?.push({ x, z, r: radius * 0.9 });
}

export function WorldScene3D({ world, selectedId, selectedLocation, followId, soundEnabled = true, cine = false, libre = false, onSelect, onSelectLocation, onFps, onStats }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<SceneHandle | null>(null);
  const followIdRef = useRef<string | null>(followId ?? null);
  const selectedIdRef = useRef<string | null>(selectedId);
  const soundEnabledRef = useRef(soundEnabled);
  const cineRef = useRef(cine);
  const libreRef = useRef(libre);
  const onSelectRef = useRef(onSelect);
  const onSelectLocationRef = useRef(onSelectLocation);
  const onFpsRef = useRef(onFps);
  const onStatsRef = useRef(onStats);
  useEffect(() => {
    onSelectRef.current = onSelect;
    onSelectLocationRef.current = onSelectLocation;
    onFpsRef.current = onFps;
    onStatsRef.current = onStats;
    selectedIdRef.current = selectedId;
    followIdRef.current = followId ?? null;
    soundEnabledRef.current = soundEnabled;
    cineRef.current = cine;
    libreRef.current = libre;
  }, [onSelect, onSelectLocation, onFps, onStats, selectedId, followId, soundEnabled, cine, libre]);

  useEffect(() => {
    if (!soundEnabled) return;
    const id = window.setInterval(() => {
      const vivos = world.animales.filter((a) => a.viva);
      if (!vivos.length) return;
      const pick = vivos[Math.floor(Math.random() * vivos.length)];
      playSpeciesSound(pick.especie, 0.6);
    }, 9000);
    return () => window.clearInterval(id);
  }, [world, soundEnabled]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    configureTerrain(world.seed);
    LOCATION_VECTOR = makeLocationVectors(world.seed);
    let weather: THREE.Points | null = null;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch {
      container.textContent = 'Tu navegador no puede crear un contexto WebGL. Usa la vista 2D.';
      return;
    }

    const maxPixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    let pixelRatio = maxPixelRatio;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(container.clientWidth, Math.max(360, container.clientHeight));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.domElement.className = 'world-canvas';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9dc6f2);
    scene.fog = new THREE.Fog(0xa9cceb, 50, 135);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 260);
    camera.position.set(0, 28, 42);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.6, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 8;
    controls.maxDistance = 96;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.minPolarAngle = Math.PI * 0.14;
    controls.autoRotateSpeed = 0.45;
    controls.update();

    scene.add(new THREE.HemisphereLight(0xdaf0ff, 0x3a4a2f, 1.35));
    scene.add(new THREE.AmbientLight(0xffffff, 0.2));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
    sun.position.set(-14, 22, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -30;
    sun.shadow.camera.right = 30;
    sun.shadow.camera.top = 24;
    sun.shadow.camera.bottom = -24;
    sun.shadow.bias = -0.00035;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 2.5;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x9ec8ff, 0.55);
    fill.position.set(18, 10, -14);
    scene.add(fill);

    const groundGeometry = new THREE.PlaneGeometry(72, 56, 56, 44);
    const groundPosition = groundGeometry.attributes.position;
    const groundColors = new Float32Array(groundPosition.count * 3);
    const groundMottle = seededRandom(world.seed ^ 0x51ed);
    const biomeColor = new THREE.Color();
    for (let i = 0; i < groundPosition.count; i++) {
      // El plano se rota -90°: su Y local se convierte en -Z del mundo.
      const x = groundPosition.getX(i);
      const z = -groundPosition.getY(i);
      groundPosition.setZ(i, terrainHeight(x, z));
      groundColorAt(x, z, biomeColor);
      const shade = 0.84 + groundMottle() * 0.28;
      groundColors[i * 3] = Math.min(1, biomeColor.r * shade);
      groundColors[i * 3 + 1] = Math.min(1, biomeColor.g * shade);
      groundColors[i * 3 + 2] = Math.min(1, biomeColor.b * shade);
    }
    groundGeometry.setAttribute('color', new THREE.BufferAttribute(groundColors, 3));
    groundGeometry.computeVertexNormals();
    const ground = new THREE.Mesh(
      groundGeometry,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0.02, flatShading: false }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const weatherGeometry = new THREE.BufferGeometry();
    const weatherCount = 700;
    const weatherPositions = new Float32Array(weatherCount * 3);
    for (let i = 0; i < weatherCount; i++) {
      weatherPositions[i * 3] = (Math.random() - 0.5) * 64;
      weatherPositions[i * 3 + 1] = Math.random() * 22;
      weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 52;
    }
    weatherGeometry.setAttribute('position', new THREE.BufferAttribute(weatherPositions, 3));
    weather = new THREE.Points(
      weatherGeometry,
      new THREE.PointsMaterial({ color: 0x9fd0ff, size: 0.09, transparent: true, opacity: 0.75, depthWrite: false }),
    );
    weather.visible = false;
    scene.add(weather);

    // Nubes suaves decorativas.
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.82, roughness: 1, metalness: 0 });
    const cloudGroup = new THREE.Group();
    const cloudRand = seededRandom(world.seed ^ 0xc10d);
    for (let i = 0; i < 10; i++) {
      const puff = new THREE.Group();
      const baseX = (cloudRand() - 0.5) * 70;
      const baseY = 14 + cloudRand() * 8;
      const baseZ = (cloudRand() - 0.5) * 55;
      const blobs = 3 + Math.floor(cloudRand() * 3);
      for (let b = 0; b < blobs; b++) {
        const blob = new THREE.Mesh(new THREE.SphereGeometry(1.2 + cloudRand() * 1.4, 10, 10), cloudMat);
        blob.position.set((b - blobs / 2) * 1.4 + cloudRand() * 0.6, cloudRand() * 0.5, (cloudRand() - 0.5) * 1.2);
        blob.scale.y = 0.55;
        blob.castShadow = false;
        blob.receiveShadow = false;
        puff.add(blob);
      }
      puff.position.set(baseX, baseY, baseZ);
      cloudGroup.add(puff);
    }
    scene.add(cloudGroup);

    // Manchas de terreno para dar profundidad sin texturas externas.
    const patchMaterial = new THREE.MeshStandardMaterial({ color: 0x24402c, roughness: 1, transparent: true, opacity: 0.55 });
    const patchRand = seededRandom(world.seed ^ 0x50a1);
    for (let i = 0; i < 40; i++) {
      const px = (patchRand() - 0.5) * 62;
      const pz = (patchRand() - 0.5) * 46;
      const patch = new THREE.Mesh(new THREE.CircleGeometry(0.9 + patchRand() * 1.0, 7), patchMaterial);
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(px, terrainHeight(px, pz) + 0.01, pz);
      patch.receiveShadow = true;
      scene.add(patch);
    }

    const hillMaterial = new THREE.MeshStandardMaterial({ color: 0x33553a, roughness: 1, flatShading: true });
    const hillRand = seededRandom(world.seed ^ 0x51ed12);
    for (let i = 0; i < 28; i++) {
      const x = (hillRand() - 0.5) * 60;
      const z = (hillRand() - 0.5) * 44;
      const nearLoc = Object.values(LOCATION_VECTOR).some((v) => Math.hypot(v.x - x, v.z - z) < 3.2);
      if (nearLoc) continue;
      const hill = new THREE.Mesh(
        new THREE.ConeGeometry(1.0 + hillRand() * 1.0, 0.8 + hillRand() * 0.9, 5),
        hillMaterial,
      );
      hill.position.set(x, 0.35, z);
      hill.rotation.y = hillRand() * Math.PI * 2;
      hill.castShadow = true;
      scene.add(hill);
    }

    // Caminos como sendero de pasto seco (sin líneas).
    const pathMat = new THREE.MeshStandardMaterial({ color: 0x9f9a62, roughness: 1, metalness: 0, transparent: true, opacity: 0.28 });
    for (const [a, b] of EDGES) {
      const from = LOCATION_VECTOR[a];
      const to = LOCATION_VECTOR[b];
      const len = from.distanceTo(to);
      const steps = Math.max(8, Math.ceil(len * 4));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = from.x + (to.x - from.x) * t + Math.sin(i * 1.7) * 0.18;
        const z = from.z + (to.z - from.z) * t + Math.cos(i * 1.3) * 0.18;
        const dot = new THREE.Mesh(new THREE.CircleGeometry(0.34 + (i % 3) * 0.06, 7), pathMat);
        dot.rotation.x = -Math.PI / 2;
        dot.position.set(x, terrainHeight(x, z) + 0.025, z);
        dot.receiveShadow = true;
        scene.add(dot);
        if (i % 2 === 0) {
          const blade = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 4), new THREE.MeshStandardMaterial({ color: 0x8f9a58, roughness: 1, transparent: true, opacity: 0.45 }));
          blade.position.set(x + 0.08, terrainHeight(x, z) + 0.11, z - 0.05);
          scene.add(blade);
        }
      }
    }

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6a4a31, roughness: 1, flatShading: true });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f8a4a, roughness: 0.92, flatShading: true });
    const hutMat = new THREE.MeshStandardMaterial({ color: 0x9a7642, roughness: 0.88, flatShading: true });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xc45842, roughness: 0.82, flatShading: true });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x7a7f88, roughness: 0.96, flatShading: true });
    const clinicMat = new THREE.MeshStandardMaterial({ color: 0xe8edf5, roughness: 0.75, flatShading: true });
    const schoolMat = new THREE.MeshStandardMaterial({ color: 0x7664b8, roughness: 0.8, flatShading: true });
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x4fb3d9,
      transparent: true,
      opacity: 0.72,
      roughness: 0.12,
      metalness: 0.15,
      emissive: new THREE.Color(0x0b2a3a),
      emissiveIntensity: 0.18,
      side: THREE.DoubleSide,
    });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf2f6ff, roughness: 0.7, flatShading: true });
    const mountainMat = new THREE.MeshStandardMaterial({ color: 0x56506a, roughness: 0.96, flatShading: true });

    // Decorado con "streaming" simple: lo pequeño se oculta al alejarse.
    const decorRand = seededRandom(world.seed ^ 0x2f6a3d);
    const decor: { object: THREE.Object3D; maxDistance: number }[] = [];
    const registerDecor = (object: THREE.Object3D, maxDistance: number) => {
      decor.push({ object, maxDistance });
      return object;
    };

    // Valla perimetral: evita que la simulación se "salga" visualmente.
    const fenceMat = new THREE.MeshStandardMaterial({ color: 0x8b6a45, roughness: 0.95, flatShading: true });
    const fencePostGeo = new THREE.BoxGeometry(0.18, 1.0, 0.18);
    const fenceRailGeo = new THREE.BoxGeometry(1.6, 0.08, 0.08);
    const fenceW = 34;
    const fenceD = 26;
    const addFenceSide = (x1:number,z1:number,x2:number,z2:number,count:number) => {
      for (let i = 0; i <= count; i++) {
        const tt = i / count;
        const x = x1 + (x2 - x1) * tt;
        const z = z1 + (z2 - z1) * tt;
        const post = new THREE.Mesh(fencePostGeo, fenceMat);
        post.position.set(x, terrainHeight(x, z) + 0.5, z);
        post.castShadow = true;
        post.receiveShadow = true;
        scene.add(post);
      }
      for (let i = 0; i < count; i++) {
        const tt = (i + 0.5) / count;
        const x = x1 + (x2 - x1) * tt;
        const z = z1 + (z2 - z1) * tt;
        const rail = new THREE.Mesh(fenceRailGeo, fenceMat);
        rail.position.set(x, terrainHeight(x, z) + 0.72, z);
        rail.rotation.y = Math.atan2(z2 - z1, x2 - x1);
        rail.castShadow = true;
        scene.add(rail);
        const rail2 = rail.clone();
        rail2.position.y = terrainHeight(x, z) + 0.38;
        scene.add(rail2);
      }
    };
    addFenceSide(-fenceW, -fenceD, fenceW, -fenceD, 42);
    addFenceSide(-fenceW, fenceD, fenceW, fenceD, 42);
    addFenceSide(-fenceW, -fenceD, -fenceW, fenceD, 30);
    addFenceSide(fenceW, -fenceD, fenceW, fenceD, 30);

    // Detalles naturales por todo el mapa (rectangular).
    const flowerMat = new THREE.MeshStandardMaterial({ color: 0xf2c6d8, roughness: 0.9 });
    const flowerMat2 = new THREE.MeshStandardMaterial({ color: 0xf6e27a, roughness: 0.9 });
    const smallRockMat = new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 1, flatShading: true });
    const grassBladeMat = new THREE.MeshStandardMaterial({ color: 0x6fa85a, roughness: 1 });
    const decoRand2 = seededRandom(world.seed ^ 0xdec0);
    for (let i = 0; i < 220; i++) {
      const x = (decoRand2() - 0.5) * 64;
      const z = (decoRand2() - 0.5) * 48;
      const y = terrainHeight(x, z);
      const roll = decoRand2();
      let obj: THREE.Mesh;
      if (roll < 0.55) {
        obj = new THREE.Mesh(new THREE.ConeGeometry(0.05 + decoRand2() * 0.04, 0.22 + decoRand2() * 0.25, 4), grassBladeMat);
        obj.position.set(x, y + 0.12, z);
      } else if (roll < 0.75) {
        obj = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08 + decoRand2() * 0.09, 0), smallRockMat);
        obj.position.set(x, y + 0.06, z);
      } else if (roll < 0.9) {
        obj = new THREE.Mesh(new THREE.SphereGeometry(0.06 + decoRand2() * 0.04, 6, 6), decoRand2() > 0.5 ? flowerMat : flowerMat2);
        obj.position.set(x, y + 0.06, z);
      } else {
        obj = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 5), new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 1 }));
        obj.position.set(x, y + 0.09, z);
      }
      obj.castShadow = roll < 0.75;
      obj.receiveShadow = false;
      scene.add(obj);
      registerDecor(obj, roll < 0.55 ? 26 : 42);
    }

    // Bosques: árboles alrededor de las dos locaciones de bosque.
    for (const [loc, count] of [['bosque', 14], ['bosque2', 10]] as [LocationId, number][]) {
      const forest = LOCATION_VECTOR[loc];
      for (let i = 0; i < count; i++) {
        const a = i * 2.399 + 0.5 + decorRand() * 0.5;
        const r = 1.8 + (i % 4) * 0.55 + decorRand() * 0.35;
        const tree = addTree(scene, forest.x + Math.cos(a) * r, forest.z + Math.sin(a) * r, 0.75 + decorRand() * 0.5, trunkMat, leafMat);
        registerDecor(tree, 44);
      }
    }
    // Praderas: hierba baja.
    for (const [loc, count] of [['pradera', 12], ['pradera2', 10]] as [LocationId, number][]) {
      const prairie = LOCATION_VECTOR[loc];
      for (let i = 0; i < count; i++) {
        const a = i * 2.1 + decorRand() * 0.3;
        const r = 1.5 + (i % 4) * 0.5 + decorRand() * 0.3;
        const grass = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.35, 4), leafMat);
        const gx = prairie.x + Math.cos(a) * r;
        const gz = prairie.z + Math.sin(a) * r;
        grass.position.set(gx, terrainHeight(gx, gz) + 0.17, gz);
        grass.castShadow = true;
        scene.add(grass);
        registerDecor(grass, 30);
      }
    }
    // Cuevas y zonas de caza: rocas.
    for (const [loc, count] of [['cueva', 7], ['cueva2', 6], ['caza', 6], ['caza2', 6]] as [LocationId, number][]) {
      const base = LOCATION_VECTOR[loc];
      for (let i = 0; i < count; i++) {
        const a = i * 2.399 + decorRand() * 0.2;
        const r = 1.4 + (i % 3) * 0.55 + decorRand() * 0.2;
        const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28 + (i % 3) * 0.14, 0), rockMat);
        const rx = base.x + Math.cos(a) * r;
        const rz = base.z + Math.sin(a) * r;
        rock.position.set(rx, terrainHeight(rx, rz) + 0.24, rz);
        rock.rotation.set(a, a * 0.5, 0);
        rock.castShadow = true;
        rock.receiveShadow = true;
        scene.add(rock);
        registerDecor(rock, 40);
      }
    }
    // Aldeas y mercado: chozas y puestos.
    for (const [loc, count, baseMat, topMat] of [
      ['aldea', 4, hutMat, roofMat],
      ['aldea2', 3, hutMat, roofMat],
      ['mercado', 3, roofMat, hutMat],
    ] as [LocationId, number, THREE.Material, THREE.Material][]) {
      const center = LOCATION_VECTOR[loc];
      for (let i = 0; i < count; i++) {
        const a = i * 1.9 + 0.4 + decorRand() * 0.2;
        addHut(scene, center.x + Math.cos(a) * 1.8, center.z + Math.sin(a) * 1.8, baseMat, topMat);
      }
    }
    // Escuela y clínica: edificios reconocibles.
    const school = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 1.1), schoolMat);
    school.position.copy(LOCATION_VECTOR.escuela).add(new THREE.Vector3(-1.8, 0, -0.8));
    school.position.y = terrainHeight(school.position.x, school.position.z) + 0.45;
    school.castShadow = true;
    scene.add(school);
    const clinic = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, 1.1), clinicMat);
    clinic.position.copy(LOCATION_VECTOR.clinica).add(new THREE.Vector3(1.8, 0, 0.9));
    clinic.position.y = terrainHeight(clinic.position.x, clinic.position.z) + 0.5;
    clinic.castShadow = true;
    scene.add(clinic);
    // Cruz roja clínica
    const crossMat = new THREE.MeshStandardMaterial({ color: 0xd94a4a, roughness: 0.7 });
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 0.05), crossMat);
    crossV.position.set(clinic.position.x, clinic.position.y + 0.7, clinic.position.z + 0.56);
    scene.add(crossV);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.05), crossMat);
    crossH.position.set(clinic.position.x, clinic.position.y + 0.72, clinic.position.z + 0.56);
    scene.add(crossH);

    // Detalles por tipo de locación (variedad).
    const propRand = seededRandom(world.seed ^ 0x10c);
    const addProps = (loc: LocationId, count: number, make: (i:number,x:number,z:number)=>THREE.Object3D) => {
      const c = LOCATION_VECTOR[loc];
      for (let i=0;i<count;i++){ const a=i*2.399+propRand()*0.6; const r=1.2+propRand()*2.2; const x=c.x+Math.cos(a)*r; const z=c.z+Math.sin(a)*r; const obj=make(i,x,z); scene.add(obj); registerDecor(obj, 45); }
    };
    addProps('pradera', 10, (_i,x,z)=>{ const f=new THREE.Mesh(new THREE.SphereGeometry(0.08,6,6), new THREE.MeshStandardMaterial({color: propRand()>0.5?0xffd36a:0xffffff, roughness:0.9})); f.position.set(x,terrainHeight(x,z)+0.08,z); return f; });
    addProps('pradera2', 10, (_i,x,z)=>{ const f=new THREE.Mesh(new THREE.ConeGeometry(0.05,0.28,4), new THREE.MeshStandardMaterial({color:0x8ecf5a, roughness:1})); f.position.set(x,terrainHeight(x,z)+0.14,z); return f; });
    addProps('bosque', 8, (_i,x,z)=>{ const m=new THREE.Mesh(new THREE.SphereGeometry(0.09,7,6), new THREE.MeshStandardMaterial({color:0xc95a5a, roughness:0.95})); m.position.set(x,terrainHeight(x,z)+0.07,z); m.scale.y=0.7; return m; });
    addProps('bosque2', 8, (_i,x,z)=>{ const log=new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.09,0.6,6), trunkMat); log.rotation.z=Math.PI/2; log.position.set(x,terrainHeight(x,z)+0.09,z); return log; });
    addProps('rio', 10, (_i,x,z)=>{ const reed=new THREE.Mesh(new THREE.CylinderGeometry(0.015,0.02,0.5,5), new THREE.MeshStandardMaterial({color:0x6f9a4a, roughness:1})); reed.position.set(x,terrainHeight(x,z)+0.25,z); return reed; });
    addProps('rio2', 10, (_i,x,z)=>{ const reed=new THREE.Mesh(new THREE.CylinderGeometry(0.015,0.02,0.45,5), new THREE.MeshStandardMaterial({color:0x7aaa55, roughness:1})); reed.position.set(x,terrainHeight(x,z)+0.22,z); return reed; });
    addProps('cueva', 7, (_i,x,z)=>{ const c=new THREE.Mesh(new THREE.OctahedronGeometry(0.12,0), new THREE.MeshStandardMaterial({color:0x8fd3ff, roughness:0.2, metalness:0.1, emissive:0x254a66, emissiveIntensity:0.25})); c.position.set(x,terrainHeight(x,z)+0.16,z); return c; });
    addProps('cueva2', 7, (_i,x,z)=>{ const c=new THREE.Mesh(new THREE.OctahedronGeometry(0.1,0), new THREE.MeshStandardMaterial({color:0xb9a7ff, roughness:0.25, metalness:0.1, emissive:0x2a1f44, emissiveIntensity:0.2})); c.position.set(x,terrainHeight(x,z)+0.15,z); return c; });
    addProps('mercado', 6, (_i,x,z)=>{ const crate=new THREE.Mesh(new THREE.BoxGeometry(0.28,0.22,0.28), new THREE.MeshStandardMaterial({color:0xb07a4a, roughness:0.95})); crate.position.set(x,terrainHeight(x,z)+0.11,z); crate.rotation.y=propRand()*Math.PI; return crate; });
    addProps('aldea', 6, (_i,x,z)=>{ const lamp=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.03,0.5,6), new THREE.MeshStandardMaterial({color:0x6a5a4a, roughness:1})); lamp.position.set(x,terrainHeight(x,z)+0.25,z); return lamp; });
    addProps('aldea2', 6, (_i,x,z)=>{ const barrel=new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.14,0.28,8), new THREE.MeshStandardMaterial({color:0x8a623f, roughness:0.95})); barrel.position.set(x,terrainHeight(x,z)+0.14,z); return barrel; });
    addProps('escuela', 5, (_i,x,z)=>{ const bench=new THREE.Mesh(new THREE.BoxGeometry(0.45,0.08,0.18), new THREE.MeshStandardMaterial({color:0x8a6a4a, roughness:0.9})); bench.position.set(x,terrainHeight(x,z)+0.12,z); return bench; });
    addProps('caza', 8, (_i,x,z)=>{ const bone=new THREE.Mesh(new THREE.CylinderGeometry(0.02,0.02,0.28,5), new THREE.MeshStandardMaterial({color:0xded8c8, roughness:0.9})); bone.rotation.z=Math.PI/2; bone.rotation.y=propRand()*Math.PI; bone.position.set(x,terrainHeight(x,z)+0.05,z); return bone; });
    addProps('caza2', 8, (_i,x,z)=>{ const stake=new THREE.Mesh(new THREE.ConeGeometry(0.05,0.35,5), trunkMat); stake.position.set(x,terrainHeight(x,z)+0.17,z); return stake; });
    // Ríos, lagos y humedales: agua que sigue el relieve.
    const rio = LOCATION_VECTOR.rio;
    const rio2 = LOCATION_VECTOR.rio2;
    const bosque2 = LOCATION_VECTOR.bosque2;
    addRiver(
      scene,
      [
        [rio2.x, rio2.z],
        [bosque2.x + 0.8, bosque2.z + 1.2],
        [(bosque2.x + rio.x) / 2 - 0.4, (bosque2.z + rio.z) / 2 + 1.0],
        [rio.x - 0.8, rio.z + 0.8],
        [rio.x, rio.z],
      ],
      0.62,
      waterMat,
    );
    addRiver(
      scene,
      [
        [rio.x, rio.z],
        [rio.x + 2.4, rio.z - 1.8],
        [rio.x + 5.0, rio.z - 2.4],
      ],
      0.4,
      waterMat,
    );
    addLake(scene, rio2.x + 1.0, rio2.z - 1.2, 1.1, waterMat);
    addLake(scene, rio.x - 1.4, rio.z + 1.2, 0.72, waterMat);
    addLake(scene, (rio2.x + bosque2.x) / 2 - 1.0, (rio2.z + bosque2.z) / 2, 0.55, waterMat);
    // Juncos en las dos orillas y humedales.
    for (const [loc, count] of [['rio', 10], ['rio2', 8]] as [LocationId, number][]) {
      const shore = LOCATION_VECTOR[loc];
      for (let i = 0; i < count; i++) {
        const a = i * 1.9 + decorRand() * 0.4;
        const reed = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.65, 4), leafMat);
        const wx = shore.x + Math.cos(a) * (1.6 + decorRand() * 0.4);
        const wz = shore.z + Math.sin(a) * (1.6 + decorRand() * 0.4);
        reed.position.set(wx, terrainHeight(wx, wz) + 0.32, wz);
        scene.add(reed);
        registerDecor(reed, 30);
      }
    }
    // Montañas lejanas como telón de fondo rectangular (fuera del área jugable).
    const mountainRand = seededRandom(world.seed ^ 0x77dd);
    const mountainSpots: Array<[number, number]> = [];
    for (let i = 0; i < 10; i++) mountainSpots.push([-36 + i * 8.0, -28.5 - mountainRand() * 2.2]);
    for (let i = 0; i < 10; i++) mountainSpots.push([-36 + i * 8.0,  28.5 + mountainRand() * 2.2]);
    for (let i = 0; i < 6; i++) mountainSpots.push([-37.5 - mountainRand() * 2.2, -22 + i * 9]);
    for (let i = 0; i < 6; i++) mountainSpots.push([ 37.5 + mountainRand() * 2.2, -22 + i * 9]);
    for (const [mx, mz] of mountainSpots) {
      addMountain(
        scene,
        mx + (mountainRand() - 0.5) * 1.5,
        mz + (mountainRand() - 0.5) * 1.5,
        4.0 + mountainRand() * 3.2,
        1.8 + mountainRand() * 1.1,
        mountainMat,
        snowMat,
      );
    }

    const locationGroups = new Map<LocationId, THREE.Group>();
    const locationPickables: THREE.Object3D[] = [];
    for (const loc of Object.values(LOCATIONS)) {
      const pos = LOCATION_VECTOR[loc.id];
      const group = new THREE.Group();
      group.position.set(pos.x, terrainHeight(pos.x, pos.z) + 0.02, pos.z);
      const color = new THREE.Color(loc.color);
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.45, 1.65, 0.12, 10),
        new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true }),
      );
      base.position.y = 0.06;
      base.receiveShadow = true;
      base.userData.locationId = loc.id;
      group.add(base);
      locationPickables.push(base);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.7, 2.05, 20),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.08;
      group.add(ring);
      if (loc.id === 'rio' || loc.id === 'rio2') {
        const water = new THREE.Mesh(
          new THREE.CircleGeometry(1.7, 24),
          new THREE.MeshStandardMaterial({ color: 0x3d8fb0, transparent: true, opacity: 0.58, roughness: 0.2, metalness: 0.1 }),
        );
        water.rotation.x = -Math.PI / 2;
        water.position.y = 0.2;
        group.add(water);
      }
      const marker = new THREE.Mesh(
        new THREE.ConeGeometry(0.17, 0.75, 6),
        new THREE.MeshStandardMaterial({ color: 0xffd479, emissive: 0x3a2a08, flatShading: true }),
      );
      marker.position.y = 0.48;
      marker.castShadow = true;
      marker.userData.locationId = loc.id;
      group.add(marker);
      locationPickables.push(marker);
      group.userData.marker = marker;
      group.add(makeLabel(loc.nombre));
      scene.add(group);
      locationGroups.set(loc.id, group);
    }

    const animalsGroup = new THREE.Group();
    scene.add(animalsGroup);
    const obstacles: Obstacle[] = [...SCENE_FENCE_OBSTACLES];
    // Instancing para animales lejanos: un mesh por especie.
    const farGeometry = new THREE.SphereGeometry(0.22, 6, 6);
    const instancedBySpecies = new Map<SpeciesId, THREE.InstancedMesh>();
    for (const sp of SPECIES_LIST) {
      const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(sp.color), roughness: 0.9 });
      const mesh = new THREE.InstancedMesh(farGeometry, mat, 2000);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.frustumCulled = true;
      scene.add(mesh);
      instancedBySpecies.set(sp.id, mesh);
    }
    const views = new Map<string, AnimalView>();
    const targets = new Map<string, THREE.Vector3>();
    const speeds = new Map<string, number>();
    const dying = new Map<string, { started: number; clip: boolean; side: number }>();
    const DEATH_FALL_MS = 1200;
    const DEATH_FADE_MS = 600;
    const DEATH_TOTAL_MS = DEATH_FALL_MS + DEATH_FADE_MS;
    const assets = createAnimalAssets();
    const modelLoader = new AnimalModelLoader();
    let animalShadows = true;
    let stats: {
      drawCalls: number;
      visibleAnimals: number;
      totalAnimals: number;
      modelsLoaded: number;
      lods: [number, number, number, number];
      frameMsAvg: number;
      frameMsP95: number;
      frameMsMax: number;
    } = { drawCalls: 0, visibleAnimals: 0, totalAnimals: 0, modelsLoaded: 0, lods: [0, 0, 0, 0], frameMsAvg: 0, frameMsP95: 0, frameMsMax: 0 };

    // Una carga por especie; los animales creados después reutilizan el clon.
    const attachModel = async (view: AnimalView, animal: Animal, desiredKey: string) => {
      view.modelKey = desiredKey;
      view.modelPending = desiredKey;
      try {
        for (const url of modelUrlsFor(animal)) {
          const instance = await modelLoader.instantiate(url);
          if (!instance) continue;
          if (views.get(view.animalId) !== view) return;
          if (view.modelPending !== desiredKey) return; // otra variante tomó el relevo
          attachAnimalModel(view, animal, instance);
          return;
        }
      } finally {
        if (view.modelPending === desiredKey) view.modelPending = null;
      }
    };
    for (const species of Object.values(SPECIES)) {
      if (species.visual.model) void modelLoader.load(species.visual.model);
    }

    const sync = (nextWorld: World, nextSelectedId: string | null, nextSelectedLocation: LocationId) => {
      const night = nextWorld.minuto >= 20 * 60 || nextWorld.minuto < 6 * 60;
      const climate = nextWorld.reglas.clima;
      const cat = nextWorld.catastrofe?.tipo;
      const sky = cat === 'incendio' ? 0x2a1008 : cat === 'tormenta' ? 0x101820 : cat === 'sequia' ? 0x2a2a18 : night ? 0x050a18 : climate === 'lluvia' ? 0x1a2a3a : climate === 'sequia' ? 0x2a2a18 : 0x0c1220;
      scene.background = new THREE.Color(sky);
      if (scene.fog && scene.fog instanceof THREE.Fog) {
        scene.fog.color = new THREE.Color(sky);
        scene.fog.near = climate === 'lluvia' ? 24 : 34;
        scene.fog.far = climate === 'lluvia' ? 68 : 92;
      }
      sun.intensity = night ? 0.35 : climate === 'sequia' ? 1.25 : 1.05;
      sun.color = new THREE.Color(night ? 0x6688cc : climate === 'frio' ? 0xccddff : 0xfff1d6);
      if (weather) {
        weather.visible = climate === 'lluvia' || climate === 'frio' || nextWorld.catastrofe?.tipo === 'tormenta';
        const material = weather.material as THREE.PointsMaterial;
        material.color = new THREE.Color(climate === 'frio' ? 0xffffff : 0x88bbff);
        material.size = climate === 'frio' ? 0.12 : 0.08;
      }
      const alive = new Set(nextWorld.animales.filter((a) => a.viva).map((a) => a.id));
      for (const [id, view] of views) {
        if (alive.has(id)) continue;
        // Primero se reproduce la caída/desvanecimiento; la vista se retira
        // en el bucle de render cuando termina la secuencia.
        if (!dying.has(id)) {
          const animal = view.group.userData.animal as Animal | undefined;
          const clip = animal ? startAnimalDeath(view, animal) : false;
          dying.set(id, {
            started: performance.now(),
            clip,
            side: hash(id) > 0.5 ? 1 : -1,
          });
        }
      }
      const counts = new Map<LocationId, number>();
      for (const animal of nextWorld.animales) {
        if (!animal.viva) continue;
        const index = counts.get(animal.ubicacion) ?? 0;
        counts.set(animal.ubicacion, index + 1);
        let view = views.get(animal.id);
        if (!view) {
          view = createAnimalView(animal, assets);
          // Resuelve el punto de aparición antes del primer frame: evita que una
          // cría o un animal nuevo nazca dentro de un árbol/roca.
          const spawn = resolveSceneStep(view.group.position, [], obstacles);
          view.group.position.x = spawn.x;
          view.group.position.z = spawn.z;
          views.set(animal.id, view);
          animalsGroup.add(view.group);
          void attachModel(view, animal, modelKeyFor(animal));
        } else {
          // La etapa o la salud cambió: cambia a la variante de modelo adecuada.
          const desired = modelKeyFor(animal);
          if (view.modelKey !== desired && view.modelPending !== desired) {
            void attachModel(view, animal, desired);
          }
        }
        targets.set(animal.id, animalPosition(animal, index));
        speeds.set(animal.id, (1.1 + (animal.genes.velocidad / 100) * 1.5) * (animal.stage === 'cria' ? 0.65 : 1));
        view.group.userData.animal = animal;
        view.procedural.parts.ring.visible = animal.id === nextSelectedId;
      }
      for (const [id, group] of locationGroups) {
        const marker = group.userData.marker as THREE.Mesh | undefined;
        if (marker) {
          const active = id === nextSelectedLocation;
          marker.scale.setScalar(active ? 1.45 : 1);
          const material = marker.material as THREE.MeshStandardMaterial;
          material.emissiveIntensity = active ? 2 : 1;
        }
      }
      // Con muchas mascotas se desactivan sombras dinámicas para sostener FPS.
      sun.castShadow = nextWorld.animales.length <= 60;
    };

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let dragging = false;
    const flyKeys = new Set<string>();
    const onPointerDown = (event: PointerEvent) => {
      downX = event.clientX;
      downY = event.clientY;
      dragging = true;
      if (libreRef.current) {
        camera.rotation.order = 'YXZ';
        renderer.domElement.style.cursor = 'grabbing';
      }
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!libreRef.current || !dragging) return;
      camera.rotation.y -= event.movementX * 0.0025;
      camera.rotation.x = Math.max(-1.2, Math.min(1.2, camera.rotation.x - event.movementY * 0.0025));
    };
    const onPointerUp = (event: PointerEvent) => {
      dragging = false;
      renderer.domElement.style.cursor = '';
      if (Math.hypot(event.clientX - downX, event.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const animalHits = raycaster.intersectObjects(animalsGroup.children, true);
      const hitId = animalHits.map((hit) => findAnimalId(hit.object)).find((id): id is string => id !== null);
      if (hitId) {
        const view = views.get(hitId);
        const species = view?.species ?? 'conejo';
        if (soundEnabledRef.current) playSpeciesSound(species);
        onSelectRef.current(hitId);
        return;
      }
      const locationHits = raycaster.intersectObjects(locationPickables, false);
      const locationId = locationHits[0]?.object.userData.locationId as LocationId | undefined;
      if (locationId) onSelectLocationRef.current(locationId);
      else onSelectRef.current(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (!libreRef.current) return;
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) return;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ShiftLeft'].includes(event.code)) flyKeys.add(event.code);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      flyKeys.delete(event.code);
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const resize = () => {
      const width = container.clientWidth;
      const height = Math.max(360, container.clientHeight);
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();

    let frame = 0;
    const clock = new THREE.Clock();
    let decorTick = -1;
    const flyForward = new THREE.Vector3();
    const flyRight = new THREE.Vector3();
    const flyUp = new THREE.Vector3(0, 1, 0);
    const flyLook = new THREE.Vector3();
    let wasLibre = false;
    let frameCount = 0;
    let fpsStart = performance.now();
    let fpsFrames = 0;
    let lastFps = 60;
    let frameMsSamples: number[] = [];
    let lastFrameAt = performance.now();
    // Colisionadores de objetos estáticos (árboles, rocas, construcciones, postes).
    scene.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      if (mesh === ground || animalsGroup.children.includes(mesh)) return;
      if (mesh.parent === animalsGroup || animalsGroup.children.some((c)=>c===mesh.parent || c===mesh.parent?.parent)) return;
      const geo: any = (mesh.geometry as any);
      const type = geo?.type as string | undefined;
      if (!type) return;
      // Evitar terreno/caminos/nubes/césped plano
      if (type === 'PlaneGeometry' || type === 'RingGeometry' || type === 'CircleGeometry') return;
      if (type === 'SphereGeometry') {
        // nubes grandes lejos/arriba: ignorar
        const wp = new THREE.Vector3(); mesh.getWorldPosition(wp);
        if (wp.y > 8 || (geo.parameters?.radius ?? 0) > 2.5) return;
      }
      const wp = new THREE.Vector3(); mesh.getWorldPosition(wp);
      if (Math.abs(wp.x) > 45 || Math.abs(wp.z) > 38) return;
      // filtrar suelo y decor plano
      const r = (geo.boundingSphere?.radius ?? (geo.computeBoundingSphere(), geo.boundingSphere?.radius) ?? 0);
      if (r < 0.15 || r > 4.5) return;
      if (wp.y > 6) return;
      // no añadir la base de localización grande ni aros
      if (type === 'CylinderGeometry' && (geo.parameters?.radiusTop ?? 0) > 1.2) return;
      // radio de colisión reducido
      const cr = Math.max(0.25, Math.min(1.6, r * 0.55));
      obstacles.push({ x: wp.x, z: wp.z, r: cr });
    });

    // Hook de depuración para smoke tests E2E (Playwright).
    const debugApi = {
      ready: true,
      getPositions: () => Array.from(views.values()).map((v) => ({ x: v.group.position.x, z: v.group.position.z })),
      getObstacleCount: () => obstacles.length,
      getBounds: () => ({ minX: -32.6, maxX: 32.6, minZ: -24.6, maxZ: 24.6 }),
      checkPenetrations: (radius = 0.45) => {
        let penetraciones = 0;
        for (const view of views.values()) {
          const x = view.group.position.x;
          const z = view.group.position.z;
          for (const ob of obstacles) {
            if ((ob as any).kind === 'box') {
              const b = ob as any;
              const cx = Math.max(b.x - b.hw, Math.min(b.x + b.hw, x));
              const cz = Math.max(b.z - b.hd, Math.min(b.z + b.hd, z));
              if (Math.hypot(x - cx, z - cz) < radius) penetraciones++;
            } else {
              const c = ob as any;
              if (Math.hypot(x - c.x, z - c.z) < c.r + radius) penetraciones++;
            }
          }
        }
        return penetraciones;
      },
      getPenetrationDetails: (radius = 0.45) => {
        const out: Array<{ id: string; x: number; z: number; obstacle: unknown; dist: number }> = [];
        for (const [id, view] of views) {
          const x = view.group.position.x;
          const z = view.group.position.z;
          for (const ob of obstacles) {
            if ((ob as any).kind === 'box') {
              const b = ob as any;
              const cx = Math.max(b.x - b.hw, Math.min(b.x + b.hw, x));
              const cz = Math.max(b.z - b.hd, Math.min(b.z + b.hd, z));
              const dist = Math.hypot(x - cx, z - cz);
              if (dist < radius) out.push({ id, x, z, obstacle: ob, dist });
            } else {
              const c = ob as any;
              const dist = Math.hypot(x - c.x, z - c.z) - c.r;
              if (dist < radius) out.push({ id, x, z, obstacle: ob, dist });
            }
          }
        }
        return out;
      },
    };
    (window as unknown as { __tamaScene?: typeof debugApi }).__tamaScene = debugApi;

    const animate = () => {
      frame = requestAnimationFrame(animate);
      frameCount += 1;
      const nowFrame = performance.now();
      const frameMs = nowFrame - lastFrameAt;
      lastFrameAt = nowFrame;
      if (frameCount > 1 && Number.isFinite(frameMs) && frameMs >= 0) frameMsSamples.push(frameMs);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      cloudGroup.position.x = Math.sin(t * 0.015) * 2.2;
      cloudGroup.children.forEach((puff, i) => {
        puff.position.y += Math.sin(t * 0.2 + i) * 0.0008;
      });
      // Streaming de decorado: lo pequeño se oculta con la distancia.
      if (t - decorTick > 0.4) {
        decorTick = t;
        for (const item of decor) {
          item.object.visible = camera.position.distanceTo(item.object.position) < item.maxDistance;
        }
      }
      const lodCounts: [number, number, number, number] = [0, 0, 0, 0];
      const instanceCounters = new Map<SpeciesId, number>();
      for (const sp of SPECIES_LIST) instanceCounters.set(sp.id, 0);
      for (const [id, view] of views) {
        const death = dying.get(id);
        if (death) {
          const elapsed = performance.now() - death.started;
          const groundY = terrainHeight(view.group.position.x, view.group.position.z);
          updateAnimalDeath(view, elapsed, DEATH_FALL_MS, DEATH_FADE_MS, death.clip, death.side, groundY);
          if (view.model) view.model.animator.update(dt);
          if (elapsed >= DEATH_TOTAL_MS) {
            animalsGroup.remove(view.group);
            disposeAnimalView(view);
            views.delete(id);
            targets.delete(id);
            speeds.delete(id);
            dying.delete(id);
          }
          continue;
        }
        const animal = view.group.userData.animal as Animal | undefined;
        const target = targets.get(id);
        if (!animal || !target) continue;
        const group = view.group;
        const dx = target.x - group.position.x;
        const dz = target.z - group.position.z;
        const dist = Math.hypot(dx, dz);
        const moving = dist > 0.04;
        if (moving) {
          const step = Math.min(dist, (speeds.get(id) ?? 1.5) * dt);
          group.position.x += (dx / dist) * step;
          group.position.z += (dz / dist) * step;
          const desired = Math.atan2(dx, dz);
          let delta = desired - group.rotation.y;
          while (delta > Math.PI) delta -= Math.PI * 2;
          while (delta < -Math.PI) delta += Math.PI * 2;
          group.rotation.y += delta * Math.min(1, dt * 10);
        }
        // Colisión estable (misma función usada por tests de integración).
        const others: Array<{x:number;z:number}> = [];
        for (const [otherId, other] of views) {
          if (otherId === id || dying.has(otherId)) continue;
          others.push({ x: other.group.position.x, z: other.group.position.z });
        }
        const solved = resolveSceneStep(group.position, others, obstacles);
        group.position.x = solved.x;
        group.position.z = solved.z;
        const bob = moving ? Math.abs(Math.sin(t * 9 + hash(id) * 6)) * 0.085 : Math.sin(t * 1.4 + hash(id) * 6) * 0.022;
        group.position.y = terrainHeight(group.position.x, group.position.z) + 0.32 + bob;
        // LOD por distancia 3D. Seleccionados y seguidos siempre en LOD 0.
        const distance = camera.position.distanceTo(group.position);
        const pinned = id === followIdRef.current || id === selectedIdRef.current;
        const level = animalLodLevel(distance, pinned);
        applyAnimalLod(view, level, false, animalShadows);
        lodCounts[level] += 1;
        // Instancing para animales lejanos: oculta el GLB y usa un mesh instanciado.
        if (level === 2) {
          group.visible = false;
          const mesh = instancedBySpecies.get(animal.especie);
          const idx = instanceCounters.get(animal.especie) ?? 0;
          if (mesh) {
            const m = new THREE.Matrix4();
            m.compose(group.position, group.quaternion, new THREE.Vector3(1, 1, 1));
            mesh.setMatrixAt(idx, m);
            instanceCounters.set(animal.especie, idx + 1);
          }
          continue;
        }
        group.visible = true;
        if (!group.visible) continue;
        view.procedural.parts.shadow.scale.setScalar(moving ? 0.82 : 1);
        // Limita la actualización de animación a un frame de cada dos para
        // animales no seleccionados, para mejorar el rendimiento.
        const animateThisFrame = pinned || (frameCount % 2 === 0);
        updateAnimalView(view, animal, moving, t, animateThisFrame ? dt : 0);
      }
      // Actualiza los meshes instanciados de animales lejanos.
      for (const sp of SPECIES_LIST) {
        const mesh = instancedBySpecies.get(sp.id);
        if (!mesh) continue;
        const c = instanceCounters.get(sp.id) ?? 0;
        mesh.count = c;
        if (c > 0) mesh.instanceMatrix.needsUpdate = true;
      }
      if (libreRef.current) {
        const speed = (flyKeys.has('ShiftLeft') ? 10 : 4.5) * dt;
        camera.getWorldDirection(flyForward);
        flyForward.y = 0;
        if (flyForward.lengthSq() < 0.001) flyForward.set(0, 0, -1);
        flyForward.normalize();
        flyRight.crossVectors(flyForward, flyUp).normalize();
        if (flyKeys.has('KeyW')) camera.position.addScaledVector(flyForward, speed);
        if (flyKeys.has('KeyS')) camera.position.addScaledVector(flyForward, -speed);
        if (flyKeys.has('KeyD')) camera.position.addScaledVector(flyRight, speed);
        if (flyKeys.has('KeyA')) camera.position.addScaledVector(flyRight, -speed);
        if (flyKeys.has('KeyE')) camera.position.y += speed;
        if (flyKeys.has('KeyQ')) camera.position.y -= speed;
      }
      const followTargetId = followIdRef.current;
      if (followTargetId) {
        const followed = views.get(followTargetId)?.group;
        if (followed) {
          const focus = new THREE.Vector3(followed.position.x, 0.4, followed.position.z);
          controls.target.lerp(focus, 0.08);
          const desiredCamera = focus.clone().add(new THREE.Vector3(0, 11, 13));
          camera.position.lerp(desiredCamera, 0.05);
        }
      }
      if (weather?.visible) {
        const positions = weather.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < positions.count; i++) {
          let y = positions.getY(i) - 0.12;
          if (y < 0) y = 18;
          positions.setY(i, y);
        }
        positions.needsUpdate = true;
      }
      if (wasLibre && !libreRef.current) {
        camera.getWorldDirection(flyLook);
        controls.target.copy(camera.position).addScaledVector(flyLook, 10);
      }
      wasLibre = libreRef.current;
      controls.enabled = !libreRef.current;
      if (!libreRef.current) {
        controls.autoRotate = cineRef.current && !followIdRef.current;
        controls.update();
      }
      // Colisión simple de cámara con el terreno: nunca atraviesa el suelo.
      const ground = terrainHeight(camera.position.x, camera.position.z);
      if (camera.position.y < ground + 1.2) camera.position.y = ground + 1.2;
      renderer.render(scene, camera);

      fpsFrames += 1;
      const now = performance.now();
      if (now - fpsStart >= 1000) {
        lastFps = Math.round((fpsFrames * 1000) / (now - fpsStart));
        onFpsRef.current?.(lastFps);
        let visibleAnimals = 0;
        let modelsLoaded = 0;
        for (const view of views.values()) {
          if (view.group.visible) visibleAnimals += 1;
          if (view.model) modelsLoaded += 1;
        }
        const sortedMs = [...frameMsSamples].sort((a, b) => a - b);
        const frameMsAvg = sortedMs.length ? sortedMs.reduce((s, v) => s + v, 0) / sortedMs.length : 0;
        const frameMsP95 = sortedMs.length ? sortedMs[Math.min(sortedMs.length - 1, Math.floor(sortedMs.length * 0.95))] : 0;
        const frameMsMax = sortedMs.length ? sortedMs[sortedMs.length - 1] : 0;
        stats = {
          drawCalls: renderer.info.render.calls,
          visibleAnimals,
          totalAnimals: views.size,
          modelsLoaded,
          lods: [...lodCounts] as [number, number, number, number],
          frameMsAvg,
          frameMsP95,
          frameMsMax,
        };
        onStatsRef.current?.(stats);
        frameMsSamples = [];
        // Presupuesto: con muchas llamadas se quitan las sombras de animales,
        // pero el terreno y los edificios conservan las suyas.
        if (stats.drawCalls > 500) animalShadows = false;
        // Calidad adaptativa: baja la resolución interna si cuesta mantener 60.
        if (lastFps < 48 && pixelRatio > 1) {
          pixelRatio = Math.max(1, pixelRatio - 0.25);
          renderer.setPixelRatio(pixelRatio);
        } else if (lastFps > 58 && pixelRatio < maxPixelRatio) {
          pixelRatio = Math.min(maxPixelRatio, pixelRatio + 0.25);
          renderer.setPixelRatio(pixelRatio);
        }
        fpsFrames = 0;
        fpsStart = now;
      }
    };
    animate();

    const dispose = () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      controls.dispose();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose?.();
        const material = mesh.material;
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else material?.dispose?.();
        const sprite = obj as THREE.Sprite;
        if (sprite.isSprite) sprite.material.map?.dispose();
      });
      for (const view of views.values()) disposeAnimalView(view);
      views.clear();
      disposeProceduralAssets(assets);
      modelLoader.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
    handleRef.current = { sync, dispose };

    return () => {
      handleRef.current?.dispose();
      handleRef.current = null;
    };
  }, [world.seed]);

  useEffect(() => {
    handleRef.current?.sync(world, selectedId, selectedLocation);
  }, [world, selectedId, selectedLocation]);

  return <div ref={containerRef} className="world-3d" aria-label="Vista 3D del mundo" />;
}
