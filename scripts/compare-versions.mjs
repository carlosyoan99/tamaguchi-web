#!/usr/bin/env node
/**
 * Compara resultados deterministas entre dos versiones del simulador (Fase 5).
 *
 * Uso:
 *   npm run compare:versions -- [--base <ref>] [--label <nombre>]
 *     [--seed 501] [--count 24] [--days 2] [--json]
 *
 * Por defecto compara el árbol actual contra `c7be225` (v1.5.1).
 * Crea un worktree temporal para la base, ejecuta la misma sonda determinista
 * en ambas versiones y muestra una tabla con las métricas y su delta.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PROBE_SRC = join(root, 'scripts', 'version-probe.test.ts');
const PROBE_DST = 'tests/sim/__compare_probe.test.ts';

const args = process.argv.slice(2);
function opt(name, fallback) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}
const base = opt('base', 'c7be225');
const label = opt('label', 'head');
const seed = opt('seed', '501');
const count = opt('count', '24');
const days = opt('days', '2');
const asJson = args.includes('--json');

function runProbe(dir, currentLabel, outFile) {
  const probePath = join(dir, PROBE_DST);
  copyFileSync(PROBE_SRC, probePath);
  try {
    const res = spawnSync(
      process.execPath,
      [join(root, 'node_modules', 'vitest', 'vitest.mjs'), 'run', PROBE_DST, '--reporter=dot'],
      {
        cwd: dir,
        env: {
          ...process.env,
          COMPARE_LABEL: currentLabel,
          COMPARE_SEED: String(seed),
          COMPARE_COUNT: String(count),
          COMPARE_DAYS: String(days),
          COMPARE_PROBE_OUT: outFile,
        },
        encoding: 'utf8',
      },
    );
    if (res.status !== 0) {
      throw new Error(`La sonda falló en ${currentLabel} (${dir}):\n${res.stdout}\n${res.stderr}`);
    }
    if (!existsSync(outFile)) throw new Error(`La sonda no escribió ${outFile}`);
    return JSON.parse(readFileSync(outFile, 'utf8'));
  } finally {
    try {
      rmSync(probePath, { force: true });
    } catch {
      /* noop */
    }
  }
}

const KEYS = [
  'vivos',
  'muertes',
  'nacidos',
  'nacimientos',
  'anunciosGestacion',
  'gestantes',
  'genMax',
  'aprendizajeUpdates',
  'conAprendizaje',
  'aprendizajePromedio',
  'memoriaPromedio',
  'eventos',
  'ms',
];
const fmt = (v) => (typeof v === 'number' ? String(Number(v.toFixed ? v.toFixed(4) : v)) : String(v));

const tmp = mkdtempSync(join(tmpdir(), 'tamaguchi-compare-'));
const baseDir = join(tmp, 'base');
const baseOut = join(tmp, 'base.json');
const headOut = join(tmp, 'head.json');
let worktreeAdded = false;

try {
  execFileSync('git', ['-C', root, 'worktree', 'add', '--detach', baseDir, base], { stdio: 'pipe' });
  worktreeAdded = true;
  symlinkSync(join(root, 'node_modules'), join(baseDir, 'node_modules'), 'dir');

  const baseReport = runProbe(baseDir, base, baseOut);
  const headReport = runProbe(root, label, headOut);

  if (asJson) {
    console.log(JSON.stringify({ base: baseReport, head: headReport }, null, 2));
  } else {
    console.log(`Comparación determinista: ${base} -> ${label}`);
    console.log(
      `Natural: semilla ${seed}, ${count} animales, ${days} día(s) · Fertil: semilla 910, 32 animales, 2 días con bienestar`,
    );
    for (const scenario of ['natural', 'fertil']) {
      console.log('');
      console.log(`### ${scenario}`);
      console.log(`| Métrica | ${base} | ${label} | Delta |`);
      console.log('| --- | ---: | ---: | ---: |');
      for (const k of KEYS) {
        const b = baseReport[scenario][k];
        const h = headReport[scenario][k];
        const delta = typeof b === 'number' && typeof h === 'number' ? h - b : '—';
        console.log(
          `| ${k} | ${fmt(b)} | ${fmt(h)} | ${typeof delta === 'number' ? (delta > 0 ? '+' : '') + fmt(delta) : '—'} |`,
        );
      }
    }
  }
} finally {
  if (worktreeAdded) {
    try {
      execFileSync('git', ['-C', root, 'worktree', 'remove', '--force', baseDir], { stdio: 'pipe' });
    } catch {
      /* noop */
    }
  }
  rmSync(tmp, { recursive: true, force: true });
}
