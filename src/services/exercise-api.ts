import { EXERCISES_API_URL } from '@/constants/api';
import { ExerciseItem, ExerciseType, TrackMetric } from '@/types/exercise';

type ApiExercise = {
  id: number;
  name: string;
  description: string | null;
  exercise_type: string;
  categories: string[];
  track_options: string[];
  created_at: string;
  updated_at: string;
};

type ApiExercisesResponse = {
  data: ApiExercise[];
};

function normalizeExerciseType(value: string): ExerciseType {
  const normalized = value.trim().toLowerCase();
  if (normalized === 'bodyweight') return 'Bodyweight';
  return 'Strength';
}

function normalizeTrackOption(value: string): TrackMetric | null {
  switch (value.trim().toLowerCase()) {
    case 'reps':
      return 'Reps';
    case 'time':
      return 'Time';
    case 'distance':
      return 'Distance';
    default:
      return null;
  }
}

function mapApiExerciseToExerciseItem(apiExercise: ApiExercise): ExerciseItem {
  const trackMetrics = apiExercise.track_options
    .map(normalizeTrackOption)
    .filter((metric): metric is TrackMetric => metric !== null);

  return {
    id: String(apiExercise.id),
    name: apiExercise.name,
    type: normalizeExerciseType(apiExercise.exercise_type),
    categories: apiExercise.categories,
    trackMetrics: trackMetrics.length > 0 ? trackMetrics : ['Reps'],
    isCustom: false,
    note: apiExercise.description ?? undefined,
    createdAt: new Date(apiExercise.created_at).getTime() || undefined,
  };
}

export async function fetchDefaultExercises(): Promise<ExerciseItem[]> {
  const response = await fetch(EXERCISES_API_URL, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch exercises: ${response.status} ${response.statusText}`);
  }

  const json: unknown = await response.json();

  if (!json || typeof json !== 'object' || !('data' in json) || !Array.isArray(json.data)) {
    throw new Error('Invalid response structure from exercises API');
  }

  const { data } = json as ApiExercisesResponse;
  return data.map(mapApiExerciseToExerciseItem);
}
