import { tickWorld } from './world';
import type { LocationId, TickSummary, World } from './types';

interface TickRequest {
  type: 'tick';
  requestId: number;
  world: World;
  minutes: number;
  foco?: LocationId;
}

interface TickResponse {
  type: 'tick-result';
  requestId: number;
  world: World;
  summary: TickSummary;
}

const ctx = self as unknown as {
  onmessage: ((event: MessageEvent<TickRequest>) => void) | null;
  postMessage: (message: TickResponse) => void;
};

ctx.onmessage = (event) => {
  if (event.data?.type !== 'tick') return;
  const { requestId, world, minutes, foco } = event.data;
  const summary = tickWorld(world, minutes, foco);
  ctx.postMessage({ type: 'tick-result', requestId, world, summary });
};
