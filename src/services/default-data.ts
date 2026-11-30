import { DEFAULT_ROUTINES } from '@/data/routine';
import { RoutineItem } from '@/types/routine';

export function getDefaultRoutines(): RoutineItem[] {
  return DEFAULT_ROUTINES as RoutineItem[];
}
