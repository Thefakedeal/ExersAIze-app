import { fetchCustomExercises, fetchDefaultExercises } from './exercise-api';
import { upsertCustomExercises, upsertDefaultExercises } from './exercise-storage';

let defaultSyncPromise: Promise<void> | null = null;

export function syncDefaultExercises(): Promise<void> {
  if (!defaultSyncPromise) {
    defaultSyncPromise = fetchDefaultExercises()
      .then(upsertDefaultExercises)
      .catch((error) => {
        console.error('Default exercise sync failed:', error);
      });
  }
  return defaultSyncPromise;
}

export function syncCustomExercises(): Promise<void> {
  return fetchCustomExercises()
    .then(upsertCustomExercises)
    .catch((error) => {
      console.error('Custom exercise sync failed:', error);
    });
}
