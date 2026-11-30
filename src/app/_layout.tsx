import { useEffect } from 'react';

import AppTabs from '@/components/app-tabs';
import { DistanceUnitProvider } from '@/providers/distance-unit-provider';
import { ThemeProvider } from '@/providers/theme-provider';
import { WeightUnitProvider } from '@/providers/weight-unit-provider';
import { syncDefaultExercises } from '@/services/exercise-sync';

export default function TabsLayout() {
  useEffect(() => {
    void syncDefaultExercises();
  }, []);

  return (
    <ThemeProvider>
      <WeightUnitProvider>
        <DistanceUnitProvider>
          <AppTabs />
        </DistanceUnitProvider>
      </WeightUnitProvider>
    </ThemeProvider>
  );
}
