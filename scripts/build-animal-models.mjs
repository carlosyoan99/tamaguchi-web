/**
 * Genera modelos GLB procedurales (con animaciones) para las especies.
 * No depende de assets externos: la geometría se crea con Three.js y se
 * exporta con GLTFExporter, para que el juego pueda cargar .glb reales.
 *
 * Uso: node scripts/build-animal-models.mjs
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

// Node polyfill for GLTFExporter
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class {
    constructor() { this.onloadend = null; this.result = null; this.error = null; }
    readAsArrayBuffer(blob) { blob.arrayBuffer().then((ab) => { this.result = ab; this.onloadend?.(); }).catch((e)=>{this.error=e; this.onloadend?.();}); }
    readAsDataURL(blob) { blob.arrayBuffer().then((ab) => { this.result = 'data:application/octet-stream;base64,' + Buffer.from(ab).toString('base64'); this.onloadend?.(); }).catch((e)=>{this.error=e; this.onloadend?.();}); }
  };
}

const OUT_DIR = resolve('public/assets/animals');

const SPECIES_MODELS = {
  conejo: {
    bodyColor: 0xc9b79c,
    accentColor: 0xe8dcc8,
    legColor: 0x8f7d66,
    bellyColor: 0xf2eadc,
    snoutColor: 0xf0e6d8,
    noseColor: 0xe8a0a0,
    scale: 0.8,
    locomotion: 'ground',
    body: [0.36, 0.28, 0.46],
    head: [0.22, 0.2, 0.22],
    ear: { width: 0.07, height: 0.34, offset: 0.1 },
    tail: { r: 0.1, len: 0.1 },
    legLength: 0.22,
    eye: { x: 0.085, y: 0.04, z: 0.1, r: 0.028 },
    nose: { y: -0.02, z: 0.22, r: 0.03 },
    snout: { sx: 0.11, sy: 0.09, sz: 0.12, y: -0.05, z: 0.16 },
  },
  lobo: {
    bodyColor: 0x7d8794,
    accentColor: 0x9aa4b0,
    legColor: 0x4f5863,
    bellyColor: 0xc2c9d1,
    snoutColor: 0xb3bcc7,
    noseColor: 0x1f2328,
    scale: 1,
    locomotion: 'ground',
    body: [0.42, 0.34, 0.66],
    head: [0.24, 0.22, 0.24],
    ear: { width: 0.09, height: 0.2, offset: 0.09 },
    tail: { r: 0.07, len: 0.34 },
    legLength: 0.34,
    eye: { x: 0.085, y: 0.04, z: 0.11, r: 0.028, color: 0xf2d35c },
    nose: { y: -0.03, z: 0.27, r: 0.034 },
    snout: { sx: 0.12, sy: 0.1, sz: 0.2, y: -0.06, z: 0.2 },
    mane: true,
  },
  ciervo: {
    bodyColor: 0xb58b5a,
    accentColor: 0xd8b98c,
    legColor: 0x7a5a3a,
    bellyColor: 0xeadbc4,
    snoutColor: 0xdcc6a3,
    noseColor: 0x2f2620,
    scale: 1.15,
    locomotion: 'ground',
    body: [0.38, 0.32, 0.64],
    head: [0.22, 0.21, 0.24],
    ear: { width: 0.08, height: 0.24, offset: 0.12 },
    tail: { r: 0.07, len: 0.12 },
    legLength: 0.46,
    eye: { x: 0.08, y: 0.04, z: 0.11, r: 0.026 },
    nose: { y: -0.03, z: 0.25, r: 0.03 },
    snout: { sx: 0.1, sy: 0.09, sz: 0.2, y: -0.06, z: 0.2 },
    antlers: true,
  },
  zorro: {
    bodyColor: 0xd36f2f,
    accentColor: 0xe7a05a,
    legColor: 0x3a2e28,
    bellyColor: 0xf5ecd8,
    snoutColor: 0xf5ecd8,
    noseColor: 0x1f1a18,
    scale: 1,
    locomotion: 'ground',
    body: [0.36, 0.28, 0.58],
    head: [0.21, 0.19, 0.22],
    ear: { width: 0.085, height: 0.24, offset: 0.085 },
    tail: { r: 0.1, len: 0.42, tipColor: 0xf5ecd8 },
    legLength: 0.28,
    eye: { x: 0.075, y: 0.04, z: 0.1, r: 0.024 },
    nose: { y: -0.03, z: 0.24, r: 0.028 },
    snout: { sx: 0.1, sy: 0.08, sz: 0.2, y: -0.06, z: 0.18 },
  },
  castor: {
    bodyColor: 0x7a563b,
    accentColor: 0x9a7558,
    legColor: 0x5a3f2b,
    bellyColor: 0xc9ad8a,
    snoutColor: 0xb58f6a,
    noseColor: 0x2e2520,
    scale: 1,
    locomotion: 'ground',
    body: [0.42, 0.32, 0.56],
    head: [0.24, 0.2, 0.22],
    ear: { width: 0.05, height: 0.1, offset: 0.12 },
    tail: { r: 0.14, len: 0.34, flat: true, color: 0x5a422d },
    legLength: 0.16,
    eye: { x: 0.09, y: 0.04, z: 0.1, r: 0.024 },
    nose: { y: -0.02, z: 0.22, r: 0.032 },
    snout: { sx: 0.14, sy: 0.1, sz: 0.14, y: -0.05, z: 0.16 },
    teeth: true,
  },
  buho: {
    bodyColor: 0x8a7864,
    accentColor: 0xb6a48a,
    legColor: 0xc9a84a,
    bellyColor: 0xd9ccb8,
    snoutColor: 0xd9ccb8,
    noseColor: 0xe0a82a,
    scale: 1,
    locomotion: 'fly',
    body: [0.34, 0.38, 0.3],
    head: [0.24, 0.24, 0.22],
    ear: { width: 0.06, height: 0.16, offset: 0.1, tuft: true },
    tail: { r: 0.1, len: 0.2 },
    legLength: 0.1,
    eye: { x: 0.08, y: 0.02, z: 0.1, r: 0.045, color: 0xf2cc33, pupil: 0.02 },
    nose: { y: -0.05, z: 0.2, r: 0.03, beak: true },
    wings: true,
  },
  mapache: {
    bodyColor: 0x8e8f8a,
    accentColor: 0xb7b8b2,
    legColor: 0x4b4b4a,
    bellyColor: 0xd4d3cc,
    snoutColor: 0xc9c8c2,
    noseColor: 0x222222,
    scale: 1,
    locomotion: 'ground',
    body: [0.36, 0.28, 0.56],
    head: [0.22, 0.2, 0.22],
    ear: { width: 0.07, height: 0.14, offset: 0.1 },
    tail: { r: 0.08, len: 0.4, rings: [0x8e8f8a, 0x4b4b4a, 0x8e8f8a, 0x4b4b4a] },
    legLength: 0.22,
    eye: { x: 0.08, y: 0.03, z: 0.1, r: 0.024 },
    nose: { y: -0.03, z: 0.22, r: 0.03 },
    snout: { sx: 0.1, sy: 0.08, sz: 0.16, y: -0.06, z: 0.17 },
    mask: true,
  },
  oso: {
    bodyColor: 0x6a4a35,
    accentColor: 0x8a654a,
    legColor: 0x4f3728,
    bellyColor: 0xa07a5a,
    snoutColor: 0xb08a68,
    noseColor: 0x2a211c,
    scale: 1,
    locomotion: 'ground',
    body: [0.52, 0.44, 0.6],
    head: [0.3, 0.28, 0.26],
    ear: { width: 0.09, height: 0.1, offset: 0.16, round: true },
    tail: { r: 0.07, len: 0.08 },
    legLength: 0.24,
    eye: { x: 0.1, y: 0.05, z: 0.12, r: 0.03 },
    nose: { y: -0.04, z: 0.28, r: 0.042 },
    snout: { sx: 0.16, sy: 0.13, sz: 0.18, y: -0.08, z: 0.2 },
  },
};

function makeMaterial(color, roughness = 0.8) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02, flatShading: true });
}

function mesh(geometry, material, name, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  const m = new THREE.Mesh(geometry, material);
  m.name = name;
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  m.scale.set(scale[0], scale[1], scale[2]);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function group(name, pos = [0, 0, 0]) {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(pos[0], pos[1], pos[2]);
  return g;
}

function buildAnimal(config) {
  const root = group('root');
  const bodyMat = makeMaterial(config.bodyColor);
  const accentMat = makeMaterial(config.accentColor, 0.75);
  const legMat = makeMaterial(config.legColor, 0.9);
  const bellyMat = makeMaterial(config.bellyColor || config.accentColor, 0.85);
  const snoutMat = makeMaterial(config.snoutColor || config.accentColor, 0.8);
  const noseMat = makeMaterial(config.noseColor || 0x222222, 0.5);
  const whiteMat = makeMaterial(0xf7f4ef, 0.55);
  const pupilMat = makeMaterial(0x1a1816, 0.3);

  const bodyY = config.legLength + config.body[1] * 0.5;
  const body = group('body', [0, bodyY, 0]);
  root.add(body);

  body.add(mesh(new THREE.IcosahedronGeometry(0.5, 1), bodyMat, 'bodyMesh', [0, 0, 0], [0, 0, 0], config.body));
  body.add(mesh(new THREE.IcosahedronGeometry(0.42, 1), bellyMat, 'belly', [0, -config.body[1] * 0.1, config.body[2] * 0.18], [0, 0, 0], [config.body[0] * 0.72, config.body[1] * 0.75, config.body[2] * 0.55]));

  // head as child of body so it follows body bob/sleep
  const headLocalY = config.body[1] * 0.42;
  const headLocalZ = config.body[2] * 0.46;
  const head = group('head', [0, headLocalY, headLocalZ]);
  body.add(head);

  head.add(mesh(new THREE.IcosahedronGeometry(0.5, 1), accentMat, 'headMesh', [0, 0, 0], [0, 0, 0], config.head));

  if (config.snout) {
    head.add(mesh(new THREE.IcosahedronGeometry(0.5, 1), snoutMat, 'snout', [0, config.snout.y, config.snout.z], [0, 0, 0], [config.snout.sx, config.snout.sy, config.snout.sz]));
  }
  if (config.nose) {
    if (config.nose.beak) {
      head.add(mesh(new THREE.ConeGeometry(0.045, 0.11, 4), noseMat, 'nose', [0, config.nose.y, config.nose.z], [Math.PI / 2, 0, 0]));
    } else {
      head.add(mesh(new THREE.IcosahedronGeometry(config.nose.r, 1), noseMat, 'nose', [0, config.nose.y, config.nose.z]));
      // hocico/boca para lectura más clara de la especie
      head.add(mesh(new THREE.SphereGeometry(config.nose.r * 1.6, 6, 5), snoutMat, 'mouth', [0, config.nose.y - config.nose.r * 1.2, config.nose.z - config.nose.r * 0.8], [0,0,0], [1.4, 0.7, 1]));
    }
  }

  // Eyes: sit on the face surface, flattened and embedded (no floating)
  if (config.eye) {
    for (const side of [-1, 1]) {
      const r = config.eye.r;
      const irisColor = config.eye.color || 0x2a2420;
      const ex = side * config.eye.x;
      head.add(mesh(new THREE.SphereGeometry(r, 8, 6), whiteMat, side < 0 ? 'eyeWhiteL' : 'eyeWhiteR', [ex, config.eye.y, config.eye.z], [0, 0, 0], [1, 1, 0.62]));
      head.add(mesh(new THREE.SphereGeometry(r * 0.7, 8, 6), makeMaterial(irisColor, 0.25), side < 0 ? 'eyeL' : 'eyeR', [ex, config.eye.y, config.eye.z + r * 0.18], [0, 0, 0], [1, 1, 0.55]));
      const pr = config.eye.pupil || r * 0.38;
      head.add(mesh(new THREE.SphereGeometry(pr, 6, 5), pupilMat, side < 0 ? 'pupilL' : 'pupilR', [ex, config.eye.y, config.eye.z + r * 0.3], [0, 0, 0], [1, 1, 0.5]));
      head.add(mesh(new THREE.SphereGeometry(pr * 0.34, 4, 3), whiteMat, side < 0 ? 'eyeHL' : 'eyeHR', [ex - r * 0.18, config.eye.y + r * 0.22, config.eye.z + r * 0.35], [0, 0, 0], [1, 1, 0.4]));
    }
  }

  for (const side of [-1, 1]) {
    if (config.ear.round) {
      head.add(mesh(new THREE.IcosahedronGeometry(config.ear.width, 1), accentMat, side < 0 ? 'earL' : 'earR', [side * config.ear.offset, config.head[1] * 0.42, -0.03]));
      head.add(mesh(new THREE.IcosahedronGeometry(config.ear.width * 0.58, 1), makeMaterial(0xb98f7a, 0.85), side < 0 ? 'innerEarL' : 'innerEarR', [side * config.ear.offset, config.head[1] * 0.42, 0.01]));
    } else {
      const earY = config.head[1] * 0.42 + (config.ear.tuft ? 0.08 : 0);
      const tilt = side * (config.ear.tuft ? -0.16 : -0.1);
      head.add(mesh(new THREE.ConeGeometry(config.ear.width, config.ear.height, 5), accentMat, side < 0 ? 'earL' : 'earR', [side * config.ear.offset, earY, 0], [0, 0, tilt]));
      head.add(mesh(new THREE.ConeGeometry(config.ear.width * 0.52, config.ear.height * 0.6, 5), makeMaterial(config.bellyColor || 0xf2d6c9, 0.85), side < 0 ? 'innerEarL' : 'innerEarR', [side * config.ear.offset, earY - config.ear.height * 0.06, 0.012], [0, 0, tilt]));
    }
  }

  if (config.antlers) {
    for (const side of [-1, 1]) {
      head.add(mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.3, 5), makeMaterial(0xcbb89a, 0.7), side < 0 ? 'antlerL' : 'antlerR', [side * 0.09, config.head[1] * 0.62, -0.03], [0.1, 0, side * 0.28]));
      head.add(mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.14, 5), makeMaterial(0xcbb89a, 0.7), side < 0 ? 'antlerL2' : 'antlerR2', [side * 0.17, config.head[1] * 0.78, -0.03], [0.1, 0, side * 0.9]));
    }
  }
  if (config.mane) {
    head.add(mesh(new THREE.IcosahedronGeometry(0.42, 1), makeMaterial(0x8f99a6, 0.95), 'mane', [0, -0.1, -0.14], [0, 0, 0], [config.head[0] * 1.05, config.head[1] * 0.95, config.head[2] * 0.85]));
  }
  if (config.mask) {
    head.add(mesh(new THREE.BoxGeometry(config.head[0] * 1.45, config.head[1] * 0.4, config.head[2] * 0.3), makeMaterial(0x3f3f3f, 0.85), 'mask', [0, 0.03, 0.09]));
  }
  if (config.teeth) {
    head.add(mesh(new THREE.BoxGeometry(0.04, 0.07, 0.02), makeMaterial(0xf2ecd8, 0.4), 'toothL', [-0.025, -0.12, config.head[2] * 0.45]));
    head.add(mesh(new THREE.BoxGeometry(0.04, 0.07, 0.02), makeMaterial(0xf2ecd8, 0.4), 'toothR', [0.025, -0.12, config.head[2] * 0.45]));
  }

  // legs as pivot groups (hip at top) so they swing naturally
  const legNames = ['legFL', 'legFR', 'legBL', 'legBR'];
  const legOffsets = [[-0.6, 1], [0.6, 1], [-0.6, -1], [0.6, -1]];
  legNames.forEach((name, index) => {
    const [sx, sz] = legOffsets[index];
    const lx = sx * config.body[0] * 0.7;
    const lz = sz * config.body[2] * 0.32;
    const leg = group(name, [lx, config.legLength, lz]);
    root.add(leg);
    leg.add(mesh(new THREE.CylinderGeometry(0.055, 0.05, config.legLength, 5), legMat, `${name}_mesh`, [0, -config.legLength * 0.5, 0]));
    leg.add(mesh(new THREE.SphereGeometry(0.075, 6, 5), legMat, `${name}_paw`, [0, -config.legLength + 0.04, 0.03], [0, 0, 0], [1.1, 0.55, 1.4]));
    leg.add(mesh(new THREE.SphereGeometry(0.035, 5, 4), makeMaterial(config.noseColor || 0x5a4a3e, 0.8), `${name}_pad`, [0, -config.legLength + 0.02, 0.09], [0,0,0], [1.2,0.4,0.8]));
  });

  // wings anchored at shoulder and overlapping the body (not floating)
  if (config.wings) {
    for (const side of [-1, 1]) {
      const wing = group(side < 0 ? 'wingL' : 'wingR', [side * config.body[0] * 0.36, 0.02, 0]);
      body.add(wing);
      wing.add(mesh(new THREE.IcosahedronGeometry(0.5, 1), makeMaterial(config.bodyColor, 0.95), `${side < 0 ? 'wingL' : 'wingR'}_mesh`, [side * 0.1, -0.03, -0.02], [0.12, 0, side * -0.4], [0.16, 0.34, 0.5]));
      wing.add(mesh(new THREE.IcosahedronGeometry(0.42, 1), makeMaterial(config.accentColor, 0.9), `${side < 0 ? 'wingL' : 'wingR'}_inner`, [side * 0.09, -0.03, 0.02], [0.12, 0, side * -0.4], [0.1, 0.26, 0.36]));
    }
  }

  // tail attached to body
  if (config.tail) {
    if (config.tail.flat) {
      const tail = group('tail', [0, -config.body[1] * 0.28, -config.body[2] * 0.5]);
      body.add(tail);
      tail.add(mesh(new THREE.BoxGeometry(config.tail.r * 2.2, 0.04, config.tail.len), makeMaterial(config.tail.color || config.accentColor, 0.85), 'tailMesh', [0, 0, -config.tail.len * 0.35], [-0.15, 0, 0]));
    } else if (config.tail.rings) {
      const tail = group('tail', [0, -config.body[1] * 0.12, -config.body[2] * 0.48]);
      body.add(tail);
      const count = config.tail.rings.length;
      for (let i = 0; i < count; i++) {
        const t = i / Math.max(1, count - 1);
        const r = config.tail.r * (1 - t * 0.3);
        const len = config.tail.len / count;
        tail.add(mesh(new THREE.SphereGeometry(r, 6, 5), makeMaterial(config.tail.rings[i], 0.9), `tailSeg${i}`, [0, t * 0.06, -len * i - len * 0.5], [0.5 + t * 0.3, 0, 0], [1, 1, 1.35]));
      }
    } else {
      const tail = group('tail', [0, 0, -config.body[2] * 0.5]);
      body.add(tail);
      tail.add(mesh(new THREE.ConeGeometry(config.tail.r, config.tail.len, 6), accentMat, 'tailMesh', [0, 0, 0], [Math.PI * 0.62, 0, 0]));
      if (config.tail.tipColor) {
        tail.add(mesh(new THREE.SphereGeometry(config.tail.r * 0.75, 6, 5), makeMaterial(config.tail.tipColor, 0.85), 'tailTip', [0, Math.sin(Math.PI * 0.62) * config.tail.len * 0.35, -config.tail.len * 0.55]));
      }
    }
  }

  // La escala final la aplica el visor (escala de especie + etapa del animal).
  return root;
}

function quaternionTrack(node, duration, samples, angleFn, axis = 'x') {
  const values = [];
  const times = [];
  for (let i = 0; i <= samples; i++) {
    const phase = i / samples;
    times.push(phase * duration);
    const a = angleFn(phase);
    const e = new THREE.Euler(axis === 'x' ? a : 0, axis === 'y' ? a : 0, axis === 'z' ? a : 0);
    const q = new THREE.Quaternion().setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${node}.quaternion`, times, values);
}

function positionTrackY(node, duration, samples, baseY, offsetAt) {
  const values = [];
  const times = [];
  for (let i = 0; i <= samples; i++) {
    const phase = i / samples;
    times.push(phase * duration);
    values.push(0, baseY + offsetAt(phase), 0);
  }
  return new THREE.VectorKeyframeTrack(`${node}.position`, times, values);
}

function buildClips(config) {
  const bodyY = config.legLength + config.body[1] * 0.5;
  const fly = config.locomotion === 'fly';
  const S = 12;

  const idleTracks = [
    quaternionTrack('head', 2.4, S, (p) => Math.sin(p * Math.PI * 2) * 0.06),
    quaternionTrack('tail', 2.4, S, (p) => Math.sin(p * Math.PI * 2) * 0.16),
    positionTrackY('body', 2.4, S, bodyY, (p) => Math.sin(p * Math.PI * 2) * 0.007),
  ];
  if (config.wings) {
    idleTracks.push(quaternionTrack('wingL', 2.4, S, (p) => Math.sin(p * Math.PI * 2) * 0.08, 'z'));
    idleTracks.push(quaternionTrack('wingR', 2.4, S, (p) => -Math.sin(p * Math.PI * 2) * 0.08, 'z'));
  }
  const idle = new THREE.AnimationClip('idle', 2.4, idleTracks);

  const walkTracks = [
    quaternionTrack('legFL', 0.8, S, (p) => Math.sin(p * Math.PI * 2) * (fly ? 0.2 : 0.5)),
    quaternionTrack('legBR', 0.8, S, (p) => Math.sin(p * Math.PI * 2) * (fly ? 0.2 : 0.5)),
    quaternionTrack('legFR', 0.8, S, (p) => Math.sin(p * Math.PI * 2 + Math.PI) * (fly ? 0.2 : 0.5)),
    quaternionTrack('legBL', 0.8, S, (p) => Math.sin(p * Math.PI * 2 + Math.PI) * (fly ? 0.2 : 0.5)),
    positionTrackY('body', 0.8, S, bodyY, (p) => Math.abs(Math.sin(p * Math.PI * 2)) * (fly ? 0.05 : 0.025)),
    quaternionTrack('head', 0.8, S, (p) => Math.sin(p * Math.PI * 2) * 0.05),
    quaternionTrack('tail', 0.8, S, (p) => Math.sin(p * Math.PI * 2) * 0.18),
  ];
  if (config.wings) {
    walkTracks.push(quaternionTrack('wingL', 0.8, S, (p) => 0.2 + Math.sin(p * Math.PI * 2) * 0.4, 'z'));
    walkTracks.push(quaternionTrack('wingR', 0.8, S, (p) => -0.2 - Math.sin(p * Math.PI * 2) * 0.4, 'z'));
  }
  const walk = new THREE.AnimationClip('walk', 0.8, walkTracks);

  const runTracks = [
    quaternionTrack('legFL', 0.42, S, (p) => Math.sin(p * Math.PI * 2) * (fly ? 0.25 : 0.85)),
    quaternionTrack('legBR', 0.42, S, (p) => Math.sin(p * Math.PI * 2) * (fly ? 0.25 : 0.85)),
    quaternionTrack('legFR', 0.42, S, (p) => Math.sin(p * Math.PI * 2 + Math.PI) * (fly ? 0.25 : 0.85)),
    quaternionTrack('legBL', 0.42, S, (p) => Math.sin(p * Math.PI * 2 + Math.PI) * (fly ? 0.25 : 0.85)),
    positionTrackY('body', 0.42, S, bodyY, (p) => Math.abs(Math.sin(p * Math.PI * 2)) * (fly ? 0.08 : 0.06)),
    quaternionTrack('head', 0.42, S, (p) => -0.08 + Math.sin(p * Math.PI * 2) * 0.06),
    quaternionTrack('tail', 0.42, S, (p) => Math.sin(p * Math.PI * 2) * 0.24),
  ];
  if (config.wings) {
    runTracks.push(quaternionTrack('wingL', 0.42, S, (p) => 0.3 + Math.sin(p * Math.PI * 2) * 0.65, 'z'));
    runTracks.push(quaternionTrack('wingR', 0.42, S, (p) => -0.3 - Math.sin(p * Math.PI * 2) * 0.65, 'z'));
  }
  const run = new THREE.AnimationClip('run', 0.42, runTracks);

  const sleepTracks = [
    quaternionTrack('head', 3.2, 6, (p) => 0.32 + Math.sin(p * Math.PI * 2) * 0.025),
    quaternionTrack('tail', 3.2, 6, (p) => Math.sin(p * Math.PI * 2) * 0.04),
    positionTrackY('body', 3.2, 6, bodyY * 0.62, (p) => Math.sin(p * Math.PI * 2) * 0.006),
    quaternionTrack('legFL', 3.2, 4, () => -0.45),
    quaternionTrack('legBR', 3.2, 4, () => -0.45),
    quaternionTrack('legFR', 3.2, 4, () => -0.45),
    quaternionTrack('legBL', 3.2, 4, () => -0.45),
  ];
  if (config.wings) {
    sleepTracks.push(quaternionTrack('wingL', 3.2, 6, (p) => -0.08 + Math.sin(p * Math.PI * 2) * 0.015, 'z'));
    sleepTracks.push(quaternionTrack('wingR', 3.2, 6, (p) => 0.08 - Math.sin(p * Math.PI * 2) * 0.015, 'z'));
  }
  const sleep = new THREE.AnimationClip('sleep', 3.2, sleepTracks);

  // comer: baja la cabeza y mastica en pequeños rebotes
  const eatTracks = [
    quaternionTrack('head', 1.6, S, (p) => 0.55 + Math.sin(p * Math.PI * 4) * 0.12),
    positionTrackY('body', 1.6, S, bodyY, (p) => -0.02 + Math.sin(p * Math.PI * 2) * 0.008),
    quaternionTrack('tail', 1.6, S, (p) => Math.sin(p * Math.PI * 2) * 0.12),
  ];
  if (config.wings) {
    eatTracks.push(quaternionTrack('wingL', 1.6, S, () => -0.05, 'z'));
    eatTracks.push(quaternionTrack('wingR', 1.6, S, () => 0.05, 'z'));
  }
  const eat = new THREE.AnimationClip('eat', 1.6, eatTracks);

  // beber: cabeza más baja, cuerpo se inclina y lame con un balanceo suave
  const drinkTracks = [
    quaternionTrack('head', 1.4, S, (p) => 0.72 + Math.sin(p * Math.PI * 6) * 0.05),
    positionTrackY('body', 1.4, S, bodyY, (p) => -0.035 + Math.sin(p * Math.PI * 2) * 0.006),
    quaternionTrack('tail', 1.4, S, () => 0.02),
  ];
  if (config.wings) {
    drinkTracks.push(quaternionTrack('wingL', 1.4, S, () => -0.08, 'z'));
    drinkTracks.push(quaternionTrack('wingR', 1.4, S, () => 0.08, 'z'));
  }
  const drink = new THREE.AnimationClip('drink', 1.4, drinkTracks);

  // death: fall to the side and settle
  const deathTracks = [
    quaternionTrack('root', 1.2, 8, (p) => p * (Math.PI * 0.5), 'z'),
    positionTrackY('root', 1.2, 8, 0, (p) => -p * 0.12),
  ];
  const death = new THREE.AnimationClip('death', 1.2, deathTracks);

  return [idle, walk, run, sleep, eat, drink, death];
}

async function exportGlb(scene, clips) {
  const exporter = new GLTFExporter();
  return exporter.parseAsync(scene, { binary: true, animations: clips, onlyVisible: false });
}


function blendColor(hex, target, amount) {
  const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
  const tr = (target >> 16) & 255, tg = (target >> 8) & 255, tb = target & 255;
  const mix = (a, t) => Math.round(a + (t - a) * amount);
  return (mix(r, tr) << 16) | (mix(g, tg) << 8) | mix(b, tb);
}

const STAGE_TUNING = {
  cria: { scale: 0.55, head: 1.35, leg: 0.6, bodyXZ: 0.8, ears: 0.85, tail: 0.7 },
  joven: { scale: 0.8, head: 1.15, leg: 0.85, bodyXZ: 0.92, ears: 0.95, tail: 0.9 },
  adulto: { scale: 1, head: 1, leg: 1, bodyXZ: 1, ears: 1, tail: 1 },
  viejo: { scale: 0.98, head: 1.02, leg: 0.92, bodyXZ: 0.97, ears: 1, tail: 0.95, gray: 0.4 },
  enfermo: { scale: 0.94, head: 1.0, leg: 0.88, bodyXZ: 0.9, ears: 0.95, tail: 0.9, pale: 0.3 },
};

function variantConfig(base, stage, sex) {
  const t = STAGE_TUNING[stage];
  const male = sex === 'm';
  const cfg = JSON.parse(JSON.stringify(base));
  // La etapa y el sexo se expresan en proporciones; el tamaño final lo aplica el visor.
  cfg.scale = base.scale;
  const sexBody = male ? 1.05 : 0.97;
  const sexHead = male ? 1.03 : 0.98;
  cfg.body = [base.body[0] * t.bodyXZ * sexBody, base.body[1] * t.bodyXZ, base.body[2] * t.bodyXZ];
  cfg.head = [base.head[0] * t.head * sexHead, base.head[1] * t.head, base.head[2] * t.head];
  cfg.legLength = base.legLength * t.leg;
  cfg.ear = { ...base.ear, height: base.ear.height * t.ears };
  if (t.gray) {
    cfg.bodyColor = blendColor(base.bodyColor, 0x9a9a9a, t.gray);
    cfg.accentColor = blendColor(base.accentColor, 0xb0b0b0, t.gray);
    cfg.legColor = blendColor(base.legColor, 0x8a8a8a, t.gray);
    cfg.bellyColor = blendColor(base.bellyColor || base.accentColor, 0xc8c8c8, t.gray);
  }
  if (t.pale) {
    cfg.bodyColor = blendColor(base.bodyColor, 0xd8d0c8, t.pale);
    cfg.accentColor = blendColor(base.accentColor, 0xe0d8d0, t.pale);
    cfg.legColor = blendColor(base.legColor, 0xc0b8b0, t.pale);
    cfg.bellyColor = blendColor(base.bellyColor || base.accentColor, 0xe8e0d8, t.pale);
  }
  if (cfg.antlers) cfg.antlers = male;
  if (cfg.mane) cfg.mane = male;
  return cfg;
}

const STAGES = ['cria', 'joven', 'adulto', 'viejo', 'enfermo'];
const SEXES = ['m', 'f'];

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const manifest = {
    version: 1,
    source: 'Tamaguchi Web',
    license: 'Propio (generado por scripts/build-animal-models.mjs)',
    generator: 'scripts/build-animal-models.mjs',
    animations: ['idle', 'walk', 'run', 'sleep', 'eat', 'drink', 'death'],
    animals: {},
    variants: {},
  };

  for (const [species, base] of Object.entries(SPECIES_MODELS)) {
    // Base (adult-like, neutral) kept for backward compatibility
    const baseScene = buildAnimal(base);
    const baseClips = buildClips(base);
    const baseBuffer = await exportGlb(baseScene, baseClips);
    await writeFile(resolve(OUT_DIR, `${species}.glb`), Buffer.from(baseBuffer));
    manifest.animals[species] = {
      file: `${species}.glb`,
      scale: base.scale,
      locomotion: base.locomotion || 'ground',
      animations: baseClips.map((clip) => clip.name),
      bytes: baseBuffer.byteLength,
    };

    manifest.variants[species] = {};
    for (const stage of STAGES) {
      manifest.variants[species][stage] = {};
      for (const sex of SEXES) {
        const cfg = variantConfig(base, stage, sex);
        const scene = buildAnimal(cfg);
        const clips = buildClips(cfg);
        const buffer = await exportGlb(scene, clips);
        const file = `${species}-${stage}-${sex}.glb`;
        await writeFile(resolve(OUT_DIR, file), Buffer.from(buffer));
        manifest.variants[species][stage][sex] = {
          file,
          scale: cfg.scale,
          locomotion: cfg.locomotion || 'ground',
          animations: clips.map((clip) => clip.name),
          bytes: buffer.byteLength,
        };
        console.log(`${file} ${(buffer.byteLength / 1024).toFixed(1)} KB`);
      }
    }
    console.log(`== ${species} variants done (base ${(baseBuffer.byteLength / 1024).toFixed(1)} KB) ==`);
  }

  await writeFile(resolve(OUT_DIR, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log('manifest.json escrito');
}

await main();
