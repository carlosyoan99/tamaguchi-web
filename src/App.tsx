import { useEffect } from 'react';
import { useGame } from './store';
import { Pet } from './ui/Pet';
import { Stats } from './ui/Stats';
import { Actions } from './ui/Actions';
import { DebugPanel } from './ui/DebugPanel';
import './App.css';

export default function App() {
  const { pet, monedas, debug, tick, catchUp, toggleDebug } = useGame();

  // catch-up offline al montar
  useEffect(() => {
    catchUp();
  }, []);

  // loop: 1 tick sim por segundo real
  useEffect(() => {
    const id = setInterval(() => tick(1), 1000);
    return () => clearInterval(id);
  }, [tick]);

  // atajo debug: Ctrl+Shift+D
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === 'D') toggleDebug();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [toggleDebug]);

  return (
    <div className="app">
      <header>
        <h1>Tamaguchi</h1>
        <div className="coins">🪙 {monedas}</div>
      </header>
      <main>
        <section className="left">
          <Pet pet={pet} />
          {!pet.viva && (
            <div className="rip">
              Tu Blob ha fallecido 😢
              <br />
              <small>
                {pet.nombre}, {Math.floor(pet.edadMinutos / 1440)} días
              </small>
            </div>
          )}
        </section>
        <section className="right">
          <Stats pet={pet} />
          <Actions />
        </section>
      </main>
      {debug && <DebugPanel />}
    </div>
  );
}
