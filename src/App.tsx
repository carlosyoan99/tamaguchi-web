import { useEffect, useRef } from 'react';
import { useGame } from './store';
import { Pet } from './ui/Pet';
import { Stats } from './ui/Stats';
import { Actions } from './ui/Actions';
import { Needs } from './ui/Needs';
import { Onboarding } from './ui/Onboarding';
import { BrainPanel } from './ui/BrainPanel';
import { Memorial } from './ui/Memorial';
import { Minigames } from './ui/Minigames';
import { Shop } from './ui/Shop';
import { Icon } from './ui/Icon';
import { playBeep } from './game/sound';
import './App.css';

export default function App() {
  const pet = useGame((s) => s.pet);
  const monedas = useGame((s) => s.monedas);
  const aviso = useGame((s) => s.aviso);
  const display = useGame((s) => s.display);
  const tick = useGame((s) => s.tick);
  const catchUp = useGame((s) => s.catchUp);
  const saveNow = useGame((s) => s.saveNow);
  const toggleDebug = useGame((s) => s.toggleDebug);
  const chooseDisplay = useGame((s) => s.chooseDisplay);
  const dismissAviso = useGame((s) => s.dismissAviso);
  const pideAtencion = useGame((s) => s.pet.pideAtencion);
  const lastNotifyRef = useRef<number>(0);

  // Al montar, recupera el tiempo que la pestaña estuvo cerrada.
  useEffect(() => {
    catchUp();
    if (new URLSearchParams(window.location.search).get('debug') === '1') toggleDebug();
  }, [catchUp, toggleDebug]);

  // Sonido base al pedir atención.
  useEffect(() => {
    if (pideAtencion) playBeep();
  }, [pideAtencion]);

  // Avisos locales opt-in con throttle (10 min).
  useEffect(() => {
    if (!pideAtencion) return;
    if (typeof Notification === 'undefined') return;
    if (Notification.permission !== 'granted') return;
    const now = Date.now();
    if (now - lastNotifyRef.current < 10 * 60 * 1000) return;
    lastNotifyRef.current = now;
    try {
      new Notification('Tu mascota te necesita', { body: 'Revisa hambre, sed o higiene.' });
    } catch {
      /* ignore */
    }
  }, [pideAtencion]);

  // Reloj: el tick no asume 1 s, mide el tiempo real transcurrido (F-01).
  useEffect(() => {
    const id = setInterval(() => tick(), 1000);
    return () => clearInterval(id);
  }, [tick]);

  // Guarda al ocultar/cerrar y recupera tiempo al volver.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') saveNow();
      else catchUp();
    };
    const onPageHide = () => saveNow();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [catchUp, saveNow]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'd') toggleDebug();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [toggleDebug]);

  const otroModo = display === 'numeros' ? 'misterio' : 'numeros';

  return (
    <div className="app">
      <header>
        <h1>Tamaguchi</h1>
        <div className="header-right">
          {display !== null && (
            <button
              className="mode-toggle"
              onClick={() => chooseDisplay(otroModo)}
              aria-label={`Cambiar a modo ${otroModo}`}
            >
              {display === 'numeros' ? (
                <>
                  <Icon name="numbers" size={14} />
                  Números
                </>
              ) : (
                <>
                  <Icon name="mystery" size={14} />
                  Misterio
                </>
              )}
            </button>
          )}
          <button
            className="mode-toggle"
            onClick={() => {
              if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
                Notification.requestPermission().catch(() => {});
              }
            }}
            aria-label="Activar avisos"
          >
            Avisos
          </button>
          <div className="coins">
            <Icon name="coin" size={14} />
            {monedas}
          </div>
        </div>
      </header>

      {aviso && (
        <div className="aviso" role="status">
          <span>{aviso}</span>
          <button onClick={dismissAviso} aria-label="Cerrar aviso">
            <Icon name="close" size={12} />
          </button>
        </div>
      )}

      <main>
        <section className="left">
          <Pet pet={pet} />
          {!pet.viva && (
            <div className="rip">
              Tu Blob ha fallecido
              <br />
              <small>
                {pet.nombre}, {Math.floor(pet.edadMinutos / 1440)} días
                {pet.muerte === 'edad' ? ' · vejez' : ' · negligencia'}
              </small>
            </div>
          )}
        </section>
        <section className="right">
          {display === 'misterio' ? <Needs pet={pet} /> : <Stats pet={pet} />}
          <Actions />
        </section>
      </main>

      <BrainPanel />

      {pet.viva && <Minigames />}

      {pet.viva && <Shop />}

      {!pet.viva && <Memorial />}

      {display === null && <Onboarding onChoose={chooseDisplay} />}
    </div>
  );
}
