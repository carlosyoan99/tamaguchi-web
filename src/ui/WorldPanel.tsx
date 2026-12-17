import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useWorld } from '../sim/store';
import {
  ACTION_LABELS,
  CATASTROPHE_LABELS,
  LOCATIONS,
  LOCATION_LIST,
  ROLE_LABELS,
  SEASON_LABELS,
  SPECIES,
  SPECIES_LIST,
  STAGE_LABELS,
} from '../sim/catalog';
import { brainInputsFor, relationshipState, scoreActions, worldStats } from '../sim/world';
import { BRAIN_OUTPUTS, evaluateBrain } from '../sim/neural';
import { countPerceived, sensesFor } from '../sim/perception';

const WorldScene3D = lazy(() =>
  import('./WorldScene3D').then((module) => ({ default: module.WorldScene3D })),
);
import type { Animal, CatastropheType, LocationId, SpeciesId, World } from '../sim/types';
import { SocialGraph } from './SocialGraph';
import { playSpeciesSound, playEventSound, playUiSound, setAudioMuted, setAudioVolume, getAudioVolume } from './worldSound';
import './WorldPanel.css';

const BRAIN_LABELS: Record<(typeof BRAIN_OUTPUTS)[number], string> = {
  comer: 'Comer',
  beber: 'Beber',
  dormir: 'Dormir',
  descansar: 'Descansar',
  recolectar: 'Recolectar',
  cazar: 'Cazar',
  construir: 'Construir',
  socializar: 'Socializar',
  jugar: 'Jugar',
  cuidar: 'Cuidar',
  curar: 'Curar',
  ensenar: 'Enseñar',
  cortejar: 'Cortejar',
  pelear: 'Pelear',
  robar: 'Robar',
  intercambiar: 'Intercambiar',
  esconderse: 'Esconderse',
  defender: 'Defender',
  pedir_ayuda: 'Pedir ayuda',
  mediar: 'Mediar',
  explorar: 'Explorar',
  deambular: 'Deambular',
};

