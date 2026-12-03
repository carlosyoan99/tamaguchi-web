import Dexie, { type Table } from 'dexie';
import type { SaveData } from './save';
import { parseSave } from './save';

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

let memorySave: SaveData | null = null;

export async function putSave(save: SaveData): Promise<void> {
  if (typeof indexedDB === 'undefined') {
    memorySave = save;
    return;
  }
  await db.saves.put({ id: 'default', data: save, updatedAt: Date.now() });
}

export async function getSave(): Promise<SaveData | null> {
  if (typeof indexedDB === 'undefined') {
    return memorySave;
  }
  const rec = await db.saves.get('default');
  return rec ? rec.data : null;
}

export async function migrateFromLocalStorage(): Promise<boolean> {
  if (typeof localStorage === 'undefined') return false;
  const raw = localStorage.getItem('tamaguchi-save');
  if (!raw) return false;
  try {
    const { save } = parseSave(raw);
    await putSave(save);
    return true;
  } catch {
    return false;
  }
}

export async function clearSave(): Promise<void> {
  if (typeof indexedDB === 'undefined') {
    memorySave = null;
    return;
  }
  await db.saves.delete('default');
}
