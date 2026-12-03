import { useState } from 'react';
import { getBrain, useGame } from '../store';
import { Icon } from './Icon';

const MAX_POR_DIA = 3;

function diaSimulado(edadMinutos: number): number {
  return Math.floor(edadMinutos / 1440);
}

export function Minigames() {
  const pet = useGame((s) => s.pet);
  const monedas = useGame((s) => s.monedas);
  const applyOwnerAction = useGame((s) => s.applyOwnerAction);
  const persist = useGame((s) => s.saveNow);

  const hoy = diaSimulado(pet.edadMinutos);
  const disponibles =
    pet.ultimoMinijuegoDia === hoy ? Math.max(0, MAX_POR_DIA - pet.minijuegosHoy) : MAX_POR_DIA;

  const registrarJuego = (exito: boolean) => {
    const state = useGame.getState();
    const p = state.pet;
    const d = diaSimulado(p.edadMinutos);
    if (p.ultimoMinijuegoDia !== d) {
      p.minijuegosHoy = 0;
      p.ultimoMinijuegoDia = d;
    }
    p.minijuegosHoy += 1;
    useGame.setState({ pet: { ...p } });
    if (exito) {
      applyOwnerAction('jugar_con');
      getBrain().imitate(p, 'jugar_con');
    }
    persist();
  };

  // Juego 1: atrapa el snack
  const [snackVisible, setSnackVisible] = useState(false);
  const [snackMsg, setSnackMsg] = useState<string | null>(null);
  const jugarSnack = () => {
    if (disponibles <= 0) {
      setSnackMsg('Límite diario alcanzado.');
      return;
    }
    setSnackVisible(true);
    setSnackMsg(null);
    const t = window.setTimeout(() => {
      setSnackVisible(false);
      setSnackMsg('Se escapó. Inténtalo de nuevo mañana.');
      registrarJuego(false);
    }, 1500);
    (window as unknown as { __snackTimer?: number }).__snackTimer = t;
  };
  const atraparSnack = () => {
    const t = (window as unknown as { __snackTimer?: number }).__snackTimer;
    if (t) window.clearTimeout(t);
    setSnackVisible(false);
    setSnackMsg('¡Atrapado! +monedas');
    registrarJuego(true);
  };

  // Juego 2: piedra papel tijera
  const [pptMsg, setPptMsg] = useState<string | null>(null);
  const opciones = ['piedra', 'papel', 'tijera'] as const;
  const jugarPpt = (eleccion: (typeof opciones)[number]) => {
    if (disponibles <= 0) {
      setPptMsg('Límite diario alcanzado.');
      return;
    }
    const rival = opciones[Math.floor(Math.random() * 3)];
    let gana = false;
    if (eleccion === rival) {
      setPptMsg(`Empate (${rival}).`);
    } else if (
      (eleccion === 'piedra' && rival === 'tijera') ||
      (eleccion === 'papel' && rival === 'piedra') ||
      (eleccion === 'tijera' && rival === 'papel')
    ) {
      gana = true;
      setPptMsg(`¡Ganaste! (${rival})`);
    } else {
      setPptMsg(`Perdiste (${rival}).`);
    }
    registrarJuego(gana);
  };

  return (
    <section className="minigames" aria-labelledby="mini-title">
      <h3 id="mini-title">
        <Icon name="play" size={16} /> Minijuegos
      </h3>
      <p className="lab-note">
        Disponibles hoy: {disponibles} de {MAX_POR_DIA}. Monedas: {monedas}.
      </p>

      <div className="lab-block">
        <h4>Atrapa el snack</h4>
        {snackVisible ? (
          <button className="chip active" onClick={atraparSnack}>
            ¡Snack!
          </button>
        ) : (
          <button className="chip" onClick={jugarSnack} disabled={disponibles <= 0}>
            Iniciar
          </button>
        )}
        {snackMsg && <p className="lab-result ok">{snackMsg}</p>}
      </div>

      <div className="lab-block">
        <h4>Piedra, papel o tijera</h4>
        <div className="lab-row">
          {opciones.map((o) => (
            <button key={o} className="chip" onClick={() => jugarPpt(o)} disabled={disponibles <= 0}>
              {o}
            </button>
          ))}
        </div>
        {pptMsg && <p className="lab-result ok">{pptMsg}</p>}
      </div>
    </section>
  );
}
