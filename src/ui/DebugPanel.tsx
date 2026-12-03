import { useGame } from '../store';
import { PET_ACTIONS } from '../types';

export function DebugPanel() {
  const brain = (window as any).__brain;
  const info = brain?.debugInfo?.();
  const pet = useGame((s) => s.pet);
  if (!info) return <pre>brain no inicializado</pre>;

  return (
    <div className="debug">
      <h4>DEBUG</h4>
      <div>
        Última decisión: <b>{info.lastDecision?.source}</b> → <b>{info.lastDecision?.action}</b>
      </div>
      <div>Replay: {info.replaySize}</div>
      <div>ε: {pet.epsilon.toFixed(3)}</div>
      <div style={{ marginTop: 8 }}>Salidas:</div>
      {PET_ACTIONS.map((a, i) => (
        <div key={a} className="dbg-row">
          <span>{a}</span>
          <div className="bar">
            <div className="fill" style={{ width: `${(info.lastDecision?.probs[i] ?? 0) * 100}%` }} />
          </div>
          <span>{((info.lastDecision?.probs[i] ?? 0) * 100).toFixed(1)}%</span>
        </div>
      ))}
      <div style={{ marginTop: 8 }}>
        Estado: [{info.lastDecision?.state.map((x: number) => x.toFixed(2)).join(', ')}]
      </div>
    </div>
  );
}
