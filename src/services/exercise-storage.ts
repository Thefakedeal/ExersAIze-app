import { getDb } from '@/db/database';
import { createStore } from '@/lib/store';
import { ExerciseItem, ExerciseType, TrackMetric } from '@/types/exercise';

type ExerciseRow = {
  id: string;
  name: string;
  type: string;
  categories: string;
  track_metrics: string;
  note: string | null;
  is_custom: number;
  created_at: number | null;
};

function mapRowToExerciseItem(row: ExerciseRow): ExerciseItem {
  return {
    id: row.id,
    name: row.name,
    type: row.type as ExerciseType,
    categories: JSON.parse(row.categories) as string[],
    trackMetrics: JSON.parse(row.track_metrics) as TrackMetric[],
    note: row.note ?? undefined,
    isCustom: row.is_custom === 1,
    createdAt: row.created_at ?? undefined,
  };
}

async function loadCustomExercises(): Promise<ExerciseItem[]> {
  try {
    const db = await getDb();
    const rows = await db.getAllAsync<ExerciseRow>(
      'SELECT * FROM exercises WHERE is_custom = 1 ORDER BY created_at DESC'
    );
    return rows.map(mapRowToExerciseItem);
  } catch (error) {
    console.error('Failed to load custom exercises from storage:', error);
    return [];
  }
}

export const customExerciseStore = createStore<ExerciseItem[]>(loadCustomExercises, []);

async function loadDefaultExercises(): Promise<ExerciseItem[]> {
  try {
    const db = await getDb();
    const rows = await db.getAllAsync<ExerciseRow>(
      'SELECT * FROM exercises WHERE is_custom = 0 ORDER BY name ASC'
    );
    return rows.map(mapRowToExerciseItem);
  } catch (error) {
    console.error('Failed to load default exercises from storage:', error);
    return [];
  }
}

export const defaultExerciseStore = createStore<ExerciseItem[]>(loadDefaultExercises, []);

type StorageListener = () => void;
const listeners = new Set<StorageListener>();

function notifyListeners() {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch (e) {
      console.error('Error notifying storage listener:', e);
    }
  });
}

export function subscribeToExerciseUpdates(listener: StorageListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function getCustomExercises(): Promise<ExerciseItem[]> {
  await customExerciseStore.ensureLoaded();
  return customExerciseStore.get();
}

export async function getDefaultExercises(): Promise<ExerciseItem[]> {
  await defaultExerciseStore.ensureLoaded();
  return defaultExerciseStore.get();
}

export async function saveCustomExercise(data: {
  name: string;
  type: ExerciseType;
  categories: string[];
  trackMetrics: TrackMetric[];
  note?: string;
}): Promise<ExerciseItem> {
  try {
    const currentList = customExerciseStore.get();
    const newExercise: ExerciseItem = {
      id: `custom_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      name: data.name.trim(),
      type: data.type,
      categories: data.categories,
      trackMetrics: data.trackMetrics,
      note: data.note?.trim() || undefined,
      isCustom: true,
      createdAt: Date.now(),
    };

    const db = await getDb();
    await db.runAsync(
      `INSERT INTO exercises (id, name, type, categories, track_metrics, note, is_custom, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
      newExercise.id,
      newExercise.name,
      newExercise.type,
      JSON.stringify(newExercise.categories),
      JSON.stringify(newExercise.trackMetrics),
      newExercise.note ?? null,
      newExercise.createdAt ?? null
    );

    customExerciseStore.setValue([newExercise, ...currentList]);
    notifyListeners();
    return newExercise;
  } catch (error) {
    console.error('Failed to save custom exercise to storage:', error);
    throw error;
  }
}

export async function updateCustomExercise(
  id: string,
  data: {
    name: string;
    type: ExerciseType;
    categories: string[];
    trackMetrics: TrackMetric[];
    note?: string;
  }
): Promise<void> {
  try {
    const currentList = customExerciseStore.get();
    const updatedList = currentList.map((item) =>
      item.id === id
        ? {
            ...item,
            name: data.name.trim(),
            type: data.type,
            categories: data.categories,
            trackMetrics: data.trackMetrics,
            note: data.note?.trim() || undefined,
          }
        : item
    );

    const db = await getDb();
    await db.runAsync(
      'UPDATE exercises SET name = ?, type = ?, categories = ?, track_metrics = ?, note = ? WHERE id = ?',
      data.name.trim(),
      data.type,
      JSON.stringify(data.categories),
      JSON.stringify(data.trackMetrics),
      data.note?.trim() || null,
      id
    );

    customExerciseStore.setValue(updatedList);
    notifyListeners();
  } catch (error) {
    console.error('Failed to update custom exercise in storage:', error);
    throw error;
  }
}

export async function deleteCustomExercise(id: string): Promise<void> {
  try {
    const currentList = customExerciseStore.get();
    const updatedList = currentList.filter((item) => item.id !== id);

    const db = await getDb();
    await db.runAsync('DELETE FROM exercises WHERE id = ?', id);

    customExerciseStore.setValue(updatedList);
    notifyListeners();
  } catch (error) {
    console.error('Failed to delete custom exercise from storage:', error);
    throw error;
  }
}

// SQLite allows only one transaction at a time per connection. Exercise syncs
// can overlap (default + custom, or repeated mounts), so serialize the writes.
let writeQueue: Promise<unknown> = Promise.resolve();

function queueWrite<T>(operation: () => Promise<T>): Promise<T> {
  const result = writeQueue.then(operation, operation);
  writeQueue = result.catch(() => undefined);
  return result;
}

async function upsertExercises(exercises: ExerciseItem[], isCustom: 0 | 1): Promise<void> {
  const db = await getDb();

  await queueWrite(() =>
    db.withTransactionAsync(async () => {
      for (const exercise of exercises) {
        const categories = JSON.stringify(exercise.categories);
        const trackMetrics = JSON.stringify(exercise.trackMetrics);
        const createdAt = exercise.createdAt ?? null;

        await db.runAsync(
          `INSERT OR IGNORE INTO exercises (id, name, type, categories, track_metrics, note, is_custom, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          exercise.id,
          exercise.name,
          exercise.type,
          categories,
          trackMetrics,
          exercise.note ?? null,
          isCustom,
          createdAt
        );

        await db.runAsync(
          `UPDATE exercises
           SET name = ?, type = ?, categories = ?, track_metrics = ?, note = ?, created_at = ?
           WHERE id = ? AND is_custom = ?`,
          exercise.name,
          exercise.type,
          categories,
          trackMetrics,
          exercise.note ?? null,
          createdAt,
          exercise.id,
          isCustom
        );
      }
    })
  );
}

export async function upsertDefaultExercises(exercises: ExerciseItem[]): Promise<void> {
  await upsertExercises(exercises, 0);
  await defaultExerciseStore.refresh();
}

export async function upsertCustomExercises(exercises: ExerciseItem[]): Promise<void> {
  await upsertExercises(exercises, 1);
  await customExerciseStore.refresh();
}

export async function replaceCustomExercise(
  localId: string,
  exercise: ExerciseItem
): Promise<void> {
  const db = await getDb();

  await queueWrite(() =>
    db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM exercises WHERE id = ? AND is_custom = 1', localId);
      await db.runAsync(
        `INSERT OR REPLACE INTO exercises (id, name, type, categories, track_metrics, note, is_custom, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
        exercise.id,
        exercise.name,
        exercise.type,
        JSON.stringify(exercise.categories),
        JSON.stringify(exercise.trackMetrics),
        exercise.note ?? null,
        exercise.createdAt ?? Date.now()
      );
    })
  );

  await customExerciseStore.refresh();
}
