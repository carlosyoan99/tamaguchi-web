import { Icon } from './Icon';
import { getBrain, useGame } from '../store';
import { serializeBrainExport } from '../ai/brain-io';

export function Memorial() {
  const pet = useGame((s) => s.pet);
  const reset = useGame((s) => s.reset);
  const monedas = useGame((s) => s.monedas);

  const handleExport = () => {
    const brain = getBrain();
    const blob = new Blob([serializeBrainExport(brain)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tamaguchi-brain-${brain.seed}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="memorial" role="dialog" aria-modal="true" aria-labelledby="memorial-title">
      <div className="memorial-card">
        <h2 id="memorial-title">En memoria de {pet.nombre}</h2>
        <p>
          Vivió {Math.floor(pet.edadMinutos / 1440)} días y murió por{' '}
          {pet.muerte === 'edad' ? 'vejez' : 'negligencia'}.
        </p>
        <ul className="memorial-stats">
          <li>Care mistakes: {pet.careMistakes}</li>
          <li>Disciplina: {Math.round(pet.disciplina)}</li>
          <li>Peso final: {Math.round(pet.peso)}</li>
          <li>Monedas: {monedas}</li>
        </ul>
        <div className="memorial-actions">
          <button onClick={handleExport}>
            <Icon name="brain" size={14} /> Exportar cerebro
          </button>
          <button
            onClick={() => {
              if (window.confirm('¿Empezar una nueva mascota?')) reset();
            }}
          >
            Nuevo huevo
          </button>
        </div>
      </div>
    </div>
  );
}
