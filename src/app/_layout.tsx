import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator } from 'react-native';

import { ThemedView } from '@/components/themed-view';
import { useTheme } from '@/hooks/use-theme';
import { AuthProvider, useAuth } from '@/providers/auth-provider';
import { DistanceUnitProvider } from '@/providers/distance-unit-provider';
import { ThemeProvider } from '@/providers/theme-provider';
import { WeightUnitProvider } from '@/providers/weight-unit-provider';
import { syncCustomExercises, syncDefaultExercises } from '@/services/exercise-sync';

export default function RootLayout() {
  useEffect(() => {
    void syncDefaultExercises();
  }, []);

  return (
    <ThemeProvider>
      <WeightUnitProvider>
        <DistanceUnitProvider>
          <AuthProvider>
            <RootNavigator />
          </AuthProvider>
        </DistanceUnitProvider>
      </WeightUnitProvider>
    </ThemeProvider>
  );
}

function RootNavigator() {
  const { status, skipped } = useAuth();
  const theme = useTheme();

  // Custom exercises require authentication, so sync them once the user is signed in.
  useEffect(() => {
    if (status === 'authenticated') {
      void syncCustomExercises();
    }
  }, [status]);

  // Wait for the stored token to be read (and validated) before deciding which
  // screen to show, so the auth screen never flashes for a signed-in user.
  if (status === 'loading') {
    return (
      <ThemedView style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={theme.primary} />
      </ThemedView>
    );
  }

  const showApp = status === 'authenticated' || skipped;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={showApp} redirectTo="/auth">
        <Stack.Screen name="(tabs)" />
      </Stack.Protected>
      <Stack.Screen name="auth" />
    </Stack>
  );
}
