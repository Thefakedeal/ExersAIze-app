import { saveCustomExercise } from '@/services/exercise-storage';
import { uploadCustomExercise } from '@/services/exercise-sync';
import { ExerciseForm, ExerciseFormValues } from './exercise-form';

export function AddExerciseScreen() {
  const handleSubmit = async (values: ExerciseFormValues) => {
    const exercise = await saveCustomExercise({
      ...values,
      note: values.note || undefined,
    });

    // Sync to the server in the background; the local save already succeeded.
    void uploadCustomExercise(exercise);
  };

  return (
    <ExerciseForm
      title="Add Exercise"
      submitLabel="Add Exercise"
      submittingLabel="Saving Exercise..."
      onSubmit={handleSubmit}
    />
  );
}
