import { Icon } from './Icon';
import type { DisplayMode } from '../types';

interface Props {
  onChoose: (mode: DisplayMode) => void;
}

export function Onboarding({ onChoose }: Props) {
  return (
    <div className="onboarding" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
      <div className="onboarding-card">
        <p className="onboarding-kicker">Primera vez</p>
        <h2 id="onboarding-title">¿Cómo quieres ver a tu mascota?</h2>
        <p className="onboarding-text">
          Puedes cambiarlo cuando quieras con el botón del encabezado. La red neuronal funciona
          igual en ambos modos.
        </p>

        <div className="onboarding-options">
          <button className="onboarding-option" autoFocus onClick={() => onChoose('numeros')}>
            <span className="onboarding-emoji" aria-hidden="true">
              <Icon name="numbers" size={22} />
            </span>
            <span>
              <strong>Números</strong>
              <small>Barras de hambre, sed, energía, higiene, felicidad y salud.</small>
            </span>
          </button>

          <button className="onboarding-option" onClick={() => onChoose('misterio')}>
            <span className="onboarding-emoji" aria-hidden="true">
              <Icon name="mystery" size={22} />
            </span>
            <span>
              <strong>Misterio</strong>
              <small>Sin cifras: interpreta sus gestos, peticiones y el entorno.</small>
            </span>
          </button>
        </div>

        <p className="onboarding-foot">
          Consejo: abre el panel <strong>Cerebro</strong> para ver qué está aprendiendo.
        </p>
      </div>
    </div>
  );
}
