import { fetchApi } from '@/services/api-client';
import { ExerciseItem, ExerciseType, TrackMetric } from '@/types/exercise';

type ApiExercise = {
  uuid: string;
  is_custom: boolean;
  name: string;
  description: string | null;
  exercise_type: string;
  categories: string[];
  track_options: string[];
  created_at: string;
  updated_at: string;
};

type ApiExerciseListResponse = {
  data: ApiExercise[];
};

type ApiPaginatedExercisesResponse = ApiExerciseListResponse & {
  meta: {
    current_page: number;
    last_page: number;
  };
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

function toApiExerciseType(type: ExerciseType): 'strength' | 'bodyweight' {
  return type === 'Bodyweight' ? 'bodyweight' : 'strength';
}

function toApiTrackOption(metric: TrackMetric): 'reps' | 'time' | 'distance' {
  switch (metric) {
    case 'Time':
      return 'time';
    case 'Distance':
      return 'distance';
    default:
      return 'reps';
  }
}

function mapApiExerciseToExerciseItem(apiExercise: ApiExercise): ExerciseItem {
  const trackMetrics = apiExercise.track_options
    .map(normalizeTrackOption)
    .filter((metric): metric is TrackMetric => metric !== null);

  return {
    id: apiExercise.uuid,
    name: apiExercise.name,
    type: normalizeExerciseType(apiExercise.exercise_type),
    categories: apiExercise.categories,
    trackMetrics: trackMetrics.length > 0 ? trackMetrics : ['Reps'],
    isCustom: apiExercise.is_custom,
    note: apiExercise.description ?? undefined,
    createdAt: new Date(apiExercise.created_at).getTime() || undefined,
  };
}

export async function fetchDefaultExercises(): Promise<ExerciseItem[]> {
  const { data } = await fetchApi<ApiExerciseListResponse>('/api/exercises', { cache: false });
  return data.map(mapApiExerciseToExerciseItem);
}

export async function fetchCustomExercises(): Promise<ExerciseItem[]> {
  const exercises: ExerciseItem[] = [];
  let page = 1;
  let lastPage = 1;

  do {
    const { data, meta } = await fetchApi<ApiPaginatedExercisesResponse>(
      `/api/custom-exercises?page=${page}`,
      { authenticated: true, cache: false }
    );

    exercises.push(...data.map(mapApiExerciseToExerciseItem));
    lastPage = meta.last_page;
    page += 1;
  } while (page <= lastPage);

  return exercises;
}

export async function createCustomExercise(exercise: ExerciseItem): Promise<ExerciseItem> {
  const { data } = await fetchApi<{ data: ApiExercise }>('/api/custom-exercises', {
    method: 'POST',
    authenticated: true,
    body: {
      name: exercise.name,
      description: exercise.note ?? null,
      exercise_type: toApiExerciseType(exercise.type),
      categories: exercise.categories,
      track_options: exercise.trackMetrics.map(toApiTrackOption),
    },
  });

  return mapApiExerciseToExerciseItem(data);
}
