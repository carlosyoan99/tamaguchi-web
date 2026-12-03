import { useRef, useState } from 'react';
import { Brain } from '../ai/brain';
import { serializeBrainExport } from '../ai/brain-io';
import { randomSeed } from '../ai/rng';
import { getBrain, TIME_SCALES, useGame } from '../store';
import { Icon } from './Icon';
import { PET_ACTIONS, type PetAction } from '../types';

type Tab = 'habitos' | 'metricas' | 'laboratorio';

const ACTION_LABELS: Record<PetAction, string> = {
  comer: 'Comer',
  beber: 'Beber',
  dormir: 'Dormir',
  limpiarse: 'Limpiarse',
  jugar: 'Jugar',
  deambular: 'Deambular',
  buscar_dueno: 'Buscar dueño',
};

const pct = (value: number | null): string =>
  value === null ? '—' : `${(value * 100).toFixed(1)} %`;

const dec = (value: number | null, digits = 3): string =>
  value === null ? '—' : value.toFixed(digits);

export function BrainPanel() {
  const pet = useGame((s) => s.pet);
  const debug = useGame((s) => s.debug);
  const timeScale = useGame((s) => s.timeScale);
  const brainRevision = useGame((s) => s.brainRevision);
  const forcePetAction = useGame((s) => s.forcePetAction);
  const resetBrain = useGame((s) => s.resetBrain);
  const importBrain = useGame((s) => s.importBrain);
  const setTimeScale = useGame((s) => s.setTimeScale);

  const [tab, setTab] = useState<Tab>('habitos');
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const [compare, setCompare] = useState(() => new Brain(undefined, randomSeed()));
  const fileRef = useRef<HTMLInputElement>(null);

  // brainRevision se lee para que importar/reiniciar repinte el panel al instante.
  void brainRevision;
  const brain = getBrain();
  const metrics = brain.metrics();
  const habits = brain.habits();
  const decision = brain.lastDecision;
  const estadoActual = brain.encode(pet);
  const probsA = brain.net.forward(estadoActual).probs;
  const probsB = compare.net.forward(estadoActual).probs;

  const handleExport = () => {
    const blob = new Blob([serializeBrainExport(brain)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `tamaguchi-brain-${brain.seed}.json`;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    URL.revokeObjectURL(url);
    setMensaje({ tipo: 'ok', texto: 'Cerebro exportado como JSON.' });
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    const texto = await file.text();
    const result = importBrain(texto);
    setMensaje(
      result.ok
        ? { tipo: 'ok', texto: 'Cerebro importado y validado.' }
        : { tipo: 'error', texto: result.error ?? 'No se pudo importar el cerebro.' },
    );
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleResetBrain = () => {
    if (
      !window.confirm('¿Reiniciar el cerebro? Se pierden pesos y hábitos; la partida se conserva.')
    ) {
      return;
    }
    resetBrain();
    setMensaje({ tipo: 'ok', texto: 'Cerebro reiniciado con una semilla nueva.' });
  };

  return (
    <section className="brain" aria-labelledby="brain-title">
      <div className="brain-head">
        <h2 id="brain-title">
          <Icon name="brain" size={18} /> Cerebro
        </h2>
        <p>Aprende imitando tus cuidados. Todo es local y verificable.</p>
      </div>

      <div className="tabs" role="tablist" aria-label="Secciones del cerebro">
        {(
          [
            ['habitos', 'Lo que he aprendido'],
            ['metricas', 'Métricas'],
            ['laboratorio', 'Laboratorio'],
          ] as [Tab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            aria-controls={`panel-${key}`}
            className={tab === key ? 'tab active' : 'tab'}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'habitos' && (
        <div id="panel-habitos" role="tabpanel" className="tab-panel">
          {habits.length === 0 ? (
            <p className="empty">
              Aún no hay hábitos suficientes. Cuida a tu mascota con acciones que tengan efecto: la
              red imita cada contexto repetido.
            </p>
          ) : (
            <ul className="habits">
              {habits.map((h) => (
                <li key={h.key} className="habit">
                  <div className="habit-top">
                    <span className="habit-context">{h.label}</span>
                    <strong>{ACTION_LABELS[h.accion]}</strong>
                  </div>
                  <div className="habit-bar">
                    <div className="habit-fill" style={{ width: `${h.confidence * 100}%` }} />
                  </div>
                  <div className="habit-meta">
                    <span>
                      {h.hits} de {h.total} veces
                    </span>
                    <span>{pct(h.confidence)} de confianza</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'metricas' && (
        <div id="panel-metricas" role="tabpanel" className="tab-panel">
          <div className="metric-grid">
            <div className="metric">
              <span>Pérdida</span>
              <strong>{dec(metrics.loss)}</strong>
            </div>
            <div className="metric">
              <span>Acierto imitando</span>
              <strong>{pct(metrics.top1)}</strong>
            </div>
            <div className="metric">
              <span>Entropía</span>
              <strong>{dec(metrics.entropy)}</strong>
            </div>
            <div className="metric">
              <span>Replay</span>
              <strong>{metrics.replaySize}</strong>
            </div>
            <div className="metric">
              <span>Entrenamientos</span>
              <strong>{metrics.trainCount}</strong>
            </div>
            <div className="metric">
              <span>Instinto / red / expl.</span>
              <strong>
                {metrics.counts.instinto} / {metrics.counts.red} / {metrics.counts.exploracion}
              </strong>
            </div>
            <div className="metric">
              <span>Latencia (última / media)</span>
              <strong>
                {dec(metrics.latencyLastMs, 3)} / {dec(metrics.latencyAvgMs, 3)} ms
              </strong>
            </div>
            <div className="metric">
              <span>Pesos finitos</span>
              <strong className={metrics.finite ? 'ok' : 'bad'}>
                {metrics.finite ? 'Sí' : 'No'}
              </strong>
            </div>
          </div>

          <div className="brain-output">
            <p className="brain-subtitle">
              Última decisión:{' '}
              <b>
                {decision
                  ? `${decision.source} → ${ACTION_LABELS[decision.action]}`
                  : 'sin decisiones todavía'}
              </b>
            </p>
            {PET_ACTIONS.map((action, i) => (
              <div key={action} className="prob-row">
                <span>{ACTION_LABELS[action]}</span>
                <div className="bar">
                  <div className="fill" style={{ width: `${(decision?.probs[i] ?? 0) * 100}%` }} />
                </div>
                <span>{pct(decision?.probs[i] ?? 0)}</span>
              </div>
            ))}
          </div>

          <div className="loss-curve">
            <p className="brain-subtitle">Curva de pérdida (últimos {brain.lossHistory.length})</p>
            <svg viewBox="0 0 100 40" width="100%" height="60" role="img" aria-label="Curva de pérdida">
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                points={brain.lossHistory
                  .map((v, i, a) => `${(i / Math.max(1, a.length - 1)) * 100},${40 - Math.min(1, v / 3) * 40}`)
                  .join(' ')}
              />
            </svg>
          </div>

          {debug && (
            <p className="raw-state">
              Estado (16): [{estadoActual.map((x) => x.toFixed(2)).join(', ')}]
            </p>
          )}
        </div>
      )}

      {tab === 'laboratorio' && (
        <div id="panel-laboratorio" role="tabpanel" className="tab-panel">
          <div className="lab-block">
            <h3>Velocidad del mundo</h3>
            <p className="lab-note">
              Multiplica el paso del tiempo en esta sesión. A ×60 un minuto real equivale a una hora
              simulada.
            </p>
            <div className="lab-row">
              {TIME_SCALES.map((scale) => (
                <button
                  key={scale}
                  className={timeScale === scale ? 'chip active' : 'chip'}
                  onClick={() => setTimeScale(scale)}
                  aria-pressed={timeScale === scale}
                >
                  ×{scale}
                </button>
              ))}
            </div>
          </div>

          <div className="lab-block">
            <h3>Pesos del cerebro</h3>
            <p className="lab-note">
              Topología 16-16-12-7 · semilla {brain.seed} · {metrics.trainCount} entrenamientos. El
              JSON se valida al importar: topología, dimensiones, NaN y replay.
            </p>
            <div className="lab-row">
              <button onClick={handleExport}>Exportar JSON</button>
              <button onClick={() => fileRef.current?.click()}>Importar JSON</button>
              <button className="danger" onClick={handleResetBrain}>
                Reiniciar cerebro
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                hidden
                aria-label="Importar cerebro"
                onChange={(e) => void handleImport(e.target.files?.[0])}
              />
            </div>
            {mensaje && (
              <p
                className={mensaje.tipo === 'ok' ? 'lab-result ok' : 'lab-result bad'}
                role="status"
              >
                {mensaje.texto}
              </p>
            )}
          </div>

          <div className="lab-block">
            <h3>Forzar una acción</h3>
            <p className="lab-note">Ejecuta una acción del pet sin entrenar la red.</p>
            <div className="lab-row wrap">
              {PET_ACTIONS.map((action) => (
                <button
                  key={action}
                  className="chip"
                  disabled={!pet.viva}
                  onClick={() => forcePetAction(action)}
                >
                  {ACTION_LABELS[action]}
                </button>
              ))}
            </div>
          </div>

          <div className="lab-block">
            <h3>Comparar cerebros A/B</h3>
            <p className="lab-note">
              A es el cerebro en uso; B es una red nueva sin entrenar con otra semilla. Ambos
              reciben el mismo estado actual.
            </p>
            <div className="ab-grid">
              <div className="ab-col">
                <p className="ab-title">
                  A · entrenado <small>semilla {brain.seed}</small>
                </p>
                {PET_ACTIONS.map((action, i) => (
                  <div key={action} className="prob-row">
                    <span>{ACTION_LABELS[action]}</span>
                    <div className="bar">
                      <div className="fill" style={{ width: `${probsA[i] * 100}%` }} />
                    </div>
                    <span>{pct(probsA[i])}</span>
                  </div>
                ))}
              </div>
              <div className="ab-col">
                <p className="ab-title">
                  B · nuevo <small>semilla {compare.seed}</small>
                </p>
                {PET_ACTIONS.map((action, i) => (
                  <div key={action} className="prob-row">
                    <span>{ACTION_LABELS[action]}</span>
                    <div className="bar">
                      <div className="fill alt" style={{ width: `${probsB[i] * 100}%` }} />
                    </div>
                    <span>{pct(probsB[i])}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="lab-row">
              <button onClick={() => setCompare(new Brain(undefined, randomSeed()))}>
                Nueva semilla B
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
