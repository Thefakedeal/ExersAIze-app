import { getToken } from '@/services/auth-storage';
import { ExerciseItem } from '@/types/exercise';

import { createCustomExercise, fetchCustomExercises, fetchDefaultExercises } from './exercise-api';
import {
  replaceCustomExercise,
  upsertCustomExercises,
  upsertDefaultExercises,
} from './exercise-storage';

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

/**
 * Pushes a locally created custom exercise to the server when the user is
 * signed in. Runs in the background; failures leave the local copy intact.
 */
export async function uploadCustomExercise(exercise: ExerciseItem): Promise<void> {
  if (!(await getToken())) return;

  try {
    const saved = await createCustomExercise(exercise);
    await replaceCustomExercise(exercise.id, saved);
  } catch (error) {
    console.error('Custom exercise upload failed:', error);
  }
}
