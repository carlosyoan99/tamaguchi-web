import Dexie, { type Table } from 'dexie';
import type { SaveData } from './save';

export interface SaveRecord {
  id: string;
  data: SaveData;
  updatedAt: number;
}

export class TamaguchiDB extends Dexie {
  saves!: Table<SaveRecord, string>;

  constructor() {
    super('tamaguchi');
    this.version(1).stores({
      saves: 'id, updatedAt',
    });
  }
}

export const db = new TamaguchiDB();

export async function putSave(save: SaveData): Promise<void> {
  await db.saves.put({ id: 'default', data: save, updatedAt: Date.now() });
}

export async function getSave(): Promise<SaveData | null> {
  const rec = await db.saves.get('default');
  return rec ? rec.data : null;
}

export async function clearSave(): Promise<void> {
  await db.saves.delete('default');
}
