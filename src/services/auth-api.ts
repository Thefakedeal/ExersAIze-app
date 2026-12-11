import * as Device from 'expo-device';

import { fetchApi } from '@/services/api-client';
import { AuthResponse, AuthUser } from '@/types/auth';

function deviceName(): string {
  return Device.modelName || Device.deviceName || 'mobile';
}

export function register(name: string, email: string, password: string): Promise<AuthResponse> {
  return fetchApi<AuthResponse>('/api/register', {
    method: 'POST',
    body: { name, email, password, device_name: deviceName() },
  });
}

export function login(email: string, password: string): Promise<AuthResponse> {
  return fetchApi<AuthResponse>('/api/login', {
    method: 'POST',
    body: { email, password, device_name: deviceName() },
  });
}

export async function logout(): Promise<void> {
  await fetchApi('/api/logout', { method: 'POST', authenticated: true });
}

export function fetchCurrentUser(): Promise<AuthUser> {
  return fetchApi<AuthUser>('/api/user', { authenticated: true, cache: false });
}
