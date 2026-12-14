import { WorldPanel } from './ui/WorldPanel';

export default function App() {
  return (
    <div className="app">
      <header>
        <h1>Tamaguchi Mundo</h1>
      </header>
      <main id="main-panel" role="tabpanel">
        <WorldPanel />
      </main>
    </div>
  );
}