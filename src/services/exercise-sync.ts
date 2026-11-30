import { fetchDefaultExercises } from './exercise-api';
import { upsertDefaultExercises } from './exercise-storage';

let syncPromise: Promise<void> | null = null;

export function syncDefaultExercises(): Promise<void> {
  if (!syncPromise) {
    syncPromise = fetchDefaultExercises()
      .then(upsertDefaultExercises)
      .catch((error) => {
        console.error('Default exercise sync failed:', error);
      });
  }
  return syncPromise;
}
