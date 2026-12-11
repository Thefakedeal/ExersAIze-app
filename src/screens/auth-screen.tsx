import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { SafeArea } from '@/components/safe-area';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';
import { ApiError } from '@/services/api-client';

type Mode = 'register' | 'login';

const MODES: { value: Mode; label: string }[] = [
  { value: 'register', label: 'Sign up' },
  { value: 'login', label: 'Log in' },
];

export function AuthScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { login, register, skip } = useAuth();

  const [mode, setMode] = useState<Mode>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isRegister = mode === 'register';

  const handleSubmit = async () => {
    setError(null);

    if (isRegister && !name.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (!email.trim()) {
      setError('Please enter your email.');
      return;
    }
    if (!password) {
      setError('Please enter a password.');
      return;
    }
    if (isRegister && password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (isRegister) {
        await register(name.trim(), email.trim(), password);
      } else {
        await login(email.trim(), password);
      }
      router.replace('/');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSkip = () => {
    skip();
    router.replace('/');
  };

  const inputStyle = [
    styles.input,
    { backgroundColor: theme.backgroundElement, borderColor: theme.border, color: theme.text },
  ];

  return (
    <ThemedView style={styles.container}>
      <SafeArea>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <ThemedText type="subtitle">Welcome to ExersAIze</ThemedText>
              <ThemedText type="default" themeColor="textSecondary">
                Sign in to sync your workouts across devices, or skip and keep your data on this
                device.
              </ThemedText>
            </View>

            <View
              style={[styles.segmentedTrack, { backgroundColor: theme.backgroundSecondary }]}>
              {MODES.map((option) => {
                const active = option.value === mode;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      setMode(option.value);
                      setError(null);
                    }}
                    style={[styles.segment, active && { backgroundColor: theme.backgroundElement }]}>
                    <ThemedText type="small" themeColor={active ? 'text' : 'textSecondary'}>
                      {option.label}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.form}>
              {isRegister && (
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Name"
                  placeholderTextColor={theme.textTertiary}
                  style={inputStyle}
                  autoCapitalize="words"
                  autoCorrect={false}
                  textContentType="name"
                />
              )}
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="Email"
                placeholderTextColor={theme.textTertiary}
                style={inputStyle}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="emailAddress"
                autoComplete="email"
              />
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Password"
                placeholderTextColor={theme.textTertiary}
                style={inputStyle}
                secureTextEntry
                textContentType={isRegister ? 'newPassword' : 'password'}
                autoComplete={isRegister ? 'new-password' : 'password'}
              />

              {error ? (
                <ThemedText type="small" themeColor="error" style={styles.error}>
                  {error}
                </ThemedText>
              ) : null}

              <Pressable
                accessibilityRole="button"
                onPress={handleSubmit}
                disabled={submitting}
                style={({ pressed }) => [
                  styles.submitButton,
                  { backgroundColor: theme.primary },
                  (pressed || submitting) && styles.pressed,
                ]}>
                {submitting ? (
                  <ActivityIndicator color={theme.textOnPrimary} />
                ) : (
                  <ThemedText type="smallBold" style={{ color: theme.textOnPrimary }}>
                    {isRegister ? 'Create account' : 'Log in'}
                  </ThemedText>
                )}
              </Pressable>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={handleSkip}
              style={styles.skipButton}>
              <ThemedText type="small" themeColor="textSecondary">
                Skip for now
              </ThemedText>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeArea>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.six,
    gap: Spacing.four,
  },
  header: {
    gap: Spacing.two,
  },
  segmentedTrack: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: Spacing.half,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 9,
  },
  form: {
    gap: Spacing.three,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Platform.select({ ios: 12, default: 10 }),
    fontSize: 16,
  },
  error: {
    textAlign: 'center',
  },
  submitButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
  },
  pressed: {
    opacity: 0.7,
  },
  skipButton: {
    alignItems: 'center',
    paddingVertical: Spacing.two,
  },
});
