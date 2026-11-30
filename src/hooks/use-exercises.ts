import { useEffect, useState, useSyncExternalStore } from 'react';
import { Alert } from 'react-native';

import { customExerciseStore, defaultExerciseStore } from '@/services/exercise-storage';
import { syncDefaultExercises } from '@/services/exercise-sync';

export function useExercises() {
  const customExercises = useSyncExternalStore(
    customExerciseStore.subscribe,
    customExerciseStore.getSnapshot
  );
  const defaultExercises = useSyncExternalStore(
    defaultExerciseStore.subscribe,
    defaultExerciseStore.getSnapshot
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    Promise.all([
      customExerciseStore.ensureLoaded(),
      defaultExerciseStore.ensureLoaded(),
    ])
      .then(() => {
        if (isMounted) setLoading(false);
      })
      .catch(() => {
        if (isMounted) {
          Alert.alert('Error', 'Failed to load exercises. Please try again.');
          setLoading(false);
        }
      });

    void syncDefaultExercises();

    return () => {
      isMounted = false;
    };
  }, []);

  return {
    customExercises,
    defaultExercises,
    loading,
  };
}