function formatTime(minuto: number): string {
  const h = Math.floor(minuto / 60);
  const m = minuto % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function Bar({ label, value, badWhenHigh = false }: { label: string; value: number; badWhenHigh?: boolean }) {
  const bad = badWhenHigh ? value > 70 : value < 30;
  return (
    <div className="world-bar">
      <span>{label}</span>
      <div className="world-bar-track">
        <div className={bad ? 'world-bar-fill bad' : 'world-bar-fill'} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      </div>
      <strong>{Math.round(value)}</strong>
    </div>
  );
}

function AnimalDot({ animal, selected, onSelect }: { animal: Animal; selected: boolean; onSelect: () => void }) {
  const species = SPECIES[animal.especie];
  return (
    <button
      type="button"
      className={`world-animal ${selected ? 'selected' : ''} ${animal.stage === 'cria' ? 'baby' : ''}`}
      style={{ '--world-animal-color': species.color } as CSSProperties}
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={`${animal.nombre}, ${species.nombre}, ${STAGE_LABELS[animal.stage]}`}
      title={`${animal.nombre} · ${species.nombre} · ${animal.accion ? ACTION_LABELS[animal.accion] : 'decidiendo'}`}
    >
      {species.emoji}
    </button>
  );
}

const SOCIAL_STATE_LABELS: Record<ReturnType<typeof relationshipState>, string> = {
  pareja: 'pareja',
  familia: 'familia',
  enemigo: 'enemigo',
  rival: 'rival',
  exiliado: 'exiliado',
  aprendiz: 'aprendiz',
  mentor: 'mentor',
  mejor_amigo: 'mejor amigo',
  amigo: 'amigo',
  conocido: 'conocido',
  neutral: 'neutral',
};

function RelationshipList({ animal, world }: { animal: Animal; world: World }) {
  const rows = Object.entries(animal.relaciones)
    .flatMap(([id, r]) => {
      const other = world.animales.find((a) => a.id === id);
      return other?.viva ? [{ animal: other, r }] : [];
    })
    .sort((a, b) => b.r.familiaridad + Math.abs(b.r.afecto) - (a.r.familiaridad + Math.abs(a.r.afecto)))
    .slice(0, 5);
  if (!rows.length) return <p className="world-note">Todavía no conoce a nadie.</p>;
  const cx = 100;
  const cy = 80;
  const r = 58;
  return (
    <>
      <svg className="world-rel-graph" viewBox="0 0 200 160" role="img" aria-label="Grafo de relaciones">
        <circle cx={cx} cy={cy} r={14} fill="var(--world-accent, #4f8ef7)" />
        <text x={cx} y={cy + 4} textAnchor="middle" fontSize="10" fill="#fff">{animal.nombre.slice(0, 2)}</text>
        {rows.map(({ animal: other, r: rel }, i) => {
          const angle = (i / rows.length) * Math.PI * 2;
          const x = cx + Math.cos(angle) * r;
          const y = cy + Math.sin(angle) * r;
          const color = rel.afecto >= 0 ? '#4caf50' : '#e53935';
          return (
            <g key={other.id}>
              <line x1={cx} y1={cy} x2={x} y2={y} stroke={color} strokeWidth={Math.max(1, Math.abs(rel.afecto) / 20)} />
              <circle cx={x} cy={y} r={10} fill={color} />
              <text x={x} y={y + 3} textAnchor="middle" fontSize="8" fill="#fff">{other.nombre.slice(0, 2)}</text>
            </g>
          );
        })}
      </svg>
      <ul className="world-rel-list">
      {rows.map(({ animal: other, r }) => (
        <li key={other.id}>
          <strong>
            {other.nombre}
            <em className="world-rel-state">{SOCIAL_STATE_LABELS[relationshipState(animal, other)]}</em>
          </strong>
          <span>
            afecto {Math.round(r.afecto)} · confianza {Math.round(r.confianza)} · rencor {Math.round(r.rencor)}
          </span>
        </li>
      ))}
    </ul>
    </>
  );
}

function LocationPanel({
  locationId,
  world,
  selectedId,
  onSelect,
  onTeleport,
  onSupply,
}: {
  locationId: LocationId;
  world: World;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onTeleport: () => void;
  onSupply: () => void;
}) {
  const loc = LOCATIONS[locationId];
  const animals = world.animales.filter((a) => a.viva && a.ubicacion === locationId);
  return (
    <div className="world-location-panel">
      <div className="world-inspector-head">
        <span className="world-species" style={{ background: loc.color }}>
          {loc.nombre.slice(0, 1)}
        </span>
        <div>
          <h3>{loc.nombre}</h3>
          <p>{loc.descripcion}</p>
        </div>
      </div>
      <p className="world-note">Riesgo {Math.round(loc.riesgo * 100)}% · {animals.length} animales aquí.</p>
      <div className="world-task-list">
        {loc.tareas.map((tarea) => (
          <span key={tarea} className="world-task">{tarea}</span>
        ))}
      </div>
      <div className="world-resource-grid">
        <Bar label="Comida" value={(world.recursosUbicacion?.[loc.id]?.comida) ?? loc.recursos.comida} />
        <Bar label="Agua" value={(world.recursosUbicacion?.[loc.id] as any)?.agua ?? (loc.id.startsWith('rio') ? 100 : 30)} />
        <Bar label="Vegetación" value={(world.recursosUbicacion?.[loc.id] as any)?.vegetacion ?? 30} />
        <Bar label="Presas" value={(world.recursosUbicacion?.[loc.id] as any)?.presas ?? 20} />
        <Bar label="Materiales" value={(world.recursosUbicacion?.[loc.id]?.materiales) ?? loc.recursos.materiales} />
        <Bar label="Medicina" value={(world.recursosUbicacion?.[loc.id]?.medicina) ?? loc.recursos.medicina} />
      </div>
      <h4>Animales en la locación</h4>
      {animals.length ? (
        <div className="world-location-animals">
          {animals.slice(0, 12).map((animal) => (
            <button
              key={animal.id}
              type="button"
              className={animal.id === selectedId ? 'chip active' : 'chip'}
              onClick={() => onSelect(animal.id)}
            >
              {SPECIES[animal.especie].emoji} {animal.nombre}
              {animal.accion ? ` · ${ACTION_LABELS[animal.accion]}` : ''}
            </button>
          ))}
        </div>
      ) : (
        <p className="world-note">No hay animales aquí ahora mismo.</p>
      )}
      {selectedId && (
        <button type="button" className="world-teleport" onClick={onTeleport}>
          Traer el animal seleccionado aquí
        </button>
      )}
      {locationId === 'mercado' && (
        <>
          <h4>Almacén central</h4>
          <div className="world-resource-grid">
            <Bar label="Comida" value={world.almacen.comida} />
            <Bar label="Materiales" value={world.almacen.materiales} />
            <Bar label="Medicina" value={world.almacen.medicina} />
          </div>
          <button type="button" className="world-teleport" onClick={onSupply}>
            Reponer mercado
          </button>
        </>
      )}
    </div>
  );
}

function Inspector({ world, animal }: { world: World; animal: Animal | null }) {
  const [inspectorTab, setInspectorTab] = useState<'resumen' | 'relaciones' | 'memoria' | 'habilidades' | 'red' | 'linaje' | 'decision'>('resumen');
  const healAnimal = useWorld((s) => s.healAnimal);
  const injureAnimal = useWorld((s) => s.injureAnimal);
  const giveResources = useWorld((s) => s.giveResources);
  const mutateAnimal = useWorld((s) => s.mutateAnimal);
  const removeAnimal = useWorld((s) => s.removeAnimal);
  const teleportAnimal = useWorld((s) => s.teleportAnimal);
  const setRole = useWorld((s) => s.setRole);
  const setPregnancy = useWorld((s) => s.setPregnancy);
  const forcePair = useWorld((s) => s.forcePair);
  const adjustReputation = useWorld((s) => s.adjustReputation);
  const [destination, setDestination] = useState<LocationId>('aldea');

  if (!animal) return <p className="world-note">Selecciona un animal en el mapa.</p>;
  const species = SPECIES[animal.especie];
  const decision = animal.ultimaDecision;
  const topScores = decision?.puntuaciones ?? scoreActions(world, animal).slice(0, 4).map((c) => ({ accion: c.action, score: c.score }));
  const brainOutputs = evaluateBrain(animal.cerebro, brainInputsFor(world, animal));
  const perception = countPerceived(animal, world.animales.filter((a) => a.viva && a.id !== animal.id));
  const senses = sensesFor(animal.especie);

  return (
    <div className="world-inspector">
      <div className="world-inspector-head">
        <span className="world-species" style={{ background: species.color }}>
          {species.emoji}
        </span>
        <div>
          <h3>{animal.nombre}</h3>
          <p>
            {species.nombre} · {animal.sexo === 'f' ? 'hembra' : 'macho'} · {STAGE_LABELS[animal.stage]} ·{' '}
            {ROLE_LABELS[animal.rol]}
          </p>
        </div>
      </div>

      <p className="world-note">
        {animal.accion ? `Ahora: ${ACTION_LABELS[animal.accion]}` : 'Decidiendo qué hacer'} · {LOCATIONS[animal.ubicacion].nombre} ·{' '}
        {Math.round(animal.edadDias)} días
      </p>

      <div className="world-admin-row">
        {(['resumen', 'relaciones', 'memoria', 'habilidades', 'red', 'linaje', 'decision'] as const).map((t) => (
          <button key={t} type="button" className={inspectorTab === t ? 'active' : ''} onClick={() => setInspectorTab(t)}>
            {t}
          </button>
        ))}
      </div>

      {inspectorTab === 'resumen' && (
        <div className="world-columns">
        <div>
          <h4>Percepción 3D</h4>
          <p className="world-note">Ve {perception.visible} · Oye {perception.heard} · Huele {perception.smelled}</p>
          <p className="world-note">Radio: vista {senses.vista} · oído {senses.oido} · olfato {senses.olfato}</p>
          <h4>Necesidades</h4>
          <Bar label="Hambre" value={animal.necesidades.hambre} badWhenHigh />
          <Bar label="Sed" value={animal.necesidades.sed} badWhenHigh />
          <Bar label="Sueño" value={animal.necesidades.sueno} badWhenHigh />
          <Bar label="Seguridad" value={animal.necesidades.seguridad} badWhenHigh />
          <Bar label="Social" value={animal.necesidades.social} badWhenHigh />
          <Bar label="Higiene" value={animal.necesidades.higiene} badWhenHigh />
        </div>
        <div>
          <h4>Salud</h4>
          <Bar label="Vida" value={animal.salud.vida} />
          <Bar label="Fatiga" value={animal.salud.fatiga} badWhenHigh />
          <Bar label="Heridas" value={animal.salud.heridas} badWhenHigh />
          <Bar label="Infección" value={animal.salud.infeccion} badWhenHigh />
          <Bar label="Dolor" value={animal.salud.dolor} badWhenHigh />
          {animal.salud.embarazoDias > 0 && <p className="world-note">Embarazo: {animal.salud.embarazoDias} días.</p>}
        </div>
      </div>
      )}

      {inspectorTab === 'habilidades' && (
        <details className="world-details" open>
          <summary>Genes, personalidad y habilidades</summary>
        <summary>Genes, personalidad y habilidades</summary>
        <div className="world-columns">
          <dl className="world-stats">
            {Object.entries(animal.genes).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{Math.round(v)}</dd>
              </div>
            ))}
          </dl>
          <dl className="world-stats">
            {Object.entries(animal.personalidad).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{Math.round(v)}</dd>
              </div>
            ))}
          </dl>
        </div>
        <dl className="world-stats">
          {Object.entries(animal.habilidades).map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{Math.round(v)}</dd>
            </div>
          ))}
        </dl>
      </details>
      )}

      {inspectorTab === 'relaciones' && (
        <>
          <h4>Relaciones</h4>
      <RelationshipList animal={animal} world={world} />

      {animal.plan && (
        <p className="world-note">
          Plan: {animal.plan.ruta.map((id) => LOCATIONS[id].nombre).join(' → ')}
          {animal.plan.ruta.length ? ' → ' : ''}
          {ACTION_LABELS[animal.plan.accion]}
        </p>
      )}
      {animal.memoriaTrabajo && (
        <p className="world-note">
          Memoria de trabajo: {animal.memoriaTrabajo.foco ? ACTION_LABELS[animal.memoriaTrabajo.foco] : '—'}
          {' · '}amenaza {Math.round(animal.memoriaTrabajo.amenaza * 100)}%
          {' · '}recurso {Math.round(animal.memoriaTrabajo.recurso * 100)}%
          {animal.memoriaTrabajo.nota ? ` · ${animal.memoriaTrabajo.nota}` : ''}
        </p>
      )}

      <h4>Reputación local</h4>
      {Object.keys(animal.reputacionLocal).length ? (
        <ul className="world-rel-list">
          {Object.entries(animal.reputacionLocal)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([id, value]) => (
              <li key={id}>
                <strong>{world.animales.find((a) => a.id === id)?.nombre ?? id}</strong>
                <span>{Math.round(value)}</span>
              </li>
            ))}
        </ul>
      ) : (
        <p className="world-note">Sin reputación local registrada.</p>
      )}
        </>
      )}

      {inspectorTab === 'memoria' && (
        <>
      <h4>Memoria</h4>
      {animal.memoria.length ? (
        <ul className="world-memory">
          {[...animal.memoria].reverse().slice(0, 6).map((m, i) => (
            <li key={`${m.dia}-${m.tipo}-${i}`}>
              día {m.dia}: {m.texto}
              {m.posicion ? ` · (${m.posicion[0].toFixed(1)}, ${m.posicion[1].toFixed(1)}, ${m.posicion[2].toFixed(1)})` : ''}
            </li>
          ))}
        </ul>
      ) : (
        <p className="world-note">Sin recuerdos relevantes.</p>
      )}
        </>
      )}

      {inspectorTab === 'red' && (
        <>
          <h4>Red neuronal</h4>
          <p className="world-note">10 entradas, 8 neuronas y 8 salidas. La red ajusta la utilidad; no decide sola.</p>
          <ul className="world-decision">
            {BRAIN_OUTPUTS.map((output, index) => (
              <li key={output}>
                <span>{BRAIN_LABELS[output]}</span>
                <strong>{Math.round((brainOutputs[index] ?? 0) * 100)}</strong>
              </li>
            ))}
          </ul>
          <p className="world-note">La red se hereda y muta. El botón «Mutar» del administrador también cambia sus pesos.</p>
        </>
      )}

      {inspectorTab === 'decision' && (
        <>
      <h4>Última decisión</h4>
      {decision ? (
        <div className="world-decision">
          <p>
            {ACTION_LABELS[decision.accion]} · {decision.motivo}
          </p>
          <ul>
            {topScores.map((s) => (
              <li key={s.accion}>
                <span>{ACTION_LABELS[s.accion]}</span>
                <strong>{Math.round(s.score)}</strong>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="world-note">Aún no ha tomado una decisión.</p>
      )}
        </>
      )}

      {inspectorTab === 'linaje' && (
        <>
          <h4>Linaje</h4>
          <p className="world-note">Generación: <strong>{animal.generacion ?? 0}</strong> · Linaje: <strong>{animal.linaje ?? '—'}</strong></p>
          <p className="world-note">Padres: {animal.padresIds.length ? animal.padresIds.map((id) => world.animales.find((a) => a.id === id)?.nombre ?? id).join(', ') : 'ninguno'}</p>
          <p className="world-note">Pareja: {animal.parejaId ? (world.animales.find((a) => a.id === animal.parejaId)?.nombre ?? animal.parejaId) : 'sin pareja'}</p>
          <p className="world-note">Hijos: {animal.hijosIds.length ? animal.hijosIds.map((id) => world.animales.find((a) => a.id === id)?.nombre ?? id).join(', ') : 'ninguno'}</p>
          <p className="world-note">Fenotipo: escala {animal.fenotipo?.escala?.toFixed(2) ?? '1.00'} · tono {(animal.fenotipo?.tono ?? 0).toFixed(2)} · patrón {animal.fenotipo?.patron ?? 0}</p>
          <p className="world-note">Rol: {ROLE_LABELS[animal.rol]} · Etapa: {STAGE_LABELS[animal.stage]}</p>
        </>
      )}

      <div className="world-admin">
        <h4>Administrador</h4>
        <div className="world-admin-row">
          <button type="button" onClick={() => healAnimal(animal.id)}>Curar</button>
          <button type="button" onClick={() => injureAnimal(animal.id)}>Herir</button>
          <button type="button" onClick={() => giveResources(animal.id)}>Dar recursos</button>
          <button type="button" onClick={() => mutateAnimal(animal.id)}>Mutar</button>
          <button type="button" className="danger" onClick={() => removeAnimal(animal.id)}>Eliminar</button>
        </div>
        <div className="world-admin-row">
          <select value={destination} onChange={(e) => setDestination(e.target.value as LocationId)} aria-label="Destino">
            {LOCATION_LIST.map((loc) => (
              <option key={loc.id} value={loc.id}>{loc.nombre}</option>
            ))}
          </select>
          <button type="button" onClick={() => teleportAnimal(animal.id, destination)}>Teletransportar</button>
        </div>
        <div className="world-admin-row">
          <select
            value={animal.rol}
            onChange={(e) => setRole(animal.id, e.target.value as Animal['rol'])}
            aria-label="Rol"
          >
            {(Object.keys(ROLE_LABELS) as Animal['rol'][]).map((rol) => (
              <option key={rol} value={rol}>{ROLE_LABELS[rol]}</option>
            ))}
          </select>
          <button
            type="button"
            disabled={animal.sexo !== 'f' || (animal.stage !== 'adulto' && animal.stage !== 'anciano')}
            onClick={() => setPregnancy(animal.id, 5)}
          >
            Embarazar
          </button>
          <button type="button" onClick={() => adjustReputation(animal.id, 10)}>+Reputación</button>
          <button type="button" onClick={() => adjustReputation(animal.id, -10)}>-Reputación</button>
          <button type="button" onClick={() => forcePair(animal.id)}>Emparejar</button>
        </div>
        <p className="world-note">Reputación: {Math.round(animal.reputacion)}</p>
            </div>
    </div>
  );
}


function readUiSettings(): { altoContraste: boolean; reducirMovimiento: boolean; seguirCamara: boolean; sonido: boolean } {
  try {
    const raw = localStorage.getItem('tamaguchi-ui-settings');
    if (!raw) return { altoContraste: false, reducirMovimiento: false, seguirCamara: false, sonido: true };
    const parsed = JSON.parse(raw) as Partial<{ altoContraste: boolean; reducirMovimiento: boolean; seguirCamara: boolean; sonido: boolean }>;
    return {
      altoContraste: parsed.altoContraste === true,
      reducirMovimiento: parsed.reducirMovimiento === true,
      seguirCamara: parsed.seguirCamara === true,
      sonido: parsed.sonido !== false,
    };
  } catch {
    return { altoContraste: false, reducirMovimiento: false, seguirCamara: false, sonido: true };
  }
}

export function WorldPanel() {
  const world = useWorld((s) => s.world);
  const selectedId = useWorld((s) => s.selectedId);
  const select = useWorld((s) => s.select);
  const tick = useWorld((s) => s.tick);
  const setPaused = useWorld((s) => s.setPaused);
  const setSpeed = useWorld((s) => s.setSpeed);
  const saveNow = useWorld((s) => s.saveNow);
  const resetWorld = useWorld((s) => s.resetWorld);
  const createAnimal = useWorld((s) => s.createAnimal);
  const setRules = useWorld((s) => s.setRules);
  const triggerCatastrophe = useWorld((s) => s.triggerCatastrophe);
  const populate = useWorld((s) => s.populate);
  const setTime = useWorld((s) => s.setTime);
  const exportWorld = useWorld((s) => s.exportWorld);
  const importWorld = useWorld((s) => s.importWorld);
  const healAnimal = useWorld((s) => s.healAnimal);
  const giveResources = useWorld((s) => s.giveResources);
  const [mostrarMascotas, setMostrarMascotas] = useState(false);
  const [mostrarGrafo, setMostrarGrafo] = useState(false);
  const [nuevaEspecie, setNuevaEspecie] = useState<SpeciesId>('lobo');
  const [nuevoSexo, setNuevoSexo] = useState<'m' | 'f'>('f');
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [vista, setVista] = useState<'3d' | '2d'>('3d');
  const applySpeed = useCallback((speed: number) => {
    setSpeed(speed);
    if (speed >= 10) {
      setVista('2d');
      setMensaje('Velocidad alta: vista 2D activada para ahorrar recursos.');
      window.setTimeout(() => setMensaje(null), 2500);
    }
  }, [setSpeed]);
  const [seguirCamara, setSeguirCamara] = useState(() => readUiSettings().seguirCamara);
  const [altoContraste, setAltoContraste] = useState(() => readUiSettings().altoContraste);
  const [reducirMovimiento, setReducirMovimiento] = useState(() => readUiSettings().reducirMovimiento);
  const [sonido, setSonido] = useState(() => readUiSettings().sonido);
  const [volumen, setVolumen] = useState(getAudioVolume());
  const lastEventCountRef = useRef(0);
  const [cine, setCine] = useState(false);
  const [libre, setLibre] = useState(false);
  const mapWrapRef = useRef<HTMLDivElement>(null);
  const [inmersivo, setInmersivo] = useState(true);
  const [panelOpciones, setPanelOpciones] = useState(false);
  const cameraMode = seguirCamara ? 'seguir' : libre ? 'libre' : cine ? 'cine' : 'orbita';
  const setCameraMode = (mode: 'orbita' | 'seguir' | 'libre' | 'cine') => {
    setSeguirCamara(mode === 'seguir');
    setLibre(mode === 'libre');
    setCine(mode === 'cine');
  };
  const [filtroEvento, setFiltroEvento] = useState<string | null>(null);
  const [pagina, setPagina] = useState<'mundo' | 'registro' | 'ayuda'>('mundo');

  useEffect(() => {
    try {
      localStorage.setItem('tamaguchi-ui-settings', JSON.stringify({ altoContraste, reducirMovimiento, seguirCamara, sonido }));
    } catch {
      // Almacenamiento no disponible.
    }
  }, [altoContraste, reducirMovimiento, seguirCamara, sonido]);
  const [modo, setModo] = useState<'observar' | 'inspeccionar' | 'administrar'>('observar');
  const [selectedLocation, setSelectedLocation] = useState<LocationId>('pradera');
  const [fps, setFps] = useState<number | null>(null);
  const [renderStats, setRenderStats] = useState<{
    drawCalls: number;
    visibleAnimals: number;
    totalAnimals: number;
    modelsLoaded: number;
    lods: [number, number, number, number];
    frameMsAvg: number;
    frameMsP95: number;
    frameMsMax: number;
  } | null>(null);
  const teleportAnimal = useWorld((s) => s.teleportAnimal);
  const giveWorldResources = useWorld((s) => s.giveWorldResources);
  const worldRef = useRef(world);
  useEffect(() => {
    worldRef.current = world;
  }, [world]);

  useEffect(() => {
    const id = setInterval(() => tick(), 1000);
    return () => clearInterval(id);
  }, [tick]);

  useEffect(() => { setAudioMuted(!sonido); setAudioVolume(volumen); }, [sonido, volumen]);

  useEffect(() => {
    const eventos = worldRef.current.eventos;
    const prev = lastEventCountRef.current;
    const now = eventos.length;
    if (now > prev) {
      const last = eventos[eventos.length - 1];
      if (last && sonido) playEventSound(last.tipo);
      lastEventCountRef.current = now;
    } else if (prev === 0) {
      lastEventCountRef.current = now;
    }
  }, [world.eventos.length, sonido]);

  useEffect(() => {
    if (!selectedId || !sonido) return;
    const animal = worldRef.current.animales.find((a) => a.id === selectedId);
    if (animal) playSpeciesSound(animal.especie, 0.75);
  }, [selectedId, sonido]);

  useEffect(() => () => saveNow(), [saveNow]);

  useEffect(() => {
    // Sincroniza con el API nativo: si el usuario sale con Esc, se cierra el modo.
    const onChange = () => {
      if (document.fullscreenElement === mapWrapRef.current) setInmersivo(true);
      else if (!document.fullscreenElement) setInmersivo(false);
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // Bloquea el scroll del documento mientras la simulación ocupa la pantalla.
  useEffect(() => {
    if (!inmersivo) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [inmersivo]);

  const alternarPantallaCompleta = useCallback(() => {
    if (inmersivo) {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      setInmersivo(false);
      return;
    }
    const element = mapWrapRef.current;
    // Intento nativo; si el navegador lo bloquea, el modo CSS sigue funcionando.
    if (element && document.fullscreenEnabled && element.requestFullscreen) {
      void element.requestFullscreen().catch(() => {});
    }
    setInmersivo(true);
  }, [inmersivo]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (libre && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE'].includes(e.code)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setPaused(!world.pausado);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        setModo((m) => (m === 'observar' ? 'inspeccionar' : m === 'inspeccionar' ? 'administrar' : 'observar'));
      } else if (e.key.toLowerCase() === 'm') {
        setVista((v) => (v === '3d' ? '2d' : '3d'));
      } else if (e.key.toLowerCase() === 'f' && e.shiftKey) {
        alternarPantallaCompleta();
      } else if (e.key.toLowerCase() === 'f') {
        setSeguirCamara(!seguirCamara);
        setLibre(false);
        setCine(false);
      } else if (e.key.toLowerCase() === 'v') {
        setLibre(!libre);
        setSeguirCamara(false);
        setCine(false);
      } else if (e.key.toLowerCase() === 's') {
        saveNow();
      } else if (e.key === '1' || e.key === '2' || e.key === '3') {
        applySpeed([1, 10, 60][Number(e.key) - 1]);
      } else if (e.key === 'Escape') {
        if (inmersivo) alternarPantallaCompleta();
        else select(null);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [world.pausado, select, saveNow, setPaused, seguirCamara, libre, inmersivo, alternarPantallaCompleta, applySpeed]);

  const selected = useMemo(
    () => world.animales.find((a) => a.id === selectedId) ?? null,
    [world.animales, selectedId],
  );
  const stats = worldStats(world);
  const vivos = world.animales.filter((a) => a.viva);

  const porUbicacion = useMemo(() => {
    const map = new Map<LocationId, Animal[]>();
    for (const loc of LOCATION_LIST) map.set(loc.id, []);
    for (const animal of vivos) map.get(animal.ubicacion)?.push(animal);
    return map;
  }, [vivos]);

  const agregar = () => {
    const id = createAnimal({
      especie: nuevaEspecie,
      sexo: nuevoSexo,
      nombre: nuevoNombre.trim() || undefined,
      edadDias: 8,
      ubicacion: 'aldea',
    });
    setMensaje(id ? 'Animal creado.' : 'No se pudo crear el animal.');
    setNuevoNombre('');
  };

  const exportar = async () => {
    const json = exportWorld();
    try {
      await navigator.clipboard.writeText(json);
      setMensaje('Mundo exportado al portapapeles.');
    } catch {
      setMensaje(json.slice(0, 120) + '…');
    }
  };

  const importar = () => {
    const json = window.prompt('Pega el JSON del mundo:');
    if (!json) return;
    const res = importWorld(json);
    setMensaje(res.ok ? 'Mundo importado.' : res.error ?? 'No se pudo importar.');
  };

  return (
    <>
      <a href="#world-main" className="skip-link">Saltar al contenido principal</a>
      <section id="world-main" className={`world-panel ${altoContraste ? 'high-contrast' : ''} ${reducirMovimiento ? 'reduce-motion' : ''}`} aria-labelledby="world-title">
      <div className="world-head">
        <div>
          <p className="world-kicker">Simulación 1.3 · administrador</p>
          <h2 id="world-title">Mundo</h2>
          <p className="world-subtitle">
            Los animales deciden solos. Tú observas, ajustas reglas y corriges situaciones.
          </p>
        </div>
        <div className="world-clock">
          <strong>Día {world.dia}</strong>
          <span>{formatTime(world.minuto)}</span>
          <small>{SEASON_LABELS[world.estacion]} · {world.pausado ? 'pausado' : `x${world.velocidad}`}</small>
        </div>
      </div>

      <div className="world-mode-row" role="group" aria-label="Modo de interfaz">
        {(['observar', 'inspeccionar', 'administrar'] as const).map((m) => (
          <button
            key={m}
            type="button"
            className={modo === m ? 'active' : ''}
            title={m === 'observar' ? 'Ver la simulación sin paneles de edición' : m === 'inspeccionar' ? 'Ver detalles del animal/ubicación seleccionados' : 'Crear, curar, mover y controlar el mundo'}
            onClick={() => setModo(m)}
          >
            {m}
          </button>
        ))}
        <small className="world-note">Observar=ver · Inspeccionar=detalles · Administrar=control total. Atajos: Tab modo · M vista · F seguir · V libre · S guardar · 1/2/3 velocidad · Esc deseleccionar</small>
      </div>

      <nav className="world-navbar" aria-label="Controles de simulación">
        <button type="button" onClick={() => setPaused(!world.pausado)}>
          {world.pausado ? 'Reanudar' : 'Pausar'}
        </button>
        <select value={vista} onChange={(e) => setVista(e.target.value as '3d' | '2d')} aria-label="Vista">
          <option value="3d">Vista 3D</option>
          <option value="2d">Vista 2D</option>
        </select>
        <select value={cameraMode} onChange={(e) => setCameraMode(e.target.value as 'orbita' | 'seguir' | 'libre' | 'cine')} aria-label="Cámara">
          <option value="orbita">Órbita</option>
          <option value="seguir">Seguir</option>
          <option value="libre">Libre</option>
          <option value="cine">Cine</option>
        </select>
        <select value={world.velocidad} onChange={(e) => applySpeed(Number(e.target.value))} aria-label="Velocidad">
          <option value={1}>x1</option>
          <option value={10}>x10</option>
          <option value={60}>x60</option>
        </select>
        <button type="button" className={sonido ? 'active' : ''} onClick={() => { setSonido((v) => !v); playUiSound('toggle'); }}>
          Sonido {sonido ? 'on' : 'off'}
        </button>
        {sonido && (
          <label className="world-note" style={{display:'inline-flex',alignItems:'center',gap:6}}>
            Vol
            <input type="range" min={0} max={1} step={0.05} value={volumen} onChange={(e)=>setVolumen(Number(e.target.value))} aria-label="Volumen" />
          </label>
        )}
        <button type="button" className={inmersivo ? 'active' : ''} onClick={alternarPantallaCompleta}>
          {inmersivo ? 'Salir' : 'Pantalla completa'}
        </button>
        <details className="world-menu">
          <summary>Más</summary>
          <div className="world-menu-panel">
            <button type="button" onClick={() => setPagina('mundo')}>Mundo</button>
            <button type="button" onClick={() => setPagina('registro')}>Registro</button>
            <button type="button" onClick={() => setPagina('ayuda')}>Ayuda</button>
            <button type="button" onClick={() => setMostrarMascotas((v) => !v)}>Animales</button>
            <button type="button" onClick={() => setMostrarGrafo((v) => !v)}>Grafo</button>
            <button type="button" className={panelOpciones ? 'active' : ''} onClick={() => setPanelOpciones((v) => !v)}>Opciones</button>
            <button type="button" className={altoContraste ? 'active' : ''} onClick={() => setAltoContraste((v) => !v)}>Alto contraste</button>
            <button type="button" className={reducirMovimiento ? 'active' : ''} onClick={() => setReducirMovimiento((v) => !v)}>Reducir movimiento</button>
            <button type="button" onClick={() => setTime(world.dia + 1, world.minuto)}>+1 día</button>
            <button type="button" onClick={() => setTime(world.dia, 6 * 60)}>Amanecer</button>
            <button type="button" onClick={() => setTime(world.dia, 22 * 60)}>Noche</button>
            <button type="button" onClick={saveNow}>Guardar</button>
            <button type="button" onClick={exportar}>Exportar</button>
            <button type="button" onClick={importar}>Importar</button>
            <button type="button" className="danger" onClick={() => { if (window.confirm('¿Reiniciar el mundo?')) resetWorld(); }}>Reiniciar</button>
          </div>
        </details>
      </nav>

      <div className="world-metrics">
        <span><strong>{stats.vivos}</strong> vivos</span>
        <span><strong>{stats.adultos}</strong> adultos</span>
        <span><strong>{stats.crias}</strong> crías</span>
        <span><strong>{stats.heridos}</strong> heridos</span>
        <span><strong>{Math.round(stats.parejas)}</strong> parejas</span>
        <span><strong>{Math.round(world.refugio)}%</strong> refugio</span>
        <span><strong>{fps ?? '—'}</strong> FPS</span>
        {(() => {
          const vivos = world.animales.filter((a) => a.viva);
          if (!vivos.length) return null;
          const avgGen = vivos.reduce((s, a) => s + (a.generacion ?? 0), 0) / vivos.length;
          const maxGen = vivos.reduce((m, a) => Math.max(m, a.generacion ?? 0), 0);
          const avgFit = vivos.reduce((s, a) => s + (a.aprendizaje?.fitness ?? 0), 0) / vivos.length;
          const conApr = vivos.filter((a) => (a.aprendizaje?.totalUpdates ?? 0) > 0);
          const ganancia = conApr.length
            ? conApr.reduce((s, a) => s + ((a.aprendizaje?.averageReward ?? 0) - (a.aprendizaje?.baselineAverageReward ?? 0)), 0) /
              conApr.length
            : 0;
          return (
            <>
              <span><strong>{avgGen.toFixed(1)}</strong> gen media</span>
              <span><strong>{maxGen}</strong> gen máx</span>
              <span><strong>{(avgFit * 100).toFixed(0)}%</strong> fitness</span>
              <span><strong>{ganancia >= 0 ? '+' : ''}{ganancia.toFixed(3)}</strong> aprendizaje</span>
            </>
          );
        })()}
        {modo === 'administrar' && renderStats && (
          <span>
            <strong>{renderStats.drawCalls}</strong> llamadas · {renderStats.visibleAnimals}/{renderStats.totalAnimals} visibles ·{' '}
            {renderStats.modelsLoaded} con GLB · LOD {renderStats.lods.slice(0, 3).join('/')} ·{' '}
            {renderStats.frameMsAvg.toFixed(1)}ms avg / {renderStats.frameMsP95.toFixed(1)}ms p95 / {renderStats.frameMsMax.toFixed(1)}ms máx
          </span>
        )}
        {world.catastrofe && (
          <span className="world-alert">
            {CATASTROPHE_LABELS[world.catastrofe.tipo]} · {world.catastrofe.diasRestantes} días
          </span>
        )}
      </div>

      {mostrarGrafo && (
        <SocialGraph
          world={world}
          selectedId={selectedId}
          onSelect={(id) => select(id)}
          onClose={() => setMostrarGrafo(false)}
        />
      )}

      {mostrarMascotas && (
        <div className="world-pets" aria-label="Lista de animales">
          <div className="world-pets-head">
            <h3>Animales</h3>
            <div className="world-admin-row">
              <button type="button" onClick={() => vivos.forEach((a) => healAnimal(a.id))}>Curar a todos</button>
              <button type="button" onClick={() => vivos.forEach((a) => giveResources(a.id))}>Dar comida a todos</button>
              <button type="button" onClick={() => setMostrarMascotas(false)}>Cerrar</button>
            </div>
          </div>
          <ul className="world-pets-list">
            {vivos.map((a) => (
              <li key={a.id} className={a.id === selectedId ? 'selected' : ''} onClick={() => select(a.id)}>
                <span className="world-pets-name">
                  {SPECIES[a.especie].emoji} {a.nombre}
                </span>
                <span>{SPECIES[a.especie].nombre} · {STAGE_LABELS[a.stage]} · {LOCATIONS[a.ubicacion].nombre}</span>
                <span>Vida {Math.round(a.salud.vida)} · Hambre {Math.round(a.necesidades.hambre)} · Sueño {Math.round(a.necesidades.sueno)}</span>
                <span className="world-pets-actions">
                  <button type="button" onClick={(e) => { e.stopPropagation(); giveResources(a.id); }}>Alimentar</button>
                  <button type="button" onClick={(e) => { e.stopPropagation(); healAnimal(a.id); }}>Curar</button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {pagina === 'mundo' && (<>
      <div className="world-layout">
        <div className={`world-map-wrap ${inmersivo ? 'world-immersive' : ''}`} ref={mapWrapRef}>
          {inmersivo && (
            <div className="world-fs-bar" role="toolbar" aria-label="Controles de pantalla completa">
              <span className="world-fs-clock">
                Día {world.dia} · {formatTime(world.minuto)} · {world.pausado ? 'pausado' : `x${world.velocidad}`}
              </span>
              <button type="button" onClick={() => setPaused(!world.pausado)}>
                {world.pausado ? 'Reanudar' : 'Pausar'}
              </button>
              {[1, 10, 60].map((speed) => (
                <button
                  key={speed}
                  type="button"
                  className={world.velocidad === speed ? 'active' : ''}
                  onClick={() => applySpeed(speed)}
                >
                  x{speed}
                </button>
              ))}
              <button type="button" onClick={() => setVista(vista === '3d' ? '2d' : '3d')}>
                {vista === '3d' ? 'Vista 2D' : 'Vista 3D'}
              </button>
              <button type="button" className={panelOpciones ? 'active' : ''} onClick={() => setPanelOpciones((v) => !v)}>
                Opciones
              </button>
              {vista === '3d' && (
                <button
                  type="button"
                  onClick={() =>
                    setCameraMode(
                      cameraMode === 'orbita' ? 'seguir' : cameraMode === 'seguir' ? 'libre' : cameraMode === 'libre' ? 'cine' : 'orbita',
                    )
                  }
                >
                  Cámara: {cameraMode}
                </button>
              )}
              <button type="button" className="world-fs-close" onClick={alternarPantallaCompleta}>
                Salir
              </button>
            </div>
          )}
          {vista === '3d' ? (
            <Suspense fallback={<div className="world-3d world-3d-loading">Cargando vista 3D…</div>}>
              <WorldScene3D
                world={world}
                selectedId={selectedId}
                selectedLocation={selectedLocation}
                followId={seguirCamara ? selectedId : null}
                soundEnabled={sonido}
                cine={cine}
                libre={libre}
                onSelect={(id) => select(id)}
                onSelectLocation={setSelectedLocation}
                onFps={setFps}
                onStats={setRenderStats}
              />
            </Suspense>
          ) : (
          <div className={`world-map weather-${world.reglas.clima} season-${world.estacion} catastrofe-${world.catastrofe?.tipo ?? 'ninguna'} ${world.minuto >= 20 * 60 || world.minuto < 6 * 60 ? 'night' : 'day'}`} role="img" aria-label={`Mapa del mundo con ${stats.vivos} animales`}>
            <svg className="world-links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {[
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
              ].map(([a, b]) => (
                <line
                  key={`${a}-${b}`}
                  x1={LOCATIONS[a as LocationId].x}
                  y1={LOCATIONS[a as LocationId].y}
                  x2={LOCATIONS[b as LocationId].x}
                  y2={LOCATIONS[b as LocationId].y}
                />
              ))}
            </svg>

            {LOCATION_LIST.map((loc) => {
              const animals = porUbicacion.get(loc.id) ?? [];
              return (
                <button
                  key={loc.id}
                  type="button"
                  className={`world-location ${loc.id === selectedLocation ? 'selected' : ''}`}
                  style={{ left: `${loc.x}%`, top: `${loc.y}%`, '--world-loc-color': loc.color } as CSSProperties}
                  onClick={() => setSelectedLocation(loc.id)}
                  aria-pressed={loc.id === selectedLocation}
                >
                  <strong>{loc.nombre}</strong>
                  <small>{animals.length} aquí</small>
                </button>
              );
            })}

            {vivos.map((animal) => {
              const loc = LOCATIONS[animal.ubicacion];
              const index = (porUbicacion.get(animal.ubicacion) ?? []).findIndex((a) => a.id === animal.id);
              const angle = index * 2.399963 + animal.id.length * 0.35;
              const radius = 2.8 + Math.sqrt(index + 1) * 1.15;
              return (
                <div
                  key={animal.id}
                  className="world-animal-slot"
                  style={{
                    left: `${loc.x + Math.cos(angle) * radius}%`,
                    top: `${loc.y + Math.sin(angle) * radius}%`,
                  }}
                >
                  <AnimalDot
                    animal={animal}
                    selected={animal.id === selectedId}
                    onSelect={() => select(animal.id)}
                  />
                </div>
              );
            })}
          </div>
          )}

          <div className="world-locations">
            {LOCATION_LIST.map((loc) => (
              <span key={loc.id}>
                <i style={{ background: loc.color }} />
                {loc.nombre}: {loc.tareas.slice(0, 2).join(', ')}
              </span>
            ))}
          </div>
        </div>

        {panelOpciones && (
          <aside className="world-sidebar open">
          <button type="button" className="world-fs-close" onClick={() => setPanelOpciones(false)}>Cerrar opciones</button>
          <LocationPanel
            locationId={selectedLocation}
            world={world}
            selectedId={selectedId}
            onSelect={select}
            onTeleport={() => {
              if (selectedId) teleportAnimal(selectedId, selectedLocation);
            }}
            onSupply={() => giveWorldResources()}
          />
          <Inspector world={world} animal={selected} />

          <div className="world-admin world-create">
            <h4>Crear animal</h4>
            <div className="world-admin-row">
              <input
                value={nuevoNombre}
                onChange={(e) => setNuevoNombre(e.target.value)}
                placeholder="Nombre (opcional)"
                aria-label="Nombre del animal"
              />
              <select value={nuevaEspecie} onChange={(e) => setNuevaEspecie(e.target.value as SpeciesId)} aria-label="Especie">
                {SPECIES_LIST.map((s) => (
                  <option key={s.id} value={s.id}>{s.nombre}</option>
                ))}
              </select>
              <select value={nuevoSexo} onChange={(e) => setNuevoSexo(e.target.value as 'm' | 'f')} aria-label="Sexo">
                <option value="f">Hembra</option>
                <option value="m">Macho</option>
              </select>
              <button type="button" onClick={agregar}>Crear</button>
            </div>
          </div>

          <div className="world-admin">
            <h4>Eventos y población</h4>
            <div className="world-admin-row">
              {(['sequia', 'tormenta', 'plaga', 'incendio'] as CatastropheType[]).map((tipo) => (
                <button key={tipo} type="button" onClick={() => triggerCatastrophe(tipo)}>
                  {CATASTROPHE_LABELS[tipo]}
                </button>
              ))}
            </div>
            <div className="world-admin-row">
              <button type="button" onClick={() => populate(10)}>Añadir 10 animales</button>
              <button type="button" onClick={() => populate(40)}>Añadir 40 (LOD)</button>
            </div>
          </div>

          <div className="world-admin">
            <h4>Reglas del mundo</h4>
            {([
              ['agresividad', 'Agresividad'],
              ['escasez', 'Escasez'],
              ['natalidad', 'Natalidad'],
            ] as const).map(([key, label]) => (
              <label key={key} className="world-rule">
                <span>{label}: {world.reglas[key]}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={world.reglas[key]}
                  onChange={(e) => setRules({ [key]: Number(e.target.value) })}
                />
              </label>
            ))}
            <label className="world-rule">
              <span>Clima</span>
              <select
                value={world.reglas.clima}
                onChange={(e) => setRules({ clima: e.target.value as typeof world.reglas.clima })}
              >
                <option value="templado">Templado</option>
                <option value="lluvia">Lluvia</option>
                <option value="sequia">Sequía</option>
                <option value="frio">Frío</option>
                <option value="nieve">Nieve</option>
                <option value="ola_calor">Ola de calor</option>
                <option value="ola_frio">Ola de frío</option>
                <option value="tormenta">Tormenta</option>
                <option value="niebla">Niebla</option>
              </select>
            </label>
            <label className="world-rule">
              <input
                type="checkbox"
                checked={world.reglas.evolucion}
                onChange={(e) => setRules({ evolucion: e.target.checked })}
              />
              <span>Evolución</span>
            </label>
          </div>

          {mensaje && <p className="world-message" role="status">{mensaje}</p>}
        </aside>
        )}
      </div>

      </>) }

      {pagina === 'registro' && (
      <div className="world-log world-log-page">
        <h3>Registro del mundo</h3>
        <p className="world-note">Historial de eventos por categoría. Usa los filtros para revisar nacimientos, muertes, social, conflictos y eventos del mundo.</p>
        {(() => {
          const total = world.eventos.length;
          const nac = world.eventos.filter(e=>e.tipo==='nacimiento').length;
          const muertes = world.eventos.filter(e=>e.tipo==='muerte').length;
          const conflictos = world.eventos.filter(e=>e.tipo==='conflicto').length;
          const causas: Record<string, number> = {};
          for (const a of world.animales) if (!a.viva && a.causaMuerte) causas[a.causaMuerte] = (causas[a.causaMuerte] ?? 0) + 1;
          const evo = (world.evolucionStats ?? []).slice(-12);
          const last = evo[evo.length - 1];
          const vivos = world.animales.filter(a=>a.viva);
          const porEspecie = vivos.reduce<Record<string, number>>((acc,a)=>{acc[a.especie]=(acc[a.especie]??0)+1; return acc;}, {});
          const porZona = vivos.reduce<Record<string, number>>((acc,a)=>{acc[a.ubicacion]=(acc[a.ubicacion]??0)+1; return acc;}, {});
          const topZona = Object.entries(porZona).sort((a,b)=>b[1]-a[1])[0];
          return (
            <div className="world-note">
              <p><strong>{total}</strong> eventos · <strong>{nac}</strong> nacimientos · <strong>{muertes}</strong> muertes · <strong>{conflictos}</strong> conflictos · <strong>{vivos.length}</strong> vivos</p>
              <p>Causas de muerte: {Object.keys(causas).length ? Object.entries(causas).map(([k,v])=>`${k}: ${v}`).join(' · ') : 'sin muertes registradas'}</p>
              <p>Supervivencia por especie (vivos): {Object.entries(porEspecie).map(([k,v])=>`${k} ${v}`).join(' · ') || '—'}</p>
              <p>Zona con más población: {topZona ? `${topZona[0]} (${topZona[1]})` : '—'} · Tamaño promedio actual: {(vivos.reduce((s,a)=>s+(a.fenotipo?.escala ?? 1),0)/Math.max(1,vivos.length)).toFixed(2)}</p>
              <p>Evolución reciente: {evo.length ? evo.slice(-6).map((e)=>`D${e.dia ?? '?'} gen ${e.generacion} vivos ${e.vivos ?? '?'} nac ${e.nacimientos ?? 0}`).join(' | ') : 'sin snapshots aún (avanza días)'}</p>
              {evo.length > 1 && <p>Tendencia: {evo.slice(-5).map((e)=>`D${e.dia ?? '?'}:${e.vivos ?? '?'}v/${e.muertes ?? 0}m`).join(' → ')}</p>}
              {last?.genesPromedio && <p>Genes promedio (último): vel {last.genesPromedio.velocidad.toFixed(1)} · res {last.genesPromedio.resistencia.toFixed(1)} · fuerza {last.genesPromedio.fuerza.toFixed(1)} · tam { (last.tamanoPromedio ?? 1).toFixed(2)}</p>}
              {last?.porBioma && <p>Supervivencia por bioma (% vivos/total, descriptivo): {Object.entries(last.porBioma).map(([k,v])=>`${k}: ${v}%`).join(' · ')}</p>}
              {last?.biomas && <p>Biomas (vivos/total/muertes): {Object.entries(last.biomas).map(([k,v])=>`${k}: ${v.vivos}/${v.total} (muertes ${v.muertes})`).join(' · ')}</p>}
              {last?.linajeTop && <p>Linaje con más individuos vivos: {last.linajeTop}{last.linajesTop?.length ? ` · Top: ${last.linajesTop.map((l)=>`${l.linaje} (${l.vivos})`).join(', ')}` : ''}</p>}
              {last?.conAprendizaje !== undefined && <p>Aprendizaje: reward promedio {last.aprendizajePromedio ?? 0} · animales con updates {last.conAprendizaje ?? 0}{last.mejoraAprendizaje !== undefined ? ` · mejora vs inicial ${last.mejoraAprendizaje.toFixed(3)}` : ''}</p>}
              {evo.length > 0 && <p>Causas (acumuladas): {Object.entries(evo[evo.length-1]?.causas ?? causas).map(([k,v])=>`${k}: ${v}`).join(' · ') || '—'}</p>}
            </div>
          );
        })()}
        <div className="world-admin-row">
          <button type="button" className={!filtroEvento ? 'active' : ''} onClick={() => setFiltroEvento(null)}>Todos</button>
          {(['nacimiento', 'muerte', 'social', 'conflicto', 'mundo', 'hambriento', 'caza_fallida', 'herido'] as const).map((t) => (
            <button key={t} type="button" className={filtroEvento===t?'active':''} onClick={() => setFiltroEvento(t)}>{t}</button>
          ))}
        </div>
        <ul aria-live="polite">
          {[...world.eventos]
            .reverse()
            .filter((e) => !filtroEvento || e.tipo === filtroEvento)
            .slice(0, 300)
            .map((e, i) => (
            <li key={`${e.dia}-${e.minuto}-${i}-${e.tipo}`} className={`world-event ${e.tipo}`}>
              <span>Día {e.dia} · {formatTime(e.minuto)}</span>
              <strong>[{e.tipo}]</strong> {e.texto}
            </li>
          ))}
          {!world.eventos.length && <li className="world-note">Todavía no ha pasado nada.</li>}
        </ul>
      </div>
      )}

      {pagina === 'ayuda' && (
      <div className="world-help-page">
        <h3>Ayuda de la simulación</h3>
        <div className="world-help-grid">
          <section className="world-help-card"><h4>Objetivo</h4><p>Observa y administra un ecosistema autónomo. Los animales toman decisiones por utilidad + red neuronal, aprenden con recompensas y se adaptan al clima, estaciones y eventos.</p></section>
          <section className="world-help-card"><h4>Animales y especies</h4><p>Hay 8 especies (conejo, ciervo, lobo, zorro, castor, búho, mapache, oso). Cada una tiene dieta, sociabilidad, ritmo de necesidades y roles posibles distintos. Cada individuo tiene genes y personalidad propios (variantes).</p></section>
          <section className="world-help-card"><h4>Necesidades y salud</h4><p>Hambre, sed, sueño, seguridad, social e higiene suben con el tiempo. Si hambre/sed llegan muy alto o hay heridas/infección, la vida baja. Comer, beber, dormir, descansar y curar ayudan a recuperarse.</p></section>
          <section className="world-help-card"><h4>Red neuronal</h4><p>Cada animal tiene un cerebro 28-32-22. Las entradas representan necesidades, entorno, recursos locales, clima/estación, peligro y contexto; las salidas sesgan la utilidad de 22 acciones. La red no reemplaza la lógica de supervivencia: la complementa.</p></section>
          <section className="world-help-card"><h4>Aprendizaje y memoria</h4><p>Después de actuar, el animal compara estado antes/después y obtiene una recompensa. Ajusta pesos (feedback/TD) y guarda memoria episódica (qué pasó, dónde y resultado: comida, agua, peligro, refugio). Esa memoria influye en decisiones y destinos futuros.</p></section>
          <section className="world-help-card"><h4>Habilidades y roles</h4><p>Habilidades: recolección, caza, construcción, medicina, social, combate, enseñanza. Roles: líder, médico, maestro, constructor, recolector, explorador, guardián, cazador, cuidador, mediador, aprendiz. Los roles influyen en comportamiento y apoyo al grupo.</p></section>
          <section className="world-help-card"><h4>Reproducción y herencia</h4><p>Adultos compatibles pueden cortejar y reproducirse. Las crías heredan mezcla de genes/personalidad y cerebro de padres, con mutación pequeña. Así aparecen variantes y evolución entre generaciones.</p></section>
          <section className="world-help-card"><h4>Clima, zonas y recursos dinámicos</h4><p>Primavera/verano/otoño/invierno y eventos cambian necesidades y riesgos. La comida/agua/vegetación/materiales/medicina y las presas se agotan y regeneran por zona según bioma, estación y clima; esto obliga a migrar. Los animales planifican rutas a objetivos (comida/agua/refugio) y replanifican si fallan.</p></section>
          <section className="world-help-card"><h4>Cadena alimentaria y adaptación</h4><p>Los herbívoros dependen de vegetación/comida, los omnívoros usan comida y presas, y los carnívoros dependen de presas/caza. Cazar consume presas locales y su abundancia afecta el éxito. El clima/bioma genera selección natural. El Registro muestra evolución, causas de muerte, supervivencia por especie/bioma y linajes.</p></section>
          <section className="world-help-card"><h4>Controles</h4><p>Espacio pausa, Tab modo, M vista, F seguir, V libre, S guardar, 1/2/3 velocidad, Esc deseleccionar. Desde Administrar puedes crear, curar, alimentar, mover, mutar o forzar eventos.</p></section>
          <section className="world-help-card"><h4>Ejemplos visuales</h4><p>🐰 herbívoro (pradera/bosque) · 🦌 herbívoro veloz · 🐺 carnívoro de manada · 🦊 omnívoro curioso · 🦫 constructor de río · 🦉 nocturno volador · 🦝 oportunista · 🐻 fuerte/solitario. Los colores/tamaños varían por fenotipo heredado.</p></section>
          <section className="world-help-card"><h4>Consejo de supervivencia</h4><p>Si una población baja, revisa agua (río), comida local y clima. En sequía/frío los animales consumen más: conviene dar recursos, refugio o moverlos a zonas seguras.</p></section>
        </div>
      </div>
      )}
    </section>
    </>
  );
}
