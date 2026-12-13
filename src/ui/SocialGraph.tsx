import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { LOCATIONS, SPECIES, SPECIES_LIST } from '../sim/catalog';
import type { Animal, SpeciesId, World } from '../sim/types';

interface Props {
  world: World;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
}

interface Node {
  animal: Animal;
  x: number;
  y: number;
}

const WIDTH = 720;
const HEIGHT = 420;

function strength(animal: Animal, otherId: string): number {
  const rel = animal.relaciones[otherId];
  if (!rel) return 0;
  return Math.min(100, (Math.abs(rel.afecto) + rel.confianza + Math.abs(rel.rencor) + rel.familiaridad * 0.5) / 3);
}

export function SocialGraph({ world, selectedId, onSelect, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [species, setSpecies] = useState<SpeciesId | 'todas'>('todas');
  const [minStrength, setMinStrength] = useState(0);
  const [hover, setHover] = useState<string | null>(null);

  const nodes = useMemo(() => {
    const alive = world.animales.filter((animal) => animal.viva && (species === 'todas' || animal.especie === species));
    const groups = new Map<string, Animal[]>();
    for (const animal of alive) {
      const list = groups.get(animal.ubicacion) ?? [];
      list.push(animal);
      groups.set(animal.ubicacion, list);
    }
    const result: Node[] = [];
    let groupIndex = 0;
    for (const [, animals] of groups) {
      const cx = 80 + (groupIndex % 5) * 140;
      const cy = 70 + Math.floor(groupIndex / 5) * 120;
      animals.forEach((animal, index) => {
        const angle = (index / Math.max(1, animals.length)) * Math.PI * 2;
        const radius = 10 + Math.min(30, animals.length * 4);
        result.push({ animal, x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius });
      });
      groupIndex += 1;
    }
    return result;
  }, [world.animales, species]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = WIDTH * dpr;
    canvas.height = HEIGHT * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = '#111120';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const byId = new Map(nodes.map((node) => [node.animal.id, node]));
    for (const node of nodes) {
      for (const [otherId, rel] of Object.entries(node.animal.relaciones)) {
        if (node.animal.id > otherId) continue;
        const other = byId.get(otherId);
        if (!other) continue;
        const value = strength(node.animal, otherId);
        if (value < minStrength) continue;
        ctx.strokeStyle = rel.afecto >= 0 ? `rgba(76,175,80,${0.15 + value / 200})` : `rgba(229,57,53,${0.15 + value / 200})`;
        ctx.lineWidth = Math.max(0.5, value / 30);
        ctx.beginPath();
        ctx.moveTo(node.x, node.y);
        ctx.lineTo(other.x, other.y);
        ctx.stroke();
      }
    }

    for (const node of nodes) {
      const radius = node.animal.id === selectedId ? 8 : node.animal.id === hover ? 7 : 5;
      ctx.beginPath();
      ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = SPECIES[node.animal.especie].color;
      ctx.fill();
      if (node.animal.id === selectedId) {
        ctx.strokeStyle = '#ffd479';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      if (node.animal.id === selectedId || node.animal.id === hover) {
        ctx.fillStyle = '#e8e8f4';
        ctx.font = '11px sans-serif';
        ctx.fillText(node.animal.nombre, node.x + 9, node.y + 3);
      }
    }
  }, [nodes, selectedId, hover, minStrength]);

  const nodeAt = (event: MouseEvent<HTMLCanvasElement>): Node | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * WIDTH;
    const y = ((event.clientY - rect.top) / rect.height) * HEIGHT;
    let best: Node | null = null;
    let bestDistance = 12;
    for (const node of nodes) {
      const distance = Math.hypot(node.x - x, node.y - y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = node;
      }
    }
    return best;
  };

  return (
    <section className="world-graph-panel" aria-label="Grafo social">
      <div className="world-graph-head">
        <h3>Grafo social</h3>
        <label>
          Especie
          <select value={species} onChange={(event) => setSpecies(event.target.value as SpeciesId | 'todas')}>
            <option value="todas">Todas</option>
            {SPECIES_LIST.map((info) => (
              <option key={info.id} value={info.id}>{info.nombre}</option>
            ))}
          </select>
        </label>
        <label>
          Fuerza mínima {minStrength}
          <input type="range" min={0} max={90} value={minStrength} onChange={(event) => setMinStrength(Number(event.target.value))} />
        </label>
        <span className="world-note">{nodes.length} nodos</span>
        <button type="button" onClick={onClose}>Cerrar</button>
      </div>
      <canvas
        ref={canvasRef}
        className="world-graph-canvas"
        style={{ width: '100%', height: 'auto' }}
        onClick={(event) => {
          const node = nodeAt(event);
          if (node) onSelect(node.animal.id);
        }}
        onMouseMove={(event) => setHover(nodeAt(event)?.animal.id ?? null)}
        onMouseLeave={() => setHover(null)}
        aria-label="Grafo social en canvas"
      />
      <p className="world-note">
        {hover ? `${nodes.find((node) => node.animal.id === hover)?.animal.nombre ?? ''} · ${LOCATIONS[nodes.find((node) => node.animal.id === hover)?.animal.ubicacion ?? 'pradera'].nombre}` : 'Haz clic en un nodo para inspeccionar el animal.'}
      </p>
    </section>
  );
}
